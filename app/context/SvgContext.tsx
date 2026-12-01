"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import {
  validateSvg,
  downloadSvg,
  downloadRaster,
  loadExampleSvg,
  withExtension,
  RasterFormat,
} from "../utils/svgUtils";
import { useToast } from "./ToastContext";

export type DownloadFormat = "svg" | RasterFormat;

type SvgContextType = {
  svgCode: string;
  fileName: string;
  isValidSvg: boolean;
  validationMessage: string;

  // SVG actions
  setSvgCode: (code: string) => void;
  setFileName: (name: string) => void;
  handleDownload: (format?: DownloadFormat, scale?: number) => Promise<void>;
  loadExample: () => Promise<void>;
};

export const SvgContext = createContext<SvgContextType | undefined>(undefined);

export const SvgProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [svgCode, setSvgCode] = useState("");
  const [fileName, setFileName] = useState("image.svg");
  const { notify } = useToast();

  const { isValid: isValidSvg, message: validationMessage } = useMemo(() => validateSvg(svgCode), [svgCode]);

  const handleDownload = async (format: DownloadFormat = "svg", scale = 1) => {
    try {
      if (format === "svg") {
        downloadSvg(svgCode, withExtension(fileName, "svg"), isValidSvg);
      } else {
        await downloadRaster(svgCode, fileName, format, scale);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Download failed", "error");
    }
  };

  const loadExample = async () => {
    try {
      setSvgCode(await loadExampleSvg());
      setFileName("example.svg");
    } catch {
      notify("Failed to load example SVG", "error");
    }
  };

  const value = {
    svgCode,
    fileName,
    isValidSvg,
    validationMessage,

    setSvgCode,
    setFileName,
    handleDownload,
    loadExample,
  };

  return <SvgContext.Provider value={value}>{children}</SvgContext.Provider>;
};

// Custom hook to use the SVG context
export const useSvg = () => {
  const context = useContext(SvgContext);
  if (context === undefined) {
    throw new Error("useSvg must be used within an SvgProvider");
  }
  return context;
};
