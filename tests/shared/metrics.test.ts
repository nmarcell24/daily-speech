import { describe, expect, it } from "vitest";
import { measureSpeech } from "../../src/shared/metrics.ts";

describe("measureSpeech", () => {
  it("counts words per minute", () => {
    expect(measureSpeech("egy két há négy öt ".repeat(12), 30).wordsPerMinute).toBe(120);
  });

  it("counts hyphenated words once and ignores punctuation", () => {
    expect(measureSpeech("Az e-mail – nos: „kész”!", 60).wordsPerMinute).toBe(4);
  });

  it("counts fillers and hesitations, the most frequent first", () => {
    const { fillers } = measureSpeech("Hát, ööö, szóval hát öhm... Hát ugye hmm, igen.", 60);
    expect(fillers).toEqual({
      total: 8,
      words: [
        { word: "hát", count: 3 },
        { word: "ööö", count: 3 },
        { word: "szóval", count: 1 },
        { word: "ugye", count: 1 },
      ],
    });
  });

  it("counts inflected forms of izé, but not of íz", () => {
    const { fillers } = measureSpeech("Kiment az izére, az izével, és érezte az ízét.", 60);
    expect(fillers).toEqual({ total: 2, words: [{ word: "izé", count: 2 }] });
  });

  it("does not count hesitation sounds as words", () => {
    expect(measureSpeech("ööö igen öhm nem", 60).wordsPerMinute).toBe(2);
  });

  it.each(["Ő ment el, mert ő tudta.", "A hátam fáj, és a hathatós szer elfogyott.", "Öt öreg."])(
    "finds no filler in: %s",
    (text) => {
      expect(measureSpeech(text, 60).fillers.total).toBe(0);
    },
  );

  it("ignores notes that were not spoken", () => {
    expect(measureSpeech("[szünet] Jó napot (nevet) mindenkinek.", 60).wordsPerMinute).toBe(3);
  });

  it("recognises accents written as separate characters", () => {
    expect(measureSpeech("hát".normalize("NFD"), 60).fillers.total).toBe(1);
  });

  it("handles an empty transcript", () => {
    expect(measureSpeech("", 60)).toEqual({ wordsPerMinute: 0, fillers: { total: 0, words: [] } });
  });
});
