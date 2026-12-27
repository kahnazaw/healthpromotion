// The server runs in UTC. Months and days are counted in Iraq time (UTC+3, no summer time).
const OFFSET = 3 * 60 * 60 * 1000;

/** Start (inclusive) and end (exclusive) of a month. Months outside 1-12 roll over to other years. */
export const monthRange = (year: number, month: number) => ({
  start: Date.UTC(year, month - 1, 1) - OFFSET,
  end: Date.UTC(year, month, 1) - OFFSET,
});

/** The month `back` months before the current one. */
export function monthsAgo(back: number) {
  const now = new Date(Date.now() + OFFSET);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

export const monthKey = ({ year, month }: { year: number; month: number }) =>
  `${year}-${String(month).padStart(2, "0")}`;
