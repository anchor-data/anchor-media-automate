import { describe, expect, it } from "vitest";
import { aiModeSchema, sampleFieldsFor } from "@ama/shared";

describe("aiModeSchema", () => {
  it("is off by default, with both creative options off", () => {
    expect(aiModeSchema.parse({})).toEqual({ enabled: false, model: "gpt-image-2", quality: "medium", emoji: false, illustrations: false, fromTemplate: true });
  });

  it("keeps settings saved before the options existed", () => {
    expect(aiModeSchema.parse({ enabled: true, model: "gpt-image-1.5", quality: "high" })).toMatchObject({ enabled: true, emoji: false, illustrations: false, fromTemplate: true });
  });
});

describe("sampleFieldsFor", () => {
  const structure = ["cover", "empathy", "point", "point", "cta"] as const;

  it("fills every field of every page", () => {
    const fields = sampleFieldsFor(structure);
    expect(fields.s1_title).not.toBe("");
    expect(fields.s3_num).toBe("1");
    expect(fields.s4_num).toBe("2");
    expect(fields.s3_head).not.toBe(fields.s4_head);
    expect(fields.s5_cta).not.toBe("");
  });

  it("adds a relevant emoji to the headline fields only when asked", () => {
    expect(sampleFieldsFor(structure).s1_title).not.toMatch(/\p{Extended_Pictographic}/u);
    const withEmoji = sampleFieldsFor(structure, { emoji: true });
    expect(withEmoji.s1_title).toMatch(/\p{Extended_Pictographic}/u);
    expect(withEmoji.s3_num).toBe("1");
  });
});
