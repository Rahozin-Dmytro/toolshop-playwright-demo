/**
 * Date `years` years before today, shifted by `days`, as `YYYY-MM-DD`. "Today" is the UTC date, the one the API checks
 * age rules against. On 29 February the year shift lands on 1 March.
 */
export function dateYearsAgo(years: number, days = 0): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Card expiration date `MM/YYYY`, `months` months from the current UTC month (negative = in the past). */
export function expirationDate(months: number): string {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}
