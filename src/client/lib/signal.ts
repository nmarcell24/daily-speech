/** The coloured lights of speaking clubs, moved so that red comes before the recording stops. */
export const LAMPS = [
  { at: 60, colour: "green", text: "Megvan az 1 perc. Bármikor befejezheted." },
  { at: 90, colour: "amber", text: "Fél perced maradt. Kezdd el lezárni." },
  { at: 110, colour: "red", text: "Mindjárt leáll. Jöhet a zárómondat." },
] as const;

/** The last lamp that has come on, or null in the first minute. */
export const lampAt = (seconds: number) => LAMPS.findLast(({ at }) => seconds >= at) ?? null;
