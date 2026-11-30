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
