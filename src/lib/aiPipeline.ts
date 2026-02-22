import "server-only";
import { callAiJsonWithModel } from "./aiClient";
import {
  evidenceMapSchema,
  generateStyleSchema,
  jobExtractSchema,
  resumeExtractSchema,
  tailoredResumeSchema,
  type EvidenceMap,
  type GenerateStyle,
  type JobExtract,
  type ResumeExtract,
  type TailoredResume,
} from "./schemas";

const MAX_RESUME_CHARS = 25_000;
const MAX_JOB_CHARS = 25_000;

function truncateText(input: string, maxChars: number) {
  const normalized = input.replace(/\u0000/g, "").trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }
  return normalized.slice(0, maxChars);
}

function toSchemaHint(shape: Record<string, unknown>) {
  return JSON.stringify(shape, null, 2);
}

function extractModel() {
  return process.env.AI_MODEL_EXTRACT || process.env.OPENAI_MODEL_EXTRACT || "gpt-4.1-mini";
}

function generateModel() {
  return process.env.AI_MODEL_GENERATE || process.env.OPENAI_MODEL_GENERATE || "gpt-4.1";
}

function parseOrThrow<T>(
  parser: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
  errorCode: string,
): T {
  const parsed = parser.safeParse(value);
  if (!parsed.success) {
    throw new Error(errorCode);
  }
  return parsed.data;
}

