"use client";

/** A sample page drawn by the AI design mode (4:5), shown in the place of the template-drawn preview. */
export function AiSampleImage({ src, width, label }: { src: string; width: number; label: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by the API
    <img src={src} alt={label} width={width} style={{ width, aspectRatio: "4 / 5", objectFit: "cover", display: "block", borderRadius: 8, boxShadow: "0 1px 4px rgba(0,0,0,.2)" }} />
  );
}
