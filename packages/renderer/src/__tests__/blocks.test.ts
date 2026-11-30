import { parseEmphasis, stripEmphasis } from "@ama/shared";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { renderSlideHtml } from "../html";
import { layoutSlide, type LayoutEl } from "../layout";
import { renderDeckPptx } from "../pptx";
import { DEFAULT_DESIGN_SPEC } from "../spec";

const withLayout = (patch: Record<string, unknown>) => ({ ...DEFAULT_DESIGN_SPEC, layout: { ...DEFAULT_DESIGN_SPEC.layout, ...patch } });
const texts = (els: readonly LayoutEl[]) => els.filter((el): el is Extract<LayoutEl, { type: "text" }> => el.type === "text");

describe("[[boxed]] highlight markup", () => {
  it("parses as a boxed emphasized run and strips cleanly", () => {
    expect(parseEmphasis("特に[[言葉遣い]]です")).toEqual([
      { text: "特に", emphasis: false },
      { text: "言葉遣い", emphasis: true, box: true },
      { text: "です", emphasis: false }
    ]);
    expect(stripEmphasis("a[[b]]c{{d}}")).toBe("abcd");
  });

  const fields = { s3_num: "1", s3_head: "NG集", s3_body: "特に[[言葉遣い]]が大事" };
  const input = { spec: DEFAULT_DESIGN_SPEC, index: 3, fields, handle: "@a" };

  it("becomes big ink-colored text on a filled box, larger than a plain emphasis", () => {
    const run = texts(layoutSlide(input)).flatMap((el) => el.runs ?? []).find((r) => r.box);
    expect(run).toMatchObject({ text: "言葉遣い", color: DEFAULT_DESIGN_SPEC.type.boxInk, box: { fill: DEFAULT_DESIGN_SPEC.type.boxFill } });
    expect(run!.scale).toBeGreaterThanOrEqual(1.3);
    expect(run!.underline).toBeUndefined();
  });

  it("draws a filled span in HTML and a highlight in the PPTX", async () => {
    expect(renderSlideHtml(input)).toMatch(/<span style="[^"]*background: #ffffff[^"]*">言葉遣い<\/span>/);
    const xml = await (await JSZip.loadAsync(await renderDeckPptx({ spec: DEFAULT_DESIGN_SPEC, fields, handle: "@a" }))).file("ppt/slides/slide3.xml")!.async("string");
    expect(xml).toContain("highlight");
    expect(xml).not.toContain("[[");
  });
});

describe("list box", () => {
  const list = "× 了解しました！\n× なるほどです。\n× 貴社の〜";
  const els = (body: string) => layoutSlide({ spec: DEFAULT_DESIGN_SPEC, index: 3, fields: { s3_num: "1", s3_head: "NG", s3_body: body }, handle: "@a" });

  it("draws a white rounded panel with colored marks for a body whose lines all start with a mark", () => {
    const all = els(list);
    expect(all.some((el) => el.role === "decor" && el.type === "shape" && el.fill === "#ffffff" && el.shape === "roundRect")).toBe(true);
    const body = texts(all).find((el) => el.text.includes("了解"))!;
    expect(body.align).toBe("left");
    const marks = body.runs!.filter((run) => run.text.startsWith("×"));
    expect(marks).toHaveLength(3);
    expect(marks[0]!.color).toBe(DEFAULT_DESIGN_SPEC.type.boxInk);
  });

  it("leaves ordinary and single-line bodies alone", () => {
    expect(els("ふつうの文です。").some((el) => el.role === "decor" && el.type === "shape" && el.shape === "roundRect" && el.fill === "#ffffff")).toBe(false);
    expect(els("× 1行だけ").some((el) => el.role === "decor" && el.type === "shape" && el.shape === "roundRect" && el.fill === "#ffffff")).toBe(false);
  });
});

describe("thought bubble", () => {
  const fields = { s2_head: "不安だよね", s2_body: "本文" };
  const empathy = (bubble: boolean) => layoutSlide({ spec: withLayout({ bubble }), index: 2, fields, handle: "@a" });

  it("makes the empathy heading a white bubble with a three-circle tail", () => {
    const head = texts(empathy(true)).find((el) => el.text === "不安だよね")!;
    expect(head.fill).toBe("#ffffff");
    expect(empathy(true).filter((el) => el.role === "decor" && el.type === "shape" && el.shape === "ellipse" && el.fill === "#ffffff")).toHaveLength(3);
  });

  it("keeps the colored bar by default", () => {
    expect(texts(empathy(false)).find((el) => el.text === "不安だよね")!.fill).toBe(DEFAULT_DESIGN_SPEC.theme.bar);
  });
});

describe("page counter", () => {
  const counter = (pageCounter: boolean, index: number) =>
    texts(layoutSlide({ spec: withLayout({ pageCounter }), index, fields: { s1_title: "t", s1_sub: "s", s3_num: "1", s3_head: "h", s3_body: "b" }, handle: "@a" })).find((el) => /^\d+\/\d+$/.test(el.text));

  it("shows n/total on content pages only when switched on", () => {
    expect(counter(true, 3)?.text).toBe("3/8");
    expect(counter(true, 1)).toBeUndefined();
    expect(counter(false, 3)).toBeUndefined();
  });
});

describe("thought bubble with a long sentence", () => {
  it("wraps and stays inside the bubble", () => {
    const head = texts(layoutSlide({ spec: withLayout({ bubble: true }), index: 2, fields: { s2_head: "社会人のくせに、マナー悪っ…", s2_body: "b" }, handle: "@a" })).find((el) => el.fill === "#ffffff")!;
    expect(head.text.split("\n").length).toBeGreaterThan(1);
    expect(head.text.split("\n").length * head.px * 1.25).toBeLessThanOrEqual(head.box.h);
  });
});
