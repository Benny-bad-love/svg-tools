"use client";

import React, { useState } from "react";
import { useSvg, DownloadFormat } from "../context/SvgContext";

const FORMATS: { value: DownloadFormat; label: string }[] = [
  { value: "svg", label: "SVG" },
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPG" },
  { value: "webp", label: "WebP" },
];

const SCALES = [1, 2, 3, 4];

const selectClass =
  "p-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 focus:outline-none";

export const SvgEditor: React.FC = () => {
  const {
    svgCode,
    fileName,
    isValidSvg,
    validationMessage,
    setSvgCode,
    setFileName,
    handleDownload,
    loadExample
  } = useSvg();

  const [format, setFormat] = useState<DownloadFormat>("svg");
  const [scale, setScale] = useState(1);
  const isRaster = format !== "svg";
  const formatLabel = FORMATS.find((f) => f.value === format)?.label ?? "SVG";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-center">
          <label htmlFor="svg-code" className="font-medium">
            SVG Code
          </label>
          <button
            onClick={loadExample}
            className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Load Example
          </button>
        </div>
        <textarea
          id="svg-code"
          className={`w-full h-64 p-4 border rounded-lg focus:outline-none focus:ring-2 ${
            !isValidSvg && svgCode.trim()
              ? "border-red-500 bg-red-50 dark:bg-red-900/10 focus:ring-red-500"
              : "border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-blue-500"
          }`}
          placeholder="Paste your SVG code here (e.g., <svg>...</svg>)"
          value={svgCode}
          onChange={(e) => setSvgCode(e.target.value)}
        ></textarea>
        {!isValidSvg && svgCode.trim() && (
          <p className="text-red-500 text-sm mt-1">{validationMessage}</p>
        )}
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

      <div className="flex flex-wrap justify-center items-center gap-3 mt-4">
        <label className="sr-only" htmlFor="download-format">Format</label>
        <select
          id="download-format"
          className={selectClass}
          value={format}
          onChange={(e) => setFormat(e.target.value as DownloadFormat)}
        >
          {FORMATS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        {isRaster && (
          <>
            <label className="sr-only" htmlFor="download-scale">Scale</label>
            <select
              id="download-scale"
              className={selectClass}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              title="Output size relative to the SVG's own width/height"
            >
              {SCALES.map((s) => (
                <option key={s} value={s}>{s}x</option>
              ))}
            </select>
          </>
        )}
        <button
          onClick={() => handleDownload(format, scale)}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          disabled={!svgCode.trim()}
        >
          Download {formatLabel}
        </button>
      </div>
      {format === "jpeg" && (
        <p className="text-center text-xs text-gray-500 -mt-4">JPG has no transparency, so a white background is added.</p>
      )}

      {svgCode && isValidSvg && (
        <div className="mt-8">
          <h2 className="text-xl font-medium mb-2">Preview</h2>
          <div
            className="p-4 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 flex justify-center"
            dangerouslySetInnerHTML={{ __html: svgCode }}
          ></div>
        </div>
      )}
    </div>
  );
};