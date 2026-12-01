import type { PackageSearchBy, ToPayItem } from '@/api/packages';
import type { ParcelNumberKind } from '@/utils/parcelNumber';

/** For each kind of number typed on Apply Payment: how the server searches it, and how messages name it. */
export const PACKAGE_SEARCH: Record<ParcelNumberKind, { searchBy: PackageSearchBy; what: string }> = {
  box: { searchBy: 'Box Number', what: 'box' },
  tracking: { searchBy: 'Tracking Number', what: 'tracking number' },
  phone: { searchBy: 'Sender Phone', what: 'phone number' },
};

/** Shown when several payments are selected and a second package is added. */
export const ONE_PACKAGE_ONLY_MESSAGE = 'You can only add one payable if you selected multiple payments.';

/** Newest package (highest id) first. Ids are package ids as text; non-numeric ones go last. */
export const sortToPay = (items: ToPayItem[]) =>
  [...items].sort((a, b) => (Number(b.id) || -Infinity) - (Number(a.id) || -Infinity));

/** Adds the item in id order, unless it is already in the list. */
export const addToPay = (items: ToPayItem[], item: ToPayItem) =>
  items.some((i) => i.id === item.id) ? items : sortToPay([...items, item]);

/**
 * Commission for each package when `amountToApply` is applied to the packages in `items`: what is
 * left after paying them, shared equally. (amountToApply - total payable) / number of packages,
 * rounded to 2 decimals, never below 0.
 */
export const commissionPerPackage = (amountToApply: number, items: ToPayItem[]) => {
  if (items.length === 0) return 0;
  const leftOver = Math.max(0, amountToApply - totalPayable(items));
  return Math.round((leftOver / items.length) * 100) / 100;
};

/** Sum of the payables in the list. */
export const totalPayable = (items: ToPayItem[]) => items.reduce((sum, item) => sum + item.amount, 0);
