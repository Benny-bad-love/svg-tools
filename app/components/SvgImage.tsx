import React, { useMemo } from "react";
import { svgToDataUri } from "../utils/svgUtils";

type SvgImageProps = {
  svgCode: string;
  alt: string;
  className?: string;
};

/**
 * Shows SVG code as an <img>. Never inject user SVG into the page directly:
 * as an image its scripts can't run and its styles/ids can't leak.
 */
export const SvgImage: React.FC<SvgImageProps> = ({ svgCode, alt, className }) => {
  const src = useMemo(() => svgToDataUri(svgCode), [svgCode]);
  // next/image adds nothing for local data URIs
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} draggable={false} />;
};
