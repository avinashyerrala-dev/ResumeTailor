"use client";

import { useEffect, useRef, useState } from "react";

export function PreviewPanel({ previewPdfBase64 }: { previewPdfBase64: string | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    if (!previewPdfBase64 || !containerRef.current) {
      return;
    }

    let cancelled = false;

    const renderPdf = async () => {
      setIsRendering(true);
      const container = containerRef.current;
      if (!container) {
        return;
      }
      container.innerHTML = "";

      const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

      const binary = atob(previewPdfBase64);
      const data = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        data[i] = binary.charCodeAt(i);
      }

      const loadingTask = pdfjsLib.getDocument({ data });
      const pdf = await loadingTask.promise;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        if (cancelled) {
          break;
        }
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.3 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
          continue;
        }
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.className = "rounded-lg border border-slate-200 shadow-soft bg-white";
        const renderContext = {
          canvasContext: context,
          viewport,
        };
        await page.render(renderContext).promise;
        container.appendChild(canvas);
      }

      if (!cancelled) {
        setIsRendering(false);
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
    };
  }, [previewPdfBase64]);

  if (!previewPdfBase64) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white/70 p-10 text-center text-sm text-slate-500">
        Preview will appear here after generation.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {isRendering && (
        <div className="text-xs uppercase tracking-wide text-slate-400">
          Rendering preview…
        </div>
      )}
      <div ref={containerRef} className="flex flex-col gap-4" />
    </div>
  );
}
