import { mapEmphasis, parseEmphasis, stripEmphasis } from "@ama/shared";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { renderSlideHtml } from "../html";
import { layoutSlide } from "../layout";
import { renderDeckPptx } from "../pptx";
import { contrastRatio, DEFAULT_DESIGN_SPEC, ensureReadable } from "../spec";
import { wrapJapanese } from "../wrap";

describe("parseEmphasis", () => {
  it("splits marked words into emphasized runs", () => {
    expect(parseEmphasis("{{NGワード}}は言葉遣い")).toEqual([
      { text: "NGワード", emphasis: true },
      { text: "は言葉遣い", emphasis: false }
    ]);
  });

  it("keeps plain text and unbalanced markers as they are", () => {
    expect(parseEmphasis("ただの文")).toEqual([{ text: "ただの文", emphasis: false }]);
    expect(parseEmphasis("{{閉じない")).toEqual([{ text: "{{閉じない", emphasis: false }]);
    expect(parseEmphasis("{{}}空")).toEqual([{ text: "{{}}空", emphasis: false }]);
  });

  it("strips markers", () => {
    expect(stripEmphasis("a{{b}}c{{d}}")).toBe("abcd");
  });
});

describe("mapEmphasis", () => {
  it("re-applies emphasis after line breaks were inserted", () => {
    const runs = parseEmphasis("面接で{{絶対に}}言ってはいけない言葉");
    const plain = stripEmphasis("面接で{{絶対に}}言ってはいけない言葉");
    const wrapped = wrapJapanese(plain, 6);
    const mapped = mapEmphasis(runs, wrapped);
    expect(mapped.map((run) => run.text).join("")).toBe(wrapped);
    expect(mapped.filter((run) => run.emphasis).map((run) => run.text).join("")).toBe("絶対に");
  });

  it("splits an emphasized word that is broken across lines", () => {
    const mapped = mapEmphasis([{ text: "あいうえ", emphasis: true }], "あい\nうえ");
    expect(mapped).toEqual([
      { text: "あい", emphasis: true },
      { text: "\n", emphasis: false },
      { text: "うえ", emphasis: true }
    ]);
  });
});

describe("emphasis in a rendered slide", () => {
  const fields = { s3_num: "1", s3_head: "NG集", s3_body: "面接で{{絶対に}}言ってはいけない言葉" };
  const input = { spec: DEFAULT_DESIGN_SPEC, index: 3, fields, handle: "@a" };

  it("draws marked words as styled runs with no markers left", () => {
    const body = layoutSlide(input).find((el) => el.type === "text" && el.text.includes("面接"));
    expect(body?.type === "text" && body.text).not.toContain("{{");
    const runs = body?.type === "text" ? body.runs : undefined;
    const marked = runs?.find((run) => run.scale);
    expect(marked?.text).toBe("絶対に");
    expect(marked?.color).toBeDefined();
    expect(marked?.underline).toBe(true);
  });

  it("renders spans in the HTML preview", () => {
    expect(renderSlideHtml(input)).toContain(">絶対に</span>");
    expect(renderSlideHtml(input)).not.toContain("{{");
  });

  it("writes colored runs into the PPTX", async () => {
    const bytes = await renderDeckPptx({ spec: DEFAULT_DESIGN_SPEC, fields, handle: "@a" });
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file("ppt/slides/slide3.xml")!.async("string");
    expect(xml).toContain("絶対に");
    expect(xml).toContain("E8590C");
    expect(xml).not.toContain("{{");
  });

  it("shrinks emphasized text so its larger lines still fit the box", () => {
    const cover = layoutSlide({ spec: DEFAULT_DESIGN_SPEC, index: 1, fields: { s1_title: "転職で{{後悔しない}}3つの準備", s1_sub: "x" }, handle: "@a" })
      .find((el) => el.type === "text" && el.text.includes("転職"));
    if (cover?.type !== "text") throw new Error("cover title missing");
    const lines = cover.text.split("\n").length;
    expect(lines * cover.px * 1.25 * DEFAULT_DESIGN_SPEC.type.emphasisScale).toBeLessThanOrEqual(cover.box.h);
  });
});

describe("emphasis readability and markup", () => {
  const fields = { s3_num: "1", s3_head: "NG集", s3_body: "面接で{{絶対に}}言ってはいけない言葉" };
  it("keeps the emphasis a highlight color on a dark card instead of turning it plain white", () => {
    const dark = ensureReadable({ ...DEFAULT_DESIGN_SPEC, theme: { ...DEFAULT_DESIGN_SPEC.theme, card: "#1b3a36" } });
    expect(dark.type.emphasisColor).not.toBe("#ffffff");
    expect(contrastRatio(dark.type.emphasisColor, "#1b3a36")).toBeGreaterThanOrEqual(3);
  });

  it("wraps runs in one inline element so the flex text box keeps them on the same lines", () => {
    const html = renderSlideHtml({ spec: DEFAULT_DESIGN_SPEC, index: 3, fields, handle: "@a" });
    expect(html).toMatch(/<div class="el text"[^>]*>面接で?<span>|<div class="el text"[^>]*><span>/);
  });
});

