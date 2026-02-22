import "server-only";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import path from "path";

export type ResumeFileType = "pdf" | "docx";

export function detectResumeFileType(
  buffer: Buffer,
  filename?: string | null,
  mimetype?: string | null,
): ResumeFileType | null {
  const header = buffer.subarray(0, 8).toString("utf8");
  const lowerName = filename?.toLowerCase() ?? "";
  const lowerMime = mimetype?.toLowerCase() ?? "";

  if (header.startsWith("%PDF-")) {
    return "pdf";
  }

  const isZip = buffer.subarray(0, 4).toString("binary") === "PK\x03\x04";
  if (isZip) {
    return "docx";
  }

  if (lowerMime.includes("pdf") || lowerName.endsWith(".pdf")) {
    return "pdf";
  }

  if (
    lowerMime.includes("word") ||
    lowerMime.includes("officedocument") ||
    lowerName.endsWith(".docx")
  ) {
    return "docx";
  }

  const ext = path.extname(lowerName);
  if (ext === ".pdf") return "pdf";
  if (ext === ".docx") return "docx";

  return null;
}

export async function extractTextFromPdf(buffer: Buffer) {
  const data = await pdfParse(buffer);
  return data.text ?? "";
}

export async function extractTextFromDocx(buffer: Buffer) {
  const data = await mammoth.extractRawText({ buffer });
  return data.value ?? "";
}
