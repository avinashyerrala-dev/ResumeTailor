"use client";

export type JobInputValue = {
  mode: "text" | "url";
  jobText: string;
  jobUrl: string;
};

export function JobInputTabs({ value, onChange }: { value: JobInputValue; onChange: (value: JobInputValue) => void }) {
  const mode = value.mode;

  const switchMode = (next: JobInputValue["mode"]) => {
    onChange({ ...value, mode: next });
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => switchMode("text")}
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            mode === "text" ? "bg-ink text-white" : "bg-white text-ink border border-slate-200"
          }`}
        >
          Paste Description
        </button>
        <button
          type="button"
          onClick={() => switchMode("url")}
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            mode === "url" ? "bg-ink text-white" : "bg-white text-ink border border-slate-200"
          }`}
        >
          Job URL
        </button>
      </div>

      {mode === "text" ? (
        <textarea
          rows={8}
          value={value.jobText}
          onChange={(event) => onChange({ ...value, jobText: event.target.value, mode })}
          placeholder="Paste the job description here..."
          className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-slateblue"
        />
      ) : (
        <input
          type="url"
          value={value.jobUrl}
          onChange={(event) => onChange({ ...value, jobUrl: event.target.value, mode })}
          placeholder="https://example.com/job-posting"
          className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-slateblue"
        />
      )}
    </div>
  );
}
