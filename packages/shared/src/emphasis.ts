/**
 * Keyword emphasis inside slide copy. The creation agent (and people in the editor) wrap the words
 * that matter in `{{ }}`; the renderer draws them bigger / in another color / underlined.
 *
 * Two kinds: `{{word}}` (larger, colored, underlined) and `[[word]]` (a boxed highlight: big colored
 * text on a filled box, like a sticker). Markers never count toward a field's character limit and
 * never reach the final text.
 */

const MARKED = /\{\{([^{}]+?)\}\}|\[\[([^\[\]]+?)\]\]/g;

export interface TextRun {
  text: string;
  emphasis: boolean;
  /** A boxed highlight (`[[ ]]`); only present when true. */
  box?: true;
}

/** Split marked-up copy into runs. Unbalanced or empty markers are kept as plain text. */
export function parseEmphasis(text: string): TextRun[] {
  const runs: TextRun[] = [];
  let last = 0;
  for (const match of text.matchAll(MARKED)) {
    const start = match.index ?? 0;
    if (start > last) runs.push({ text: text.slice(last, start), emphasis: false });
    runs.push(match[2] !== undefined ? { text: match[2], emphasis: true, box: true } : { text: match[1]!, emphasis: true });
    last = start + match[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), emphasis: false });
  return runs;
}

/** The copy without markers. */
export function stripEmphasis(text: string): string {
  return parseEmphasis(text).map((run) => run.text).join("");
}

/** True when the copy carries at least one emphasized word. */
export function hasEmphasis(text: string): boolean {
  return parseEmphasis(text).some((run) => run.emphasis);
}

/**
 * Re-apply emphasis to the same text after line breaks were inserted: `plain` is the original
 * unmarked text, `wrapped` is `plain` plus "\n" characters. Runs are split at the new line breaks
 * so each run stays on one line.
 */
export function mapEmphasis(runs: readonly TextRun[], wrapped: string): TextRun[] {
  const out: TextRun[] = [];
  let cursor = 0;
  const push = (text: string, emphasis: boolean, box: boolean) => {
    if (text === "") return;
    const previous = out[out.length - 1];
    if (previous && previous.emphasis === emphasis && Boolean(previous.box) === box) out[out.length - 1] = { ...previous, text: previous.text + text };
    else out.push({ text, emphasis, ...(box ? { box: true as const } : {}) });
  };
  for (const run of runs) {
    for (const char of run.text) {
      while (wrapped[cursor] === "\n" && char !== "\n") {
        push("\n", false, false);
        cursor++;
      }
      push(char, run.emphasis, Boolean(run.box));
      cursor++;
    }
  }
  while (cursor < wrapped.length) push(wrapped[cursor++]!, false, false);
  return out;
}
