# ATS Resume Tailor - Agent Guide

## Product Overview
ATS Resume Tailor is a Next.js App Router app where authenticated users upload a resume (PDF/DOCX), provide job text or job URL, generate an AI-tailored ATS resume, view a watermarked preview in-browser, and download an unwatermarked DOCX.

## Scope
- Google Sign-In (GIS) on client
- Google ID token verification on every protected API route
- Resume extraction from PDF/DOCX
- Job extraction from pasted text or SSRF-safe URL fetch
- AI tailoring with strict evidence constraints
- Watermarked preview PDF + clean DOCX download
- In-memory TTL artifact storage and per-user rate limits
- No database

## Architecture
- `src/app`: App Router pages/components
- `src/app/api/*`: Node runtime route handlers
- `src/lib/auth.ts`: Google token verification
- `src/lib/ssrfSafeFetch.ts`: hardened URL fetcher
- `src/lib/fileParse.ts`: PDF/DOCX parsing
- `src/lib/schemas.ts`: Zod schemas + runtime validation
- `src/lib/aiClient.ts`: server-only multi-provider JSON client
- `src/lib/aiPipeline.ts`: extraction/mapping/generation flow
- `src/lib/docxGenerate.ts`: ATS DOCX rendering
- `src/lib/pdfPreview.ts`: watermarked preview rendering
- `src/lib/artifacts.ts`: TTL artifact ownership store

## AI Provider + Model Control
Use environment flags:
- `AI_PROVIDER`: `openai|deepseek|anthropic|gemini`
- `AI_MODEL_EXTRACT`: model for extraction/mapping
- `AI_MODEL_GENERATE`: model for final rewrite

Provider credentials (server-only):
- OpenAI: `OPENAI_API_KEY`
- DeepSeek: `DEEPSEEK_API_KEY`
- Anthropic: `ANTHROPIC_API_KEY`
- Gemini: `GEMINI_API_KEY`

## AI Pipeline
1. `extractResume(resumeText)`
- Lower-cost model (`AI_MODEL_EXTRACT`)
- Produces `ResumeExtract` with evidence snippets

2. `extractJob(jobText)`
- Lower-cost model (`AI_MODEL_EXTRACT`)
- Produces `JobExtract`

3. `mapEvidence(resume, job)`
- Lower-cost model (`AI_MODEL_EXTRACT`)
- Produces `EvidenceMap`
- Must use only extracted evidence snippets

4. `generateTailored(resume, job, map, targetTitle, style)`
- Stronger model (`AI_MODEL_GENERATE`)
- Produces `TailoredResume`
- Enforces no fabrication and evidence-only bullets

## Non-Hallucination Policy
- Never invent companies, dates, titles, tools, achievements, or metrics.
- Every generated bullet must be traceable to resume evidence snippets.
- Unsupported requirements must be represented as gaps.
- Server applies post-checks to remove unsupported bullets and record warnings.
- If validation fails, return safe `500 { "error": "internal" }` and never leak raw model output.

## Cost Control
- Split workloads by model strength:
  - Extraction and mapping on lower-cost model
  - Final rewrite on stronger model
- Truncate large raw inputs before prompting.
- Send structured JSON context instead of repeated long freeform prompts.

## Security Constraints
- Never expose secrets client-side.
- AI API keys are server-only.
- Verify Google token on each protected request.
- Preserve SSRF protections and file limits.
- Preserve per-user route rate limits.
- Do not log resume content, job content, or raw AI responses.

## Endpoint Contracts
### `GET /api/me`
- Auth: Bearer token
- 200: user claims `{ sub, email, name, picture }`
- 401: `{ "error": "unauthorized" }`

### `POST /api/resume/generate`
- Auth: Bearer token
- Multipart body:
  - `resume` (required)
  - `jobText` or `jobUrl` (required)
  - `targetTitle` (optional)
  - `style` in `CONSERVATIVE|ATS_FOCUSED|IMPACT_FOCUSED` (optional)
- 200:
```json
{
  "generationId": "uuid",
  "expiresAt": "ISO_TIMESTAMP",
  "previewPdfBase64": "...",
  "matchReport": {
    "topKeywords": ["..."],
    "missingKeywords": ["..."],
    "warnings": ["..."],
    "gaps": ["..."]
  }
}
```
- Errors: 400 / 401 / 429 / 500

### `GET /api/resume/download?generationId=...`
- Auth: Bearer token
- 200: DOCX attachment
- 404 on missing/not-owned/expired artifact

## Artifact Ownership Rules
- Store `{ ownerSub, docxBytes, previewPdfBytes, expiresAt }` in memory.
- TTL is 30 minutes.
- Download allowed only when `ownerSub` matches authenticated `sub` and item is not expired.

## Logging and Redaction Policy
- Do not log PII from resume/job content.
- Do not log raw AI responses.
- Keep server errors generic in API responses.

## Coding Conventions
- TypeScript strict mode.
- Keep server-only modules under `src/lib` with `import "server-only"`.
- Use Zod validation before consuming AI outputs.
- Keep ATS formatting simple: single column, standard headings only.
