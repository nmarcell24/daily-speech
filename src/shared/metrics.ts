const WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
/** Sounds such as "öö", "öhm" or "hmm". A lone "ő" is a pronoun, so it does not count. */
const HESITATION = /^(ö+(h*m+)?|őő+|e{2,}|h+m+|m{2,})$/u;
/** All inflected forms, such as "izére" or "izét". */
const IZE = /^izé/u;
/** Can be meaningful words too, so the interface shows them as possible fillers. */
const FILLER_WORDS = new Set([
  "hát",
  "ugye",
  "szóval",
  "igazából",
  "gyakorlatilag",
  "tulajdonképpen",
  "mondjuk",
  "úgymond",
  "konkrétan",
]);

export type Metrics = {
  wordsPerMinute: number;
  fillers: { total: number; words: { word: string; count: number }[] };
};

export function measureSpeech(transcript: string, seconds: number): Metrics {
  // Notes such as [nevet] or (szünet) were not spoken.
  const spoken = transcript.normalize("NFC").replace(/\[[^\]]*\]|\([^)]*\)/g, " ");
  const words = spoken.toLocaleLowerCase("hu").match(WORD) ?? [];

  const counts = new Map<string, number>();
  let hesitations = 0;
  for (const word of words) {
    const isHesitation = HESITATION.test(word);
    if (isHesitation) hesitations++;
    const filler = isHesitation ? "ööö" : IZE.test(word) ? "izé" : word;
    if (isHesitation || filler === "izé" || FILLER_WORDS.has(word)) {
      counts.set(filler, (counts.get(filler) ?? 0) + 1);
    }
  }

  const fillers = [...counts].map(([word, count]) => ({ word, count }));
  fillers.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, "hu"));
  return {
    wordsPerMinute: Math.round(((words.length - hesitations) / seconds) * 60),
    fillers: { total: fillers.reduce((sum, { count }) => sum + count, 0), words: fillers },
  };
}
