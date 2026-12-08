// Change these to your locale/currency.
const LOCALE = "en-US";
const CURRENCY = "JPY"; // Yen has no decimal places, so amounts are rounded to whole yen.

const moneyFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
});

export const formatMoney = (n: number) => moneyFormatter.format(n);

export const join = (
  sep: string,
  ...parts: (string | number | null | undefined)[]
) => parts.filter((p) => p !== null && p !== undefined && p !== "").join(sep);

/** Cuts `text` to at most `max` characters, ending with "..." when it was longer. */
export const truncate = (text: string, max: number): string => {
  const chars = Array.from(text.trim()); // Counts emoji and other wide characters as one.
  return chars.length > max ? `${chars.slice(0, max).join('').trimEnd()}...` : chars.join('');
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * A date from the server as MM/dd/yyyy, e.g. "2026-12-07" or "2026-12-07T09:30:00" -> "12/07/2026".
 * The calendar date is taken as written (no time-zone shift). Text that isn't a date comes back as is.
 */
export const formatDate = (value: string | null | undefined): string => {
  if (!value) return '';
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (ymd) return `${ymd[2]}/${ymd[3]}/${ymd[1]}`;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())}/${date.getFullYear()}`;
};

/** Names of the box sizes: short (phones / portrait) or in full (landscape / wide windows). */
export const boxSizeNames = (short: boolean) =>
  short ? { regular: 'REG', half: 'HLF' } : { regular: 'REGULAR', half: 'HALF' };

/**
 * A box size as the server writes it ("Regular", "Half"...), with the size names as `boxSizeNames`
 * gives them: "REG" / "HLF" when `short`, else "REGULAR" / "HALF" (any letter case, whole words).
 */
export const boxSize = (equivalent: string | number | null | undefined, short: boolean): string => {
  const names = boxSizeNames(short);
  return String(equivalent ?? '')
    .replace(/\bregular\b/gi, names.regular)
    .replace(/\bhalf\b/gi, names.half);
};
