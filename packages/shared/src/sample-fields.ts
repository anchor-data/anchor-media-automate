import { ROLE_FIELDS, type SlideRole } from "./deck-structure";

/** Sample copy per role so a design can be previewed without a post. Point pages cycle through the heads. */
const SAMPLE: Record<SlideRole, Record<string, string>> = {
  cover: { title: "転職で{{後悔しない}}3つの準備", sub: "3分でわかる" },
  empathy: { head: "不安だよね", body: "何から始めればいいか分からないのが、{{普通}}です。" },
  point: { head: "自己分析", body: "まず、自分を知ろう。得意と苦手を書き出して、特に[[大切なこと]]を見つけます。" },
  pick: { label: "まとめ", head: "NG例", body: "× 了解しました！\n× なるほどです。\n× 貴社の〜" },
  cta: { head: "保存して見返そう", cta: "フォローしてね" }
};

/** Longer bodies for previewing the dense layout. */
const DENSE_BODY: Partial<Record<SlideRole, string>> = {
  empathy: "何から始めればいいか分からない。求人が多すぎて選べない。今の仕事を続けるべきか迷う。みんな同じ悩みを抱えています。",
  point: "得意なことと苦手なことを書き出す。大切にしたい価値観を3つに絞る。過去の成果を数字で整理する。これが志望動機の土台になります。",
  pick: "まず転職の軸を1つ決める。次に気になる求人を3社まで絞る。条件を表にして比べる。迷ったら面談で話を聞いてみよう。"
};

/** Emoji that fit each sample head, added to the main line of a page when previewing the emoji option. */
const SAMPLE_EMOJI: Partial<Record<SlideRole, { field: string; emoji: string }>> = {
  cover: { field: "title", emoji: "✨" },
  empathy: { field: "head", emoji: "😢" },
  point: { field: "head", emoji: "💡" },
  pick: { field: "head", emoji: "📝" },
  cta: { field: "head", emoji: "📌" }
};

export interface SampleOptions {
  /** Longer bodies, to preview the dense layout. */
  dense?: boolean;
  /** Put a relevant emoji on the main line of each page. */
  emoji?: boolean;
}

const POINT_HEADS = ["自己分析", "軸を決める", "求人を比べる", "面接準備"] as const;

/** `s{page}_{name}` fields for every page of a structure, so a sample can be drawn for any structure. */
export function sampleFieldsFor(structure: readonly SlideRole[], { dense = false, emoji = false }: SampleOptions = {}): Readonly<Record<string, string>> {
  const fields: Record<string, string> = {};
  let point = 0;
  structure.forEach((role, index) => {
    const page = index + 1;
    if (role === "point") point += 1;
    for (const { name } of ROLE_FIELDS[role]) {
      const value = role === "point" && name === "num" ? String(point) : role === "point" && name === "head" ? POINT_HEADS[(point - 1) % POINT_HEADS.length]! : SAMPLE[role][name] ?? "";
      const text = dense && name === "body" ? DENSE_BODY[role] ?? value : value;
      const mark = emoji ? SAMPLE_EMOJI[role] : undefined;
      fields[`s${page}_${name}`] = mark?.field === name ? `${text}${mark.emoji}` : text;
    }
  });
  return fields;
}
