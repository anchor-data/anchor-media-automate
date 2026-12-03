import { designSpecSchema, ensureReadable } from "@ama/renderer/src/spec";
import type { AccountDesignView } from "../../lib/api";
import type { AiSampleUrls } from "./use-account-design";

/**
 * The AI sample pictures the live design section shows. A template applied before the pictures were
 * moved over to the live design still holds them under its own id, so while the live design is exactly
 * that template (same look and structure) its pictures are shown, over any left from an older design.
 */
export function liveAiSamplesFor(design: AccountDesignView, aiSamples: AiSampleUrls): Readonly<Record<number, string>> {
  const live = aiSamples.live ?? {};
  const active = design.templates.find((template) => template.id === design.activeTemplateId);
  if (!active) return live;
  try {
    const sameLook = JSON.stringify(ensureReadable(designSpecSchema.parse(active.spec))) === JSON.stringify(design.spec);
    const sameStructure = JSON.stringify(active.structure) === JSON.stringify(design.structure);
    return sameLook && sameStructure ? { ...live, ...aiSamples[active.id] } : live;
  } catch {
    return live;
  }
}
