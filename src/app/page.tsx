import Link from "next/link";
import { LandingClient } from "./components/LandingClient";
import { AdSlot } from "./components/AdSlot";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-atmosphere">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-12">
        <header className="flex items-center justify-between text-sm text-slate-600">
          <span className="font-display text-lg text-ink">ATS Resume Tailor</span>
          <Link href="/app" className="hover:text-ink">
            Workspace
          </Link>
        </header>

        <div className="mt-16 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-500">
              Built for ATS clarity
            </div>
            <h1 className="font-display text-4xl text-ink sm:text-5xl">
              Tailor every resume with a secure, preview-first workflow.
            </h1>
            <p className="text-lg text-slate-600">
              Upload your resume, paste a job description, and generate an ATS-friendly DOCX with
              instant watermarked previews. No data is stored beyond 30 minutes.
            </p>
            <div className="flex flex-wrap gap-4 text-sm text-slate-600">
              <span className="rounded-full border border-slate-200 bg-white/70 px-4 py-2">
                PDF + DOCX supported
              </span>
              <span className="rounded-full border border-slate-200 bg-white/70 px-4 py-2">
                Secure Google Sign-In
              </span>
              <span className="rounded-full border border-slate-200 bg-white/70 px-4 py-2">
                Watermarked preview
              </span>
            </div>
            <LandingClient />
          </div>

          <div className="space-y-6">
            <div className="glass rounded-3xl p-6 shadow-soft">
              <h2 className="font-display text-xl text-ink">Preview before you download</h2>
              <p className="mt-3 text-sm text-slate-600">
                The preview is rendered to canvas only. You download the clean DOCX when ready.
              </p>
              <div className="mt-6 space-y-3">
                <div className="h-20 rounded-2xl bg-white/70" />
                <div className="h-20 rounded-2xl bg-white/70" />
                <div className="h-20 rounded-2xl bg-white/70" />
              </div>
            </div>
            <AdSlot className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-center text-xs text-slate-400" />
          </div>
        </div>
      </div>
    </main>
  );
}
