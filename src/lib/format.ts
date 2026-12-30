// Display formatting. Rounding happens here only, never in the risk engine,
// so a score is always classified from its unrounded value.

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * One decimal place, halves rounded up: 48 → "48.0", 52.55 → "52.6".
 * The tiny addition corrects computer arithmetic, which can hold 52.55 as
 * 52.54999999999999 and would then show 52.5. Display only.
 */
export function formatScore(score: number): string {
  return (Math.round((score + 1e-9) * 10) / 10).toFixed(1);
}

/** A weight as a percentage: 0.25 → "25%", 0.125 → "12.5%". */
export function formatWeight(weight: number): string {
  return `${Math.round(weight * 1000) / 10}%`;
}

/** "2026-11" → "November 2026". Text in, text out: no time zone involved. */
export function formatMonth(month: string): string {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1]} ${year}`;
}

/** "2026-06-05" → "5 June 2026". */
export function formatDate(date: string): string {
  return `${Number(date.slice(8))} ${formatMonth(date.slice(0, 7))}`;
}
