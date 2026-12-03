"use client";

import { designSpecSchema, ensureReadable } from "@ama/renderer/src/spec";
import { Icon } from "../icon";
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
  onDrawSample?: (templateId: string) => Promise<boolean>;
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
export function TemplateManager({ design, handle, busy, backgrounds, aiSamples = {}, onDrawSample, onNew, onApply, onRename, onDelete }: TemplateManagerProps) {
  const full = design.templates.length >= TEMPLATE_LIMIT;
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
            return (
              <div key={template.id} className="stack gap-4" style={{ width: 150 }}>
                {aiCover ? (
                  <AiSampleImage src={aiCover} width={150} label={`${template.name}のAIサンプル`} />
                ) : (
                  <SlidePreview spec={specOf(template)} index={1} handle={handle} width={150} backgrounds={backgrounds} structure={template.structure} />
                )}
                <strong className="small">{template.name}{active ? " (適用中)" : ""}</strong>
                {aiOn && onDrawSample ? (
                  <button className="btn outline sm" disabled={busy} onClick={() => void onDrawSample(template.id)}>
                    {aiCover ? "AIで描き直す" : "AIで見本を描く"}
                  </button>
                ) : null}
                <div className="row gap-4">
                  <button className="btn primary sm" disabled={busy || active} onClick={() => void onApply(template.id)}>適用</button>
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
