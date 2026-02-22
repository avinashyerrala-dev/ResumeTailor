# ATS Resume Tailor

A full-stack Next.js app that tailors ATS-friendly resumes with a secure, evidence-based AI pipeline. Users sign in with Google, upload a resume (PDF/DOCX), provide a job description or URL, get a watermarked preview rendered in-browser, and download a clean DOCX.

## Features
- Google Sign-In via Google Identity Services (GIS)
- Server-side token verification on protected routes
- Resume text extraction (`pdf-parse`, `mammoth`)
- SSRF-safe job URL fetch with strict limits
- AI pipeline with strict Zod schema validation
- Evidence mapping to prevent unsupported claims
- Watermarked preview PDF rendered to canvas (`pdfjs-dist`)
- Clean DOCX download for ATS submissions
- In-memory TTL artifacts (30 minutes) and per-user rate limits

## AI Provider Switching
Use `AI_PROVIDER` in `.env.local`:
- `openai`
- `deepseek`
- `anthropic`
- `gemini`

Shared model envs:
- `AI_MODEL_EXTRACT` for extraction/mapping steps
- `AI_MODEL_GENERATE` for final resume rewrite

Provider keys are server-only and never exposed to the client bundle.

## AI Pipeline
1. `extractResume` (small/cheap model): structured resume extraction + evidence snippets.
2. `extractJob` (small/cheap model): structured job requirements/keywords.
3. `mapEvidence` (small/cheap model): requirement-to-evidence matching + gap detection.
4. `generateTailored` (stronger model): ATS rewrite constrained by evidence map.

All AI outputs are validated with Zod. If JSON is invalid or schema validation fails, the API returns a safe 500 response.

## Tech Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS
- `google-auth-library`
- `formidable`
- `pdf-parse`, `mammoth`
- `docx`
- `pdf-lib`
- `pdfjs-dist`
- `zod`

## Local Setup
### Requirements
- Node.js LTS (18+)
- Google OAuth Web Client ID
- At least one AI provider API key

### 1) Install dependencies
```bash
npm install
```

### 2) Configure Google OAuth
1. Open Google Cloud Console -> APIs & Services -> Credentials.
2. Create OAuth Client ID (Web application).
3. Add `http://localhost:3000` as an authorized JavaScript origin.
4. Copy the client ID.

### 3) Create `.env.local`
```bash
cp .env.example .env.local
```
Set at minimum:
```bash
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
AI_PROVIDER=openai
AI_MODEL_EXTRACT=gpt-4.1-mini
AI_MODEL_GENERATE=gpt-4.1
OPENAI_API_KEY=sk-REPLACE_ME
```

If using other providers, set `AI_PROVIDER` and the matching key:
- `AI_PROVIDER=deepseek` + `DEEPSEEK_API_KEY`
- `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY`
- `AI_PROVIDER=gemini` + `GEMINI_API_KEY`

### 4) Run
```bash
npm run dev
```
Open `http://localhost:3000`.

## Test Generate + Download
1. Sign in with Google.
2. Upload resume PDF or DOCX (<= 5MB).
3. Paste job description or provide job URL.
4. Optionally set target title and rewrite style.
5. Click **Generate**.
6. Verify watermarked preview canvases render.
7. Click **Download DOCX** for clean document.

## Ads (Optional)
Ads are scaffolded but disabled by default.
1. Set `NEXT_PUBLIC_ADS_ENABLED=true`.
2. Set `NEXT_PUBLIC_ADSENSE_CLIENT` and `NEXT_PUBLIC_ADSENSE_SLOT`.
3. Restart the app.

## Security Notes
- AI provider keys are used only in server-side route/lib code.
- No secrets are exposed to client bundles.
- Google ID token verification runs on every protected request.
- Job URL fetch is SSRF hardened: protocol checks, DNS/IP filtering, redirect cap, timeout, max bytes.
- Resume file size/type validation enforced before parsing.
- Resume/job content and raw AI outputs are not logged.
- Sensitive endpoints use `no-store` and security headers.

## Scripts
- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run lint`
- `npm run typecheck`
