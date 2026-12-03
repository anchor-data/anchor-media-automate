"use client";

import { designSpecSchema, ensureReadable } from "@ama/renderer/src/spec";
import { useState } from "react";
import { Icon } from "../icon";
import { Spinner } from "../ui/spinner";
import type { AccountDesignView, DesignTemplateView } from "../../lib/api";
import { AiSampleImage } from "./ai-sample-image";
import { SlidePreview } from "./design-summary";
import type { AiSampleUrls, BackgroundUrls } from "./use-account-design";

const TEMPLATE_LIMIT = 12;

interface TemplateManagerProps {
  design: AccountDesignView;
  handle: string;
  busy: boolean;
  backgrounds?: BackgroundUrls;
  /** Pictures the AI design mode drew for the templates (by template id and page). Shown instead of the template-drawn preview. */
  aiSamples?: AiSampleUrls;
  onDrawSample?: (templateId: string, pages?: number[]) => Promise<boolean>;
  /** The AI samples being drawn right now (a button of that template shows a loader). */
  aiDrawing?: { scope: string; pages: readonly number[] } | null;
  /** The template being applied right now. */
  applyingId?: string | null;
  onNew: () => void;
  onApply: (id: string) => Promise<boolean>;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

/** The design that a stored template draws with (older templates lack newer fields, which get their defaults). */
function specOf(template: DesignTemplateView) {
  return ensureReadable(designSpecSchema.parse(template.spec));
}

/** Saved designs of the account: create one, look at it, apply it (the replaced look is kept) or delete it. */
export function TemplateManager({ design, handle, busy, backgrounds, aiSamples = {}, onDrawSample, aiDrawing = null, applyingId = null, onNew, onApply, onRename, onDelete }: TemplateManagerProps) {
  const full = design.templates.length >= TEMPLATE_LIMIT;
  // Templates whose sample pages (cover, first point, closing page) are all shown, not just the cover.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => setExpanded((current) => (current.has(id) ? new Set([...current].filter((item) => item !== id)) : new Set([...current, id])));
  const rename = async (template: DesignTemplateView) => {
    const next = window.prompt("テンプレート名", template.name)?.trim();
    if (next && next !== template.name) await onRename(template.id, next);
  };
  const remove = async (template: DesignTemplateView) => {
    if (window.confirm(`「${template.name}」を削除しますか?`)) await onDelete(template.id);
  };
  return (
    <div className="stack gap-8">
      <div className="row gap-8" style={{ alignItems: "center", justifyContent: "space-between" }}>
        <h3 className="pane-title" style={{ margin: 0 }}>保存したテンプレート</h3>
        <button className="btn outline sm" disabled={busy || full} onClick={onNew}>
          <Icon name="plus" size={12} />新規作成
        </button>
      </div>
      {design.templates.length === 0 ? (
        <p className="muted small" style={{ margin: 0 }}>まだテンプレートがありません。「新規作成」から作れます。作っても、いま使っているデザインは変わりません。</p>
      ) : (
        <div className="row gap-12" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
          {design.templates.map((template) => {
            const active = template.id === design.activeTemplateId;
            const aiOn = design.aiMode.enabled;
            const aiCover = aiOn ? aiSamples[template.id]?.[1] : undefined;
            const open = expanded.has(template.id);
            const drawing = aiDrawing?.scope === template.id;
            const allPages = template.structure.map((_, index) => index + 1);
            const pages = open ? allPages : [1];
            return (
              <div key={template.id} className="stack gap-4" style={{ width: open ? "auto" : 150, maxWidth: open ? 500 : 150, minWidth: 0 }}>
                <div className="row gap-8" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                  {pages.map((page) => {
                    const ai = aiOn ? aiSamples[template.id]?.[page] : undefined;
                    return (
                      <div key={page} className="stack gap-4">
                        {open ? <span className="muted small">{page}ページ目</span> : null}
                        {ai ? (
                          <AiSampleImage src={ai} width={150} label={`${template.name}の${page}ページ目(AI)`} />
                        ) : (
                          <SlidePreview spec={specOf(template)} index={page} handle={handle} width={150} backgrounds={backgrounds} structure={template.structure} />
                        )}
                        {open && aiOn && !ai && onDrawSample ? (
                          <button className="btn outline sm" style={{ whiteSpace: "normal", height: "auto", minHeight: 30, lineHeight: 1.3, textAlign: "center" }} disabled={busy} onClick={() => void onDrawSample(template.id, [page])}>{drawing && (aiDrawing!.pages.length === 0 || aiDrawing!.pages.includes(page)) ? <><Spinner />描いています…</> : "このページをAIで描く"}</button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <button className="btn outline sm" style={{ whiteSpace: "normal", height: "auto", minHeight: 30, lineHeight: 1.3, textAlign: "center" }} onClick={() => toggle(template.id)}>{open ? "表紙だけ表示" : `全${allPages.length}ページを見る`}</button>
                <strong className="small" style={{ overflowWrap: "anywhere", wordBreak: "break-all" }}>{template.name}{active ? " (適用中)" : ""}</strong>
                {aiOn && onDrawSample ? (
                  <button className="btn outline sm" style={{ whiteSpace: "normal", height: "auto", minHeight: 30, lineHeight: 1.3, textAlign: "center" }} disabled={busy} onClick={() => void onDrawSample(template.id, allPages)}>
                    {drawing ? <><Spinner />AIで描いています…</> : aiCover ? `AIで全${allPages.length}ページを描き直す` : `AIで全${allPages.length}ページを描く`}
                  </button>
                ) : null}
                <div className="row gap-4">
                  <button className="btn primary sm" disabled={busy || active} onClick={() => void onApply(template.id)}>{applyingId === template.id ? <><Spinner />切り替え中…</> : "適用"}</button>
                  <button className="btn outline sm" disabled={busy} onClick={() => void rename(template)}>名前</button>
                  <button className="icon-btn" aria-label={`${template.name}を削除`} disabled={busy} onClick={() => void remove(template)}>
                    <Icon name="x" size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {full ? <p className="muted small" style={{ margin: 0 }}>テンプレートは最大{TEMPLATE_LIMIT}件までです。</p> : null}
    </div>
  );
}