function normalizeTokens(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function isBulletSupported(bullet: string, snippets: string[]) {
  const bulletTokens = new Set(normalizeTokens(bullet));
  if (bulletTokens.size === 0) {
    return false;
  }

  for (const snippet of snippets) {
    const snippetTokens = normalizeTokens(snippet);
    let overlap = 0;
    for (const token of snippetTokens) {
      if (bulletTokens.has(token)) {
        overlap += 1;
      }
      if (overlap >= 3) {
        return true;
      }
    }
  }

  return false;
}

function enforceEvidenceBoundaries(
  resume: ResumeExtract,
  map: EvidenceMap,
  tailored: TailoredResume,
): TailoredResume {
  const evidenceSnippets = [
    ...resume.experience.flatMap((item) => item.evidence.snippets),
    ...resume.projects.flatMap((item) => item.evidence.snippets),
    ...map.matches.flatMap((item) => item.supporting.map((support) => support.snippet)),
  ];

  const warnings = [...tailored.notes.warnings];

  const experience = tailored.experience.map((role, index) => {
    const validatedBullets = role.bullets.filter((bullet) =>
      isBulletSupported(bullet, evidenceSnippets),
    );
    if (validatedBullets.length > 0) {
      if (validatedBullets.length < role.bullets.length) {
        warnings.push(`Removed unsupported bullet(s) from experience item ${index + 1}.`);
      }
      return { ...role, bullets: validatedBullets };
    }

    const fallback = (resume.experience[index]?.bullets || []).slice(0, 4);
    if (fallback.length > 0) {
      warnings.push(`No validated AI bullets for experience item ${index + 1}; using source bullets.`);
      return { ...role, bullets: fallback };
    }

    warnings.push(`Experience item ${index + 1} has no verifiable bullets.`);
    return { ...role, bullets: [] };
  });

  const projects = tailored.projects.map((project, index) => {
    const validatedBullets = project.bullets.filter((bullet) =>
      isBulletSupported(bullet, evidenceSnippets),
    );
    if (validatedBullets.length > 0) {
      if (validatedBullets.length < project.bullets.length) {
        warnings.push(`Removed unsupported bullet(s) from project item ${index + 1}.`);
      }
      return { ...project, bullets: validatedBullets };
    }

    const fallback = (resume.projects[index]?.bullets || []).slice(0, 4);
    if (fallback.length > 0) {
      warnings.push(`No validated AI bullets for project item ${index + 1}; using source bullets.`);
      return { ...project, bullets: fallback };
    }

    return { ...project, bullets: [] };
  });

  const gaps = Array.from(
    new Set([
      ...tailored.notes.gaps,
      ...map.matches.filter((item) => item.gap).map((item) => item.jobItem),
    ]),
  );

  return {
    ...tailored,
    experience,
    projects,
    notes: {
      warnings: Array.from(new Set(warnings)),
      gaps,
    },
  };
}

export async function extractResume(resumeText: string): Promise<ResumeExtract> {
  const model = extractModel();
  const truncatedResume = truncateText(resumeText, MAX_RESUME_CHARS);

  const systemPrompt =
    "You extract structured resume data. Output JSON only matching the schema. Do not invent data. Use null when unknown.";

  const userPrompt = [
    "Extract data from this resume text.",
    "Use exact evidence snippets copied from the source text where required.",
    "Resume text:",
    truncatedResume,
  ].join("\n\n");

  const schemaHint = toSchemaHint({
    contact: { name: "string|null", email: "string|null", phone: "string|null", links: ["string"] },
    summary: "string|null",
    skills: ["string"],
    experience: [
      {
        company: "string|null",
        title: "string|null",
        location: "string|null",
        start: "string|null",
        end: "string|null",
        bullets: ["string"],
        evidence: { snippets: ["string"] },
      },
    ],
    projects: [{ name: "string|null", stack: ["string"], bullets: ["string"], evidence: { snippets: ["string"] } }],
    education: [{ school: "string|null", degree: "string|null", field: "string|null", start: "string|null", end: "string|null" }],
  });

  const raw = await callAiJsonWithModel<unknown>(model, systemPrompt, userPrompt, schemaHint);
  return parseOrThrow(resumeExtractSchema, raw, "resume_extract_validation_failed");
}

export async function extractJob(jobText: string): Promise<JobExtract> {
  const model = extractModel();
  const truncatedJob = truncateText(jobText, MAX_JOB_CHARS);

  const systemPrompt =
    "You extract structured job posting data. Output JSON only matching the schema. Do not invent data. Use null when unknown.";

  const userPrompt = ["Extract the role details from this job text.", "Job text:", truncatedJob].join("\n\n");

  const schemaHint = toSchemaHint({
    jobTitle: "string|null",
    company: "string|null",
    requirements: ["string"],
    responsibilities: ["string"],
    keywords: ["string"],
  });

  const raw = await callAiJsonWithModel<unknown>(model, systemPrompt, userPrompt, schemaHint);
  return parseOrThrow(jobExtractSchema, raw, "job_extract_validation_failed");
}

export async function mapEvidence(resume: ResumeExtract, job: JobExtract): Promise<EvidenceMap> {
  const model = extractModel();

  const systemPrompt = [
    "You map job requirements to resume evidence. Output JSON only matching the schema.",
    "Never fabricate support.",
    "Use only snippets already present in resume.experience[*].evidence.snippets and resume.projects[*].evidence.snippets.",
    "Set gap=true when support is missing.",
  ].join(" ");

  const userPrompt = JSON.stringify(
    {
      instructions: {
        jobItemsSource: "Use requirements + responsibilities as jobItem candidates.",
        confidenceGuidance: "high when direct and specific, med when partial, low when weak.",
      },
      job,
      resumeEvidenceOnly: {
        experience: resume.experience.map((item, index) => ({
          ref: `exp[${index}]`,
          company: item.company,
          title: item.title,
          snippets: item.evidence.snippets,
        })),
        projects: resume.projects.map((item, index) => ({
          ref: `proj[${index}]`,
          name: item.name,
          snippets: item.evidence.snippets,
        })),
        resumeSkills: resume.skills,
      },
    },
    null,
    2,
  );

  const schemaHint = toSchemaHint({
    matchedKeywords: ["string"],
    missingKeywords: ["string"],
    matches: [
      {
        jobItem: "string",
        supporting: [
          { source: "experience|project", ref: "exp[0]|proj[0]", snippet: "string", confidence: "low|med|high" },
        ],
        gap: true,
      },
    ],
  });

  const raw = await callAiJsonWithModel<unknown>(model, systemPrompt, userPrompt, schemaHint);
  return parseOrThrow(evidenceMapSchema, raw, "evidence_map_validation_failed");
}

export async function generateTailored(
  resume: ResumeExtract,
  job: JobExtract,
  map: EvidenceMap,
  targetTitle?: string,
  style?: GenerateStyle,
): Promise<TailoredResume> {
  const model = generateModel();
  const styleResult = generateStyleSchema.safeParse(style);
  const selectedStyle = styleResult.success ? styleResult.data : "ATS_FOCUSED";

  const systemPrompt = [
    "You generate truthful ATS resumes.",
    "Output JSON only matching the schema.",
    "Do not invent companies, dates, titles, tools, achievements, or numbers.",
    "Every bullet must be supported by provided evidence snippets.",
    "If support is missing, do not claim it and add it to notes.gaps.",
    "Keep ATS format simple and single-column with sections SUMMARY, CORE SKILLS, EXPERIENCE, PROJECTS, EDUCATION.",
  ].join(" ");

  const userPrompt = JSON.stringify(
    {
      style: selectedStyle,
      targetTitle: targetTitle?.trim() || null,
      job,
      resume,
      evidenceMap: map,
      styleRules: {
        CONSERVATIVE: "Minimal rewording, preserve source phrasing where possible.",
        ATS_FOCUSED: "Use relevant keywords naturally without stuffing.",
        IMPACT_FOCUSED: "Emphasize outcomes; quantify only when exact numbers exist in evidence snippets.",
      },
    },
    null,
    2,
  );

  const schemaHint = toSchemaHint({
    targetTitle: "string|null",
    summary: "string",
    coreSkills: ["string"],
    experience: [{ company: "string|null", title: "string|null", start: "string|null", end: "string|null", bullets: ["string"] }],
    projects: [{ name: "string|null", bullets: ["string"] }],
    education: [{ school: "string|null", degree: "string|null", field: "string|null", start: "string|null", end: "string|null" }],
    notes: { gaps: ["string"], warnings: ["string"] },
  });

  const raw = await callAiJsonWithModel<unknown>(model, systemPrompt, userPrompt, schemaHint);
  const tailored = parseOrThrow(tailoredResumeSchema, raw, "tailored_resume_validation_failed");
  return enforceEvidenceBoundaries(resume, map, tailored);
}
