"use client";

import { useState } from "react";

interface SlideTileProps {
  readonly index: number;
  /** Rendered Canva image; falls back to a text tile while images load. */
  readonly url?: string;
  readonly headline?: string;
  readonly active?: boolean;
  readonly onSelect?: () => void;
  /** The image could not be loaded (e.g. its signed url expired). */
  readonly onImageError?: () => void;
  readonly variant?: "thumb" | "card";
  /** Load the image right away (the first pages); the others wait until they scroll into view. */
  readonly priority?: boolean;
}

/** Tone per page so the text fallback echoes the template's rhythm (dark hook, accent CTA). */
function toneOf(index: number): "dark" | "light" | "accent" {
  if (index === 0) return "dark";
  if (index === 7) return "accent";
  return "light";
}

export function SlideTile({ index, url, headline, active, onSelect, onImageError, variant = "thumb", priority = false }: SlideTileProps) {
  // Which url finished loading: a new url (re-exported preview) shows the placeholder again.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const loaded = url !== undefined && loadedUrl === url;
  const label = String(index + 1).padStart(2, "0");
  const body = (
    <>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed Canva CDN URLs, not optimizable
        <img
          src={url}
          alt={`スライド ${index + 1}`}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          width={1080}
          height={1350}
          onLoad={() => setLoadedUrl(url)}
          onError={onImageError}
        />
      ) : (
        <span className="slide-tile-text">{variant === "card" ? headline : ""}</span>
      )}
      <span className="slide-tile-no">{label}</span>
    </>
  );
  const className = `slide-tile ${variant} ${url ? "has-image" : toneOf(index)}${url && !loaded ? " loading" : ""}${active ? " active" : ""}`;
  if (!onSelect) return <div className={className}>{body}</div>;
  return (
    <button type="button" className={className} onClick={onSelect} aria-label={`スライド ${index + 1}`} aria-pressed={active}>
      {body}
    </button>
  );
}
