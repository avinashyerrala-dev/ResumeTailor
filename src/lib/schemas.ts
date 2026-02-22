import "server-only";
import { z } from "zod";

const nullableString = z.string().trim().min(1).nullable();

export const resumeExtractSchema = z
  .object({
    contact: z.object({
      name: nullableString,
      email: nullableString,
      phone: nullableString,
      links: z.array(z.string().trim().min(1)).max(10),
    }),
    summary: nullableString,
    skills: z.array(z.string().trim().min(1)).max(200),
    experience: z.array(
      z.object({
        company: nullableString,
        title: nullableString,
        location: nullableString,
        start: nullableString,
        end: nullableString,
        bullets: z.array(z.string().trim().min(1)).max(20),
        evidence: z.object({
          snippets: z.array(z.string().trim().min(1)).max(20),
        }),
      }),
    ),
    projects: z.array(
      z.object({
        name: nullableString,
        stack: z.array(z.string().trim().min(1)).max(30),
        bullets: z.array(z.string().trim().min(1)).max(20),
        evidence: z.object({
          snippets: z.array(z.string().trim().min(1)).max(20),
        }),
      }),
    ),
    education: z.array(
      z.object({
        school: nullableString,
        degree: nullableString,
        field: nullableString,
        start: nullableString,
        end: nullableString,
      }),
    ),
  })
  .strict();

export const jobExtractSchema = z
  .object({
    jobTitle: nullableString,
    company: nullableString,
    requirements: z.array(z.string().trim().min(1)).max(200),
    responsibilities: z.array(z.string().trim().min(1)).max(200),
    keywords: z.array(z.string().trim().min(1)).max(200),
  })
  .strict();

export const evidenceMapSchema = z
  .object({
    matchedKeywords: z.array(z.string().trim().min(1)).max(200),
    missingKeywords: z.array(z.string().trim().min(1)).max(200),
    matches: z.array(
      z.object({
        jobItem: z.string().trim().min(1),
        supporting: z.array(
          z.object({
            source: z.enum(["experience", "project"]),
            ref: z.string().trim().min(1),
            snippet: z.string().trim().min(1),
            confidence: z.enum(["low", "med", "high"]),
          }),
        ),
        gap: z.boolean(),
      }),
    ),
  })
  .strict();

export const tailoredResumeSchema = z
  .object({
    targetTitle: nullableString,
    summary: z.string().trim().min(1),
    coreSkills: z.array(z.string().trim().min(1)).max(200),
    experience: z.array(
      z.object({
        company: nullableString,
        title: nullableString,
        start: nullableString,
        end: nullableString,
        bullets: z.array(z.string().trim().min(1)).max(20),
      }),
    ),
    projects: z.array(
      z.object({
        name: nullableString,
        bullets: z.array(z.string().trim().min(1)).max(20),
      }),
    ),
    education: z.array(
      z.object({
        school: nullableString,
        degree: nullableString,
        field: nullableString,
        start: nullableString,
        end: nullableString,
      }),
    ),
    notes: z.object({
      gaps: z.array(z.string().trim().min(1)).max(200),
      warnings: z.array(z.string().trim().min(1)).max(200),
    }),
  })
  .strict();

export const generateStyleSchema = z.enum(["CONSERVATIVE", "ATS_FOCUSED", "IMPACT_FOCUSED"]);

export type ResumeExtract = z.infer<typeof resumeExtractSchema>;
export type JobExtract = z.infer<typeof jobExtractSchema>;
export type EvidenceMap = z.infer<typeof evidenceMapSchema>;
export type TailoredResume = z.infer<typeof tailoredResumeSchema>;
export type GenerateStyle = z.infer<typeof generateStyleSchema>;