describe("text depth", () => {
  const fields = { s3_num: "1", s3_head: "NG集", s3_body: "本文です" };
  const deep = (depth: "shadow" | "outline" | "extrude") => ({
    ...DEFAULT_DESIGN_SPEC,
    type: { ...DEFAULT_DESIGN_SPEC.type, depth, depthColor: "#112233" }
  });

  it("is off by default and only applies to headings and numbers, never to body text", () => {
    const flat = layoutSlide({ spec: DEFAULT_DESIGN_SPEC, index: 3, fields, handle: "@a" });
    expect(flat.some((el) => el.type === "text" && el.effect)).toBe(false);
    const els = layoutSlide({ spec: deep("shadow"), index: 3, fields, handle: "@a" }).filter((el) => el.type === "text");
    const withEffect = els.filter((el) => el.type === "text" && el.effect).map((el) => (el.type === "text" ? el.text : ""));
    expect(withEffect).toContain("1");
    expect(els.find((el) => el.type === "text" && el.text === "本文です")?.type === "text" && (els.find((el) => el.type === "text" && el.text === "本文です") as { effect?: unknown }).effect).toBeFalsy();
  });

  it("draws CSS for each effect", () => {
    const html = (d: "shadow" | "outline" | "extrude") => renderSlideHtml({ spec: deep(d), index: 3, fields, handle: "@a" });
    expect(html("shadow")).toContain("text-shadow: 5px 7px 0 #112233");
    expect(html("outline")).toContain("-webkit-text-stroke: 7px #112233");
    expect(html("extrude")).toContain("9px 9px 0 #112233");
  });

  it("writes a shadow or outline into the PPTX", async () => {
    const shadow = await JSZip.loadAsync(await renderDeckPptx({ spec: deep("shadow"), fields, handle: "@a" }));
    expect(await shadow.file("ppt/slides/slide3.xml")!.async("string")).toContain("outerShdw");
    const outline = await JSZip.loadAsync(await renderDeckPptx({ spec: deep("outline"), fields, handle: "@a" }));
    expect(await outline.file("ppt/slides/slide3.xml")!.async("string")).toContain("112233");
  });
});

describe("dense density", () => {
  const body = "履歴書は結論から書く。職務要約は3行まで。数字で成果を示す。";
  const fields = { s3_num: "1", s3_head: "書類選考", s3_body: body };
  const bodyOf = (density: "standard" | "dense") =>
    layoutSlide({ spec: { ...DEFAULT_DESIGN_SPEC, layout: { ...DEFAULT_DESIGN_SPEC.layout, density } }, index: 3, fields, handle: "@a" })
      .find((el) => el.type === "text" && el.text.replace(/\n/g, "").includes("履歴書"));

  it("puts one sentence per line in a smaller, taller, left-aligned body", () => {
    const standard = bodyOf("standard");
    const dense = bodyOf("dense");
    if (standard?.type !== "text" || dense?.type !== "text") throw new Error("body missing");
    expect(dense.text.split("\n").filter((line) => line.endsWith("。")).length).toBeGreaterThanOrEqual(3);
    expect(dense.px).toBeLessThan(standard.px);
    expect(dense.box.h).toBeGreaterThan(standard.box.h);
    expect(dense.align).toBe("left");
  });

  it("keeps a very long dense body inside its box by shrinking the type", () => {
    const long = "あ".repeat(89) + "。";
    const el = layoutSlide({ spec: { ...DEFAULT_DESIGN_SPEC, layout: { ...DEFAULT_DESIGN_SPEC.layout, density: "dense" } }, index: 3, fields: { ...fields, s3_body: long }, handle: "@a" })
      .find((e) => e.type === "text" && e.text.includes("ああ"));
    if (el?.type !== "text") throw new Error("body missing");
    expect(el.text.split("\n").length * el.px * 1.25).toBeLessThanOrEqual(el.box.h);
  });
});

describe("fixed character", () => {
  const character = { src: "data:image/png;base64,AAAA", side: "right" as const, size: "m" as const, roles: ["cover", "point"] as const };
  const fields = { s1_title: "t", s1_sub: "s", s3_num: "1", s3_head: "h", s3_body: "b" };
  const imagesOf = (index: number, withCharacter = true) =>
    layoutSlide({ spec: DEFAULT_DESIGN_SPEC, index, fields, handle: "@a", ...(withCharacter ? { character } : {}) }).filter((el) => el.role === "character");

  it("is drawn on the chosen kinds of page only, standing on the bottom bar", () => {
    const [cover] = imagesOf(1);
    expect(cover?.type === "image" && cover.box.y + cover.box.h).toBe(1224);
    expect(imagesOf(3)).toHaveLength(1);
    expect(imagesOf(2)).toHaveLength(0); // empathy is not chosen
    expect(imagesOf(1, false)).toHaveLength(0);
  });

  it("sits behind the text and keeps its whole picture (contain)", () => {
    const els = layoutSlide({ spec: DEFAULT_DESIGN_SPEC, index: 3, fields, handle: "@a", character });
    const at = els.findIndex((el) => el.role === "character");
    expect(els.slice(at + 1).some((el) => el.type === "text")).toBe(true);
    expect(els.slice(0, at).some((el) => el.type === "text")).toBe(false);
    expect((els[at] as { fit?: string }).fit).toBe("contain");
  });
});
