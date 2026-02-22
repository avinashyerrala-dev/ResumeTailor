"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "../components/AuthProvider";
import { GoogleSignIn } from "../components/GoogleSignIn";
import { JobInputTabs, JobInputValue } from "../components/JobInputTabs";
import { MatchReportPanel, MatchReport } from "../components/MatchReport";
import { PreviewPanel } from "../components/PreviewPanel";
import { ResumeUploader } from "../components/ResumeUploader";
import { AdSlot } from "../components/AdSlot";

const styleOptions = ["CONSERVATIVE", "ATS_FOCUSED", "IMPACT_FOCUSED"] as const;

export default function AppPage() {
  const { token, user, setToken, signOut } = useAuth();
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobInput, setJobInput] = useState<JobInputValue>({
    mode: "text",
    jobText: "",
    jobUrl: "",
  });
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [previewPdfBase64, setPreviewPdfBase64] = useState<string | null>(null);
  const [matchReport, setMatchReport] = useState<MatchReport | null>(null);
  const [targetTitle, setTargetTitle] = useState("");
  const [style, setStyle] = useState<(typeof styleOptions)[number]>("ATS_FOCUSED");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canGenerate = useMemo(() => {
    if (!resumeFile) return false;
    if (jobInput.mode === "text") return jobInput.jobText.trim().length > 0;
    return jobInput.jobUrl.trim().length > 0;
  }, [jobInput, resumeFile]);

  const handleGenerate = async () => {
    if (!token || !resumeFile) return;
    setError(null);
    setIsGenerating(true);

    try {
      const formData = new FormData();
      formData.append("resume", resumeFile);
      if (jobInput.mode === "text") {
        formData.append("jobText", jobInput.jobText.trim());
      } else {
        formData.append("jobUrl", jobInput.jobUrl.trim());
      }
      if (targetTitle.trim()) {
        formData.append("targetTitle", targetTitle.trim());
      }
      formData.append("style", style);

      const res = await fetch("/api/resume/generate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.message ?? "Unable to generate resume.");
        return;
      }

      setGenerationId(payload.generationId);
      setPreviewPdfBase64(payload.previewPdfBase64);
      setMatchReport(payload.matchReport);
      setExpiresAt(payload.expiresAt);
    } catch {
      setError("Unable to generate resume.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!token || !generationId) return;
    setError(null);
    setIsDownloading(true);
    try {
      const res = await fetch(`/api/resume/download?generationId=${generationId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        setError(payload?.message ?? "Unable to download resume.");
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "tailored-resume.docx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Unable to download resume.");
    } finally {
      setIsDownloading(false);
    }
  };

  if (!token) {
    return (
      <main className="min-h-screen bg-atmosphere">
        <div className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
          <Link href="/" className="text-xs uppercase tracking-[0.3em] text-slate-400">
            ATS Resume Tailor
          </Link>
          <h1 className="font-display text-3xl text-ink">Sign in to start tailoring.</h1>
          <p className="text-sm text-slate-600">
            Use your Google account to generate secure previews and downloads.
          </p>
          <GoogleSignIn onCredential={setToken} />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-atmosphere">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-10 px-6 py-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-xs uppercase tracking-[0.3em] text-slate-400">
              ATS Resume Tailor
            </Link>
            <h1 className="font-display text-2xl text-ink">Workspace</h1>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            {user?.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.picture}
                alt={user.name ?? "User"}
                className="h-8 w-8 rounded-full border border-white"
              />
            ) : null}
            <span>{user?.email ?? "Signed in"}</span>
            <button
              type="button"
              onClick={signOut}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-ink"
            >
              Sign out
            </button>
          </div>
        </header>

        <AdSlot className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-4 text-center text-xs text-slate-400" />

        <section className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-6 rounded-3xl bg-white/80 p-6 shadow-soft">
            <h2 className="font-display text-xl text-ink">Resume inputs</h2>
            <ResumeUploader file={resumeFile} onChange={setResumeFile} />
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Target title (optional)</label>
              <input
                type="text"
                value={targetTitle}
                onChange={(event) => setTargetTitle(event.target.value)}
                placeholder="e.g., Senior Backend Engineer"
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-slateblue"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">Rewrite style</label>
              <select
                value={style}
                onChange={(event) => setStyle(event.target.value as (typeof styleOptions)[number])}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-slateblue"
              >
                {styleOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <JobInputTabs value={jobInput} onChange={setJobInput} />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canGenerate || isGenerating}
              className="w-full rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-slateblue disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isGenerating ? "Generating…" : "Generate"}
            </button>
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
            {expiresAt && (
              <p className="text-xs text-slate-500">
                Preview expires at {new Date(expiresAt).toLocaleTimeString()}.
              </p>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl bg-white/80 p-6 shadow-soft">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-ink">Watermarked preview</h2>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!generationId || isDownloading}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:text-ink disabled:cursor-not-allowed disabled:text-slate-300"
                >
                  {isDownloading ? "Downloading…" : "Download DOCX"}
                </button>
              </div>
              <div className="mt-4">
                <PreviewPanel previewPdfBase64={previewPdfBase64} />
              </div>
            </div>
            <div className="rounded-3xl bg-white/80 p-6 shadow-soft">
              <h2 className="font-display text-xl text-ink">Match report</h2>
              <div className="mt-4">
                <MatchReportPanel report={matchReport} />
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
