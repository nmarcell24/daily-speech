const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Budapest",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day in Budapest, such as "2026-12-28". */
export function budapestDay(time: number): string {
  return FORMAT.format(time);
}
