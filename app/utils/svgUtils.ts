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
    // Check if it has SVG tags
    if (!code.toLowerCase().includes("<svg") || !code.toLowerCase().includes("</svg>")) {
      return { isValid: false, message: "Missing SVG tags" };
    }

    // Try parsing the SVG code as XML
    const parser = new DOMParser();
    const doc = parser.parseFromString(code, "image/svg+xml");
    const parserError = doc.querySelector("parsererror");

    if (parserError) {
      return { isValid: false, message: "Invalid SVG format" };
    } else {
      return { isValid: true, message: "" };
    }
  } catch {
    return { isValid: false, message: "Error validating SVG" };
  }
};

/**
 * Downloads SVG code as a file
 * @param svgCode SVG code to download
 * @param fileName Name of the file
 * @param isValidSvg Whether the SVG is valid
 * @returns Promise that resolves when download is complete or cancelled
 */
export const downloadSvg = (svgCode: string, fileName: string, isValidSvg: boolean): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (!svgCode.trim()) {
      alert("Please enter some SVG code first");
      reject("No SVG code provided");
      return;
    }

    if (!isValidSvg) {
      const proceed = confirm("The SVG code appears to be invalid. Download anyway?");
      if (!proceed) {
        resolve(); // User cancelled
        return;
      }
    }

    // Create blob from SVG
    const blob = new Blob([svgCode], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);

    // Create link and trigger download
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();

    // Clean up
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    resolve();
  });
};

export type RasterFormat = "png" | "jpeg" | "webp";

export const RASTER_MIME: Record<RasterFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/**
 * Replaces (or adds) the file extension
 */
export const withExtension = (fileName: string, ext: string): string => {
  const base = fileName.trim().replace(/\.[a-z0-9]+$/i, "") || "image";
  return `${base}.${ext}`;
};

/**
 * Works out the intrinsic pixel size of an SVG from width/height or viewBox
 */
const getSvgSize = (svgEl: SVGSVGElement): { width: number; height: number } => {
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
 * Renders SVG code to a raster image (PNG/JPEG/WebP) and downloads it
 * @param scale Multiplier applied to the SVG's intrinsic size
 * @param background Fill colour; JPEG always gets one (defaults to white) since it has no transparency
 */
export const downloadRaster = async (
  svgCode: string,
  fileName: string,
  format: RasterFormat,
  scale = 1,
  background?: string
): Promise<void> => {
  if (!svgCode.trim()) {
    alert("Please enter some SVG code first");
    throw new Error("No SVG code provided");
  }

  const doc = new DOMParser().parseFromString(svgCode, "image/svg+xml");
  const svgEl = doc.querySelector("svg");
  if (!svgEl || doc.querySelector("parsererror")) {
    alert("The SVG code is invalid and can't be converted to an image.");
    throw new Error("Invalid SVG");
  }

  const { width, height } = getSvgSize(svgEl as unknown as SVGSVGElement);
  const outW = Math.max(1, Math.round(width * scale));
  const outH = Math.max(1, Math.round(height * scale));

  // Give the SVG explicit dimensions so the browser rasterises it at the right size
  svgEl.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svgEl.setAttribute("width", String(outW));
  svgEl.setAttribute("height", String(outH));
  if (!svgEl.getAttribute("viewBox")) {
    svgEl.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  const serialized = new XMLSerializer().serializeToString(svgEl);
  const svgUrl = URL.createObjectURL(new Blob([serialized], { type: "image/svg+xml" }));

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to load SVG for rasterising"));
      image.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");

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

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = withExtension(fileName, format === "jpeg" ? "jpg" : format);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
};

/**
 * Loads example SVG
 * @returns Promise that resolves with example SVG content
 */
export const loadExampleSvg = async (): Promise<string> => {
  try {
    const response = await fetch('/example.svg');
    return await response.text();
  } catch (error) {
    console.error('Failed to load example:', error);
    throw new Error('Failed to load example SVG');
  }
};