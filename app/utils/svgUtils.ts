const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Validates SVG code
 * @param code SVG code to validate
 * @returns Object containing validation status and message
 */
export const validateSvg = (code: string): { isValid: boolean; message: string } => {
  if (!code.trim()) {
    return { isValid: true, message: "" };
  }

  try {
    if (!code.toLowerCase().includes("<svg") || !code.toLowerCase().includes("</svg>")) {
      return { isValid: false, message: "Missing SVG tags" };
    }

    const doc = new DOMParser().parseFromString(code, "image/svg+xml");
    if (doc.querySelector("parsererror")) {
      return { isValid: false, message: "Invalid SVG format" };
    }
    return { isValid: true, message: "" };
  } catch {
    return { isValid: false, message: "Error validating SVG" };
  }
};

/**
 * Adds the SVG namespace if it's missing. Inline SVG in HTML works without it,
 * but an SVG loaded as an image (or file) is blank unless it's declared.
 */
export const ensureXmlns = (svgCode: string): string => {
  const openTag = svgCode.match(/<svg\b[^>]*>/i);
  if (!openTag || /\sxmlns\s*=/.test(openTag[0])) return svgCode;
  return svgCode.replace(/<svg\b/i, `<svg xmlns="${SVG_NS}"`);
};

/**
 * Turns SVG code into a data URI for use in an <img>. Rendering SVGs as images
 * (rather than injecting them into the page) means scripts and event handlers
 * never run, and each SVG's <style> and ids stay isolated from the app and
 * from each other.
 */
export const svgToDataUri = (svgCode: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ensureXmlns(svgCode))}`;

/**
 * Replaces (or adds) the file extension
 */
export const withExtension = (fileName: string, ext: string): string => {
  const base = fileName.trim().replace(/\.[a-z0-9]+$/i, "") || "image";
  return `${base}.${ext}`;
};

/** Size of a string in bytes once saved as UTF-8 */
export const byteSize = (text: string): number => new Blob([text]).size;

export const formatBytes = (bytes: number): string =>
  bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;

const triggerDownload = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Downloads SVG code as a file
 * @returns false if the user cancelled
 */
export const downloadSvg = (svgCode: string, fileName: string, isValidSvg: boolean): boolean => {
  if (!svgCode.trim()) {
    throw new Error("Please enter some SVG code first");
  }
  if (!isValidSvg && !confirm("The SVG code appears to be invalid. Download anyway?")) {
    return false;
  }
  triggerDownload(new Blob([ensureXmlns(svgCode)], { type: "image/svg+xml" }), fileName);
  return true;
};

export type RasterFormat = "png" | "jpeg" | "webp";

export const RASTER_MIME: Record<RasterFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/**
 * Works out the intrinsic pixel size of an SVG from width/height or viewBox
 */
const getSvgSize = (svgEl: Element): { width: number; height: number } => {
  const parseLen = (v: string | null) => {
    if (!v || v.trim().endsWith("%")) return NaN;
    return parseFloat(v);
  };
  let width = parseLen(svgEl.getAttribute("width"));
  let height = parseLen(svgEl.getAttribute("height"));

  const vb = svgEl.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const vbW = vb && vb.length === 4 ? vb[2] : NaN;
  const vbH = vb && vb.length === 4 ? vb[3] : NaN;

  if (!width && !height) {
    width = vbW || 512;
    height = vbH || 512;
  } else if (!width) {
    width = vbW && vbH ? (height * vbW) / vbH : height;
  } else if (!height) {
    height = vbW && vbH ? (width * vbH) / vbW : width;
  }
  return { width, height };
};

/**
 * Renders SVG code to a raster image blob
 * @param scale Multiplier applied to the SVG's intrinsic size
 * @param background Fill colour; JPEG always gets one (defaults to white) since it has no transparency
 */
export const rasterizeSvg = async (
  svgCode: string,
  format: RasterFormat,
  scale = 1,
  background?: string
): Promise<Blob> => {
  if (!svgCode.trim()) {
    throw new Error("Please enter some SVG code first");
  }

  const doc = new DOMParser().parseFromString(svgCode, "image/svg+xml");
  const svgEl = doc.querySelector("svg");
  if (!svgEl || doc.querySelector("parsererror")) {
    throw new Error("The SVG code is invalid and can't be converted to an image");
  }

  const { width, height } = getSvgSize(svgEl);
  const outW = Math.max(1, Math.round(width * scale));
  const outH = Math.max(1, Math.round(height * scale));

  // Give the SVG explicit dimensions so the browser rasterises it at the right size
  svgEl.setAttribute("width", String(outW));
  svgEl.setAttribute("height", String(outH));
  if (!svgEl.getAttribute("viewBox")) {
    svgEl.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  const serialized = new XMLSerializer().serializeToString(svgEl);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The browser couldn't render this SVG"));
    image.src = svgToDataUri(serialized);
  });

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas isn't supported in this browser");

  const fill = format === "jpeg" ? background || "#ffffff" : background;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.drawImage(img, 0, 0, outW, outH);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, RASTER_MIME[format], 0.92)
  );
  if (!blob) throw new Error(`Your browser can't export ${format.toUpperCase()}`);
  return blob;
};

/**
 * Renders SVG code to a raster image (PNG/JPEG/WebP) and downloads it
 */
export const downloadRaster = async (
  svgCode: string,
  fileName: string,
  format: RasterFormat,
  scale = 1,
  background?: string
): Promise<void> => {
  const blob = await rasterizeSvg(svgCode, format, scale, background);
  triggerDownload(blob, withExtension(fileName, format === "jpeg" ? "jpg" : format));
};

/** Copies text to the clipboard */
export const copyText = (text: string): Promise<void> => navigator.clipboard.writeText(text);

/** Copies the SVG to the clipboard as a PNG image */
export const copyAsPng = async (svgCode: string, scale = 1): Promise<void> => {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("Your browser can't copy images to the clipboard");
  }
  // Safari needs the ClipboardItem created synchronously within the click, so pass the promise in
  await navigator.clipboard.write([
    new ClipboardItem({ "image/png": rasterizeSvg(svgCode, "png", scale) }),
  ]);
};

/**
 * Optimises SVG code with SVGO (loaded on demand, so it doesn't slow down the first page load)
 */
export const optimizeSvg = async (svgCode: string): Promise<string> => {
  const { optimize } = await import("svgo/browser");
  return optimize(svgCode, { multipass: true }).data;
};

/**
 * Loads example SVG
 * @returns Promise that resolves with example SVG content
 */
export const loadExampleSvg = async (): Promise<string> => {
  const response = await fetch("/example.svg");
  if (!response.ok) throw new Error("Failed to load example SVG");
  return response.text();
};
