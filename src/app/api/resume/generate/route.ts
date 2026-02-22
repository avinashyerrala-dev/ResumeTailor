import formidable, { File } from "formidable";
import { Readable } from "stream";
import { promises as fs } from "fs";
import * as cheerio from "cheerio";
import { verifyIdToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { detectResumeFileType, extractTextFromDocx, extractTextFromPdf } from "@/lib/fileParse";
import { safeFetchJobText } from "@/lib/ssrfSafeFetch";
import { generateDocx } from "@/lib/docxGenerate";
import { generatePreviewPdf } from "@/lib/pdfPreview";
import { storeArtifact } from "@/lib/artifacts";
import { jsonError, jsonResponse } from "@/lib/apiResponse";
import { generateStyleSchema } from "@/lib/schemas";
import { extractJob, extractResume, generateTailored, mapEvidence } from "@/lib/aiPipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type FormFields = {
  jobText: string;
  jobUrl: string;
  targetTitle: string;
  style: string;
};

async function parseMultipartForm(request: Request) {
  const form = formidable({
    maxFileSize: 5 * 1024 * 1024,
    multiples: false,
    allowEmptyFiles: false,
    keepExtensions: true,
  });

  const stream = request.body ? Readable.fromWeb(request.body as never) : null;
  if (!stream) {
    throw new Error("missing_body");
  }

  const req = Object.assign(stream, {
    headers: Object.fromEntries(request.headers),
    method: request.method,
    url: request.url,
  });

  return await new Promise<{ fields: formidable.Fields; files: formidable.Files }>((resolve, reject) => {
    form.parse(req as never, (err: Error | null, fields: formidable.Fields, files: formidable.Files) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({ fields, files });
    });
  });
}

function getFieldValue(value: string | string[] | undefined) {
  if (!value) return "";
  return Array.isArray(value) ? value[0] : value;
}

function readFields(fields: formidable.Fields): FormFields {
  return {
    jobText: getFieldValue(fields.jobText).trim(),
    jobUrl: getFieldValue(fields.jobUrl).trim(),
    targetTitle: getFieldValue(fields.targetTitle).trim(),
    style: getFieldValue(fields.style).trim(),
  };
}

function getFile(files: formidable.Files, key: string) {
  const file = files[key];
  if (!file) return null;
  return Array.isArray(file) ? file[0] : file;
}

function extractTextFromHtml(html: string) {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  return $("body").text().replace(/\s+/g, " ").trim();
}

export async function POST(request: Request) {
  try {
    const user = await verifyIdToken(request.headers.get("authorization"));
    if (!user) {
      return jsonError(401, "unauthorized");
    }

    const rate = checkRateLimit(`generate:${user.sub}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(429, "rate_limited");
    }

    const { fields, files } = await parseMultipartForm(request);
    const resumeFile = getFile(files, "resume") as File | null;
    if (!resumeFile) {
      return jsonError(400, "bad_request", "Resume file is required.");
    }

    const { jobText: jobTextField, jobUrl: jobUrlField, targetTitle, style } = readFields(fields);
    if (!jobTextField && !jobUrlField) {
      return jsonError(400, "bad_request", "Job description text or URL is required.");
    }

    if (resumeFile.size && resumeFile.size > 5 * 1024 * 1024) {
      return jsonError(400, "bad_request", "Resume file must be under 5MB.");
    }

    const resumeBuffer = await fs.readFile(resumeFile.filepath);
    fs.unlink(resumeFile.filepath).catch(() => undefined);

    const fileType = detectResumeFileType(resumeBuffer, resumeFile.originalFilename, resumeFile.mimetype);
    if (!fileType) {
      return jsonError(400, "bad_request", "Resume file must be PDF or DOCX.");
    }

    const resumeText =
      fileType === "pdf" ? await extractTextFromPdf(resumeBuffer) : await extractTextFromDocx(resumeBuffer);

    let jobText = jobTextField;
    if (!jobText && jobUrlField) {
      try {
        const html = await safeFetchJobText(jobUrlField);
        jobText = extractTextFromHtml(html);
      } catch {
        return jsonError(
          400,
          "bad_request",
          "Could not fetch job URL. Please paste job description text.",
        );
      }
    }

    if (!jobText) {
      return jsonError(400, "bad_request", "Job description text is required.");
    }

    const parsedStyle = generateStyleSchema.safeParse(style);
    const styleValue = parsedStyle.success ? parsedStyle.data : undefined;

    const resumeExtract = await extractResume(resumeText);
    const jobExtract = await extractJob(jobText);
    const evidenceMap = await mapEvidence(resumeExtract, jobExtract);
    const tailored = await generateTailored(
      resumeExtract,
      jobExtract,
      evidenceMap,
      targetTitle || undefined,
      styleValue,
    );

    const matchReport = {
      topKeywords: jobExtract.keywords.slice(0, 15),
      missingKeywords: evidenceMap.missingKeywords.slice(0, 15),
      warnings: tailored.notes.warnings,
      gaps: tailored.notes.gaps,
    };

    const [docxBytes, previewPdfBytes] = await Promise.all([
      generateDocx({
        contact: resumeExtract.contact,
        tailored,
      }),
      generatePreviewPdf({
        contact: resumeExtract.contact,
        tailored,
      }),
    ]);

    const { generationId, expiresAt } = storeArtifact(user.sub, docxBytes, previewPdfBytes);

    return jsonResponse(200, {
      generationId,
      expiresAt: new Date(expiresAt).toISOString(),
      previewPdfBase64: previewPdfBytes.toString("base64"),
      matchReport,
    });
  } catch {
    return jsonError(500, "internal");
  }
}
