"use client";

export type MatchReport = {
  topKeywords: string[];
  missingKeywords: string[];
  warnings: string[];
  gaps: string[];
};

export function MatchReportPanel({ report }: { report: MatchReport | null }) {
  if (!report) {
    return (
      <div className="text-sm text-slate-500">
        Generate a resume to see keyword coverage and warnings.
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="font-semibold text-slate-700">Top keywords</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {report.topKeywords.map((keyword) => (
            <span
              key={keyword}
              className="rounded-full bg-slate-100 px-3 py-1 text-xs uppercase tracking-wide"
            >
              {keyword}
            </span>
          ))}
        </div>
      </div>
      <div>
        <p className="font-semibold text-slate-700">Missing keywords</p>
        {report.missingKeywords.length === 0 ? (
          <p className="mt-2 text-slate-500">No obvious gaps detected.</p>
        ) : (
          <div className="flex flex-wrap gap-2 mt-2">
            {report.missingKeywords.map((keyword) => (
              <span
                key={keyword}
                className="rounded-full bg-amber-100 px-3 py-1 text-xs uppercase tracking-wide"
              >
                {keyword}
              </span>
            ))}
          </div>
        )}
      </div>
      {report.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
          <p className="font-semibold">Warnings</p>
          <ul className="mt-2 space-y-1">
            {report.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      {report.gaps.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900">
          <p className="font-semibold">Gaps</p>
          <ul className="mt-2 space-y-1">
            {report.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
