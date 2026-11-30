"use client";

import type { AiModeSetting } from "../../lib/api";

interface AiModeSettingsProps {
  aiMode: AiModeSetting;
  disabled: boolean;
  onSave: (aiMode: AiModeSetting) => Promise<boolean>;
}

/** Price of one page picture (USD). Medium is measured (6 pages cost $0.077 each, text check included); high is an estimate from the token prices. */
const PAGE_COST = { medium: "約$0.08(実測)", high: "約$0.2(目安・未測定)" } as const;

/**
 * AI design mode: instead of laying a page out from the template, an image model draws the whole page
 * (text included) in the style of the reference screenshots; the text is read back to catch mistakes.
 */
export function AiModeSettings({ aiMode, disabled, onSave }: AiModeSettingsProps) {
  return (
    <div className="stack gap-8">
      <h3 className="pane-title" style={{ margin: 0 }}>AIデザインモード</h3>
      <p className="muted small" style={{ margin: 0 }}>
        オンにすると、各ページを画像生成モデルが丸ごと描きます(文字込み)。参考画像の雰囲気にいちばん近くなりますが、文字は画像に焼き込まれるため Canva では直せません。直したいときは、エディタで文章を変えて反映すると、変えたページだけ描き直します。
      </p>
      <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
        <button className={`chip-btn${aiMode.enabled ? " active" : ""}`} disabled={disabled} onClick={() => void onSave({ ...aiMode, enabled: !aiMode.enabled })}>
          {aiMode.enabled ? "オン" : "オフ"}
        </button>
        <span className="muted small">品質</span>
        {(["medium", "high"] as const).map((quality) => (
          <button key={quality} className={`chip-btn${aiMode.quality === quality ? " active" : ""}`} disabled={disabled} onClick={() => void onSave({ ...aiMode, quality })}>
            {quality === "medium" ? "標準" : "高品質"}
          </button>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        1ページあたり {PAGE_COST[aiMode.quality]}(文字の確認で描き直した分が加わります)。1投稿は6〜8ページです。
      </p>
    </div>
  );
}
