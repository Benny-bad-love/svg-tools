"use client";

import React, { useRef, useState } from "react";
import { useSvg, DownloadFormat } from "../context/SvgContext";
import { useCollections } from "../context/CollectionsContext";
import { useToast } from "../context/ToastContext";
import { usePersistentState } from "../hooks/usePersistentState";
import { SvgImage } from "./SvgImage";
import { byteSize, copyAsPng, copyText, formatBytes, optimizeSvg } from "../utils/svgUtils";

const FORMATS: { value: DownloadFormat; label: string }[] = [
  { value: "svg", label: "SVG" },
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPG" },
  { value: "webp", label: "WebP" },
];

const SCALES = [1, 2, 3, 4];

type PreviewBg = "checker" | "light" | "dark";
const PREVIEW_BGS: { value: PreviewBg; label: string; className: string }[] = [
  { value: "checker", label: "Transparent", className: "bg-checker" },
  { value: "light", label: "Light", className: "bg-white" },
  { value: "dark", label: "Dark", className: "bg-gray-900" },
];

const selectClass =
  "p-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 focus:outline-none";
const secondaryBtn =
  "px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:pointer-events-none";

export const SvgEditor: React.FC = () => {
  const {
    svgCode,
    fileName,
    isValidSvg,
    validationMessage,
    setSvgCode,
    setFileName,
    handleDownload,
    loadExample,
  } = useSvg();
  const { loadedSvg, updateLoadedSvg, detachLoadedSvg } = useCollections();
  const { notify } = useToast();

  const [format, setFormat] = useState<DownloadFormat>("svg");
  const [scale, setScale] = useState(1);
  const [previewBg, setPreviewBg] = usePersistentState<PreviewBg>("svgPreviewBg", "checker");
  const [isOptimizing, setIsOptimizing] = useState(false);
  // Code before the last optimise, so it can be undone while unchanged since
  const [preOptimize, setPreOptimize] = useState<{ before: string; after: string } | null>(null);
  const [isDropTarget, setIsDropTarget] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasCode = svgCode.trim().length > 0;
  const isRaster = format !== "svg";
  const formatLabel = FORMATS.find((f) => f.value === format)?.label ?? "SVG";
  const canUndoOptimize = preOptimize !== null && preOptimize.after === svgCode;
  const hasUnsavedChanges =
    loadedSvg !== undefined && (loadedSvg.svgCode !== svgCode || loadedSvg.name !== fileName.trim());

  const handleLoadExample = async () => {
    detachLoadedSvg();
    await loadExample();
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".svg") && file.type !== "image/svg+xml") {
      notify("That isn't an SVG file", "error");
      return;
    }
    detachLoadedSvg();
    setSvgCode(await file.text());
    setFileName(file.name);
  };

  const handleOptimize = async () => {
    setIsOptimizing(true);
    try {
      const before = svgCode;
      const after = await optimizeSvg(before);
      const [b, a] = [byteSize(before), byteSize(after)];
      if (a >= b) {
        notify("Already optimised. Nothing to remove.", "info");
        return;
      }
      setSvgCode(after);
      setPreOptimize({ before, after });
      notify(`Optimised: ${formatBytes(b)} → ${formatBytes(a)} (${Math.round((1 - a / b) * 100)}% smaller)`, "success");
    } catch (error) {
      notify(error instanceof Error ? `Couldn't optimise: ${error.message}` : "Couldn't optimise this SVG", "error");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await copyText(svgCode);
      notify("SVG code copied", "success");
    } catch {
      notify("Couldn't copy to the clipboard", "error");
    }
  };

  const handleCopyPng = async () => {
    try {
      await copyAsPng(svgCode, isRaster ? scale : 1);
      notify("PNG copied to the clipboard", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Couldn't copy the image", "error");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <label htmlFor="svg-code" className="font-medium">
            SVG Code
          </label>
          <div className="flex items-center gap-3 text-sm">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Open file…
            </button>
            <button
              onClick={handleLoadExample}
              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Load Example
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              openFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
        <textarea
          id="svg-code"
          className={`w-full h-64 p-4 font-mono text-sm border rounded-lg focus:outline-none focus:ring-2 ${
            isDropTarget
              ? "border-blue-500 ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20"
              : !isValidSvg && hasCode
                ? "border-red-500 bg-red-50 dark:bg-red-900/10 focus:ring-red-500"
                : "border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-blue-500"
          }`}
          placeholder="Paste your SVG code here, or drop an .svg file"
          value={svgCode}
          onChange={(e) => setSvgCode(e.target.value)}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              setIsDropTarget(true);
            }
          }}
          onDragLeave={() => setIsDropTarget(false)}
          onDrop={(e) => {
            if (e.dataTransfer.files.length > 0) {
              e.preventDefault();
              setIsDropTarget(false);
              openFile(e.dataTransfer.files[0]);
            }
          }}
        ></textarea>
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <p className="text-sm">
            {!isValidSvg && hasCode ? (
              <span className="text-red-500">{validationMessage}</span>
            ) : hasCode ? (
              <span className="text-gray-500">{formatBytes(byteSize(svgCode))}</span>
            ) : null}
          </p>
          <div className="flex gap-2 flex-wrap">
            {canUndoOptimize && (
              <button
                className={secondaryBtn}
                onClick={() => {
                  setSvgCode(preOptimize.before);
                  setPreOptimize(null);
                }}
              >
                Undo optimise
              </button>
            )}
            <button
              className={secondaryBtn}
              onClick={handleOptimize}
              disabled={!hasCode || !isValidSvg || isOptimizing}
              title="Remove metadata, comments and editor junk with SVGO"
            >
              {isOptimizing ? "Optimising…" : "Optimise"}
            </button>
            <button className={secondaryBtn} onClick={handleCopyCode} disabled={!hasCode}>
              Copy code
            </button>
            <button className={secondaryBtn} onClick={handleCopyPng} disabled={!hasCode || !isValidSvg}>
              Copy PNG
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="file-name" className="font-medium">
          File Name
        </label>
        <input
          id="file-name"
          type="text"
          className="w-full p-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
        />
      </div>

      {loadedSvg && (
        <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-900/20 text-sm">
          <span>
            Editing saved SVG <strong>{loadedSvg.name}</strong>
            {hasUnsavedChanges ? " with unsaved changes" : ""}
          </span>
          <div className="flex gap-2">
            <button
              onClick={updateLoadedSvg}
              disabled={!hasUnsavedChanges || !isValidSvg}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 disabled:pointer-events-none"
            >
              Update saved SVG
            </button>
            <button onClick={detachLoadedSvg} className={secondaryBtn} title="Stop linking the editor to this saved SVG">
              Detach
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-center items-center gap-3 mt-2">
        <label className="sr-only" htmlFor="download-format">
          Format
        </label>
        <select
          id="download-format"
          className={selectClass}
          value={format}
          onChange={(e) => setFormat(e.target.value as DownloadFormat)}
        >
          {FORMATS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        {isRaster && (
          <>
            <label className="sr-only" htmlFor="download-scale">
              Scale
            </label>
            <select
              id="download-scale"
              className={selectClass}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              title="Output size relative to the SVG's own width/height"
            >
              {SCALES.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </>
        )}
        <button
          onClick={() => handleDownload(format, scale)}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          disabled={!hasCode}
        >
          Download {formatLabel}
        </button>
      </div>
      {format === "jpeg" && (
        <p className="text-center text-xs text-gray-500 -mt-4">
          JPG has no transparency, so a white background is added.
        </p>
      )}

      {hasCode && isValidSvg && (
        <div className="mt-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-medium">Preview</h2>
            <div className="flex rounded-lg border border-gray-300 dark:border-gray-700 overflow-hidden text-sm" role="group" aria-label="Preview background">
              {PREVIEW_BGS.map((bg) => (
                <button
                  key={bg.value}
                  onClick={() => setPreviewBg(bg.value)}
                  aria-pressed={previewBg === bg.value}
                  className={`px-3 py-1 ${
                    previewBg === bg.value
                      ? "bg-blue-600 text-white"
                      : "hover:bg-gray-100 dark:hover:bg-gray-800"
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          </div>
          <div
            className={`p-4 border border-gray-300 dark:border-gray-700 rounded-lg flex justify-center ${
              PREVIEW_BGS.find((bg) => bg.value === previewBg)?.className
            }`}
          >
            <SvgImage svgCode={svgCode} alt="Preview of the SVG" className="max-w-full max-h-[60vh]" />
          </div>
        </div>
      )}
    </div>
  );
};
