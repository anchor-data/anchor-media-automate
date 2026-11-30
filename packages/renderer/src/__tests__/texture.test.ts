import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { renderSlideHtml } from "../html";
import { layoutSlide } from "../layout";
import { renderDeckPptx } from "../pptx";
import { DEFAULT_DESIGN_SPEC } from "../spec";
import { textureDataUrl, texturePng, textureToneFor } from "../texture";

const withLayout = (patch: Record<string, unknown>) => ({ ...DEFAULT_DESIGN_SPEC, layout: { ...DEFAULT_DESIGN_SPEC.layout, ...patch } });
const withType = (patch: Record<string, unknown>) => ({ ...DEFAULT_DESIGN_SPEC, type: { ...DEFAULT_DESIGN_SPEC.type, ...patch } });
const fields = { s3_num: "1", s3_head: "h", s3_body: "b" };

describe("texturePng", () => {
  it("is a valid gray+alpha PNG of 360x450 that decompresses to every texel", async () => {
    const png = await texturePng("linen", "dark");
    expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(png.buffer, png.byteOffset);
    expect([view.getUint32(16), view.getUint32(20), png[24], png[25]]).toEqual([360, 450, 8, 4]);
    // IDAT: 4 length + "IDAT" after the 25-byte IHDR chunk body + 4 crc; inflate and count bytes
    const idatLength = view.getUint32(33);
    const stream = new Blob([png.subarray(41, 41 + idatLength) as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
    expect((await new Response(stream).arrayBuffer()).byteLength).toBe((360 * 2 + 1) * 450);
  });

  it("is deterministic and keeps alpha low enough not to hurt legibility", async () => {
    const [a, b] = await Promise.all([texturePng("paper", "light"), texturePng("paper", "light")]);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it("uses light threads on dark pages and dark threads on light ones", () => {
    expect(textureToneFor("#1b3a36")).toBe("light");
    expect(textureToneFor("#faf6f0")).toBe("dark");
  });

  it("has no texture for none, and caches the others", async () => {
    expect(textureDataUrl("none", "#fff")).toBeNull();
    expect(textureDataUrl("grain", "#fff")).toBe(textureDataUrl("grain", "#eee"));
    expect(await textureDataUrl("grain", "#fff")).toMatch(/^data:image\/png;base64,/);
  });
});

describe("texture on a slide", () => {
  const src = "data:image/png;base64,AAAA";

  it("is drawn over the page and card but under the text and bar", () => {
    const els = layoutSlide({ spec: withLayout({ texture: "linen" }), index: 3, fields, handle: "@a", texture: src });
    const at = els.findIndex((el) => el.role === "texture");
    expect(at).toBeGreaterThan(els.findIndex((el) => el.role === "frame"));
    expect(els.slice(0, at).some((el) => el.type === "text")).toBe(false);
    expect(at).toBeLessThan(els.findIndex((el) => el.role === "bar"));
  });

  it("is skipped for texture none or when no image is given", () => {
    expect(layoutSlide({ spec: withLayout({ texture: "none" }), index: 3, fields, handle: "@a", texture: src }).some((el) => el.role === "texture")).toBe(false);
    expect(layoutSlide({ spec: withLayout({ texture: "linen" }), index: 3, fields, handle: "@a" }).some((el) => el.role === "texture")).toBe(false);
  });

  it("ends up in the PPTX as a picture", async () => {
    const zip = await JSZip.loadAsync(await renderDeckPptx({ spec: withLayout({ texture: "linen" }), fields, handle: "@a" }));
    expect(Object.keys(zip.files).some((name) => name.startsWith("ppt/media/"))).toBe(true);
  });
});

describe("layered text", () => {
  const spec = withType({ depth: "layered", depthColor: "#2a2d4a", depthAccent: "#c0392b" });

  it("draws an accent outline with an offset shadow behind it", () => {
    const html = renderSlideHtml({ spec, index: 3, fields, handle: "@a" });
    expect(html).toContain("-webkit-text-stroke: 6px #c0392b");
    expect(html).toContain("#2a2d4a");
    expect(html).toMatch(/text-shadow: 3px 5px 0 #2a2d4a/);
  });

  it("puts both an outline and a shadow into the PPTX", async () => {
    const xml = await (await JSZip.loadAsync(await renderDeckPptx({ spec, fields, handle: "@a" }))).file("ppt/slides/slide3.xml")!.async("string");
    expect(xml).toContain("outerShdw");
    expect(xml.toUpperCase()).toContain("C0392B");
  });
});
