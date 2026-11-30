import type { AccountDesign, DesignTemplate } from "./deck-extras";
import { MAX_DESIGN_TEMPLATES } from "./deck-extras";

/**
 * Saved design templates of an account. The live design (`spec`, `summary`, `structure`) is what new
 * posts use; templates are named snapshots the owner can try, apply and delete without losing the
 * look that was live before. All functions return a new design and never mutate their input.
 */

export interface NewTemplate {
  name: string;
  spec: Record<string, unknown>;
  summary?: string;
  structure?: DesignTemplate["structure"];
}

const sameSpec = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export class TemplateLimitError extends Error {
  constructor() {
    super(`テンプレートは最大${MAX_DESIGN_TEMPLATES}件までです。不要なものを削除してください`);
  }
}

/** Add a template (defaults to the live design's summary and structure). Throws when the account is full. */
export function addTemplate(design: AccountDesign, input: NewTemplate, id: string, now: string): AccountDesign {
  if (design.templates.length >= MAX_DESIGN_TEMPLATES) throw new TemplateLimitError();
  const template: DesignTemplate = {
    id,
    name: input.name.trim().slice(0, 40) || "テンプレート",
    spec: input.spec,
    summary: input.summary ?? design.summary,
    structure: input.structure ?? design.structure,
    createdAt: now
  };
  return { ...design, templates: [...design.templates, template], updatedAt: now };
}

/** Snapshot the live design as a template, or null when there is no design yet. */
export function snapshotLive(design: AccountDesign, name: string, id: string, now: string): AccountDesign | null {
  return design.spec ? addTemplate(design, { name, spec: design.spec }, id, now) : null;
}

/** Keep the live look as a template before it is replaced, unless it is already saved or the account is full. */
export function backupLive(design: AccountDesign, name: string, id: string, now: string): AccountDesign {
  const saved = !design.spec || design.templates.some((template) => sameSpec(template.spec, design.spec));
  if (saved || design.templates.length >= MAX_DESIGN_TEMPLATES) return design;
  return addTemplate(design, { name, spec: design.spec! }, id, now);
}

/**
 * Make a template the live design. The look that was live is kept as a template first (unless it
 * already is one, or the account is full), so applying is always reversible.
 */
export function applyTemplate(design: AccountDesign, templateId: string, backupId: string, now: string): AccountDesign | null {
  const target = design.templates.find((template) => template.id === templateId);
  if (!target) return null;
  const withBackup = backupLive(design, `適用前 ${now.slice(0, 10)}`, backupId, now);
  return {
    ...withBackup,
    spec: target.spec,
    summary: target.summary,
    structure: target.structure,
    activeTemplateId: target.id,
    updatedAt: now
  };
}

export function removeTemplate(design: AccountDesign, templateId: string, now: string): AccountDesign | null {
  if (!design.templates.some((template) => template.id === templateId)) return null;
  return {
    ...design,
    templates: design.templates.filter((template) => template.id !== templateId),
    activeTemplateId: design.activeTemplateId === templateId ? null : design.activeTemplateId,
    updatedAt: now
  };
}

export function renameTemplate(design: AccountDesign, templateId: string, name: string, now: string): AccountDesign | null {
  if (!design.templates.some((template) => template.id === templateId)) return null;
  return {
    ...design,
    templates: design.templates.map((template) => (template.id === templateId ? { ...template, name: name.trim().slice(0, 40) || template.name } : template)),
    updatedAt: now
  };
}
