/** Search filter for GET /package/filter (sent as URL query parameters, like /payment/filter). */
export type PackageFilter = {
  SearchBy: string;
  SearchValue: string;
  PaymentStatus: string;
  Start: number;
  Length: number;
};

/** How /package/filter can search. */
export type PackageSearchBy = 'Box Number' | 'Tracking Number' | 'Sender Phone';

/** Unpaid packages for a box number, tracking number or sender's phone number. */
export const unpaidPackages = (searchBy: PackageSearchBy, value: string): PackageFilter => ({
  SearchBy: searchBy,
  SearchValue: value,
  PaymentStatus: 'UNPAID',
  Start: 0,
  Length: 1,
});

/**
 * One package from GET /package/filter. Only the fields the app uses are listed; `id` is assumed
 * (used to avoid adding the same package twice) and may be missing.
 */
export type Package = {
  id?: number | string;
  trackNo?: string;
  senderFullName: string;
  /** The sender's name as their payments are filed under (Auto Apply looks payments up by it). */
  senderFullName2?: string;
  receiverFullName?: string;
  equivalent?: string | number; // Package size.
  receiverAddress?: string;
  receiverTown?: string;
  receiverCity?: string;
  receiverState?: string;
  receiverPostal?: string;
  boxno: string;
  payable: number;
};

/** Receiver's address, town, city, state and postal code on one line (blank parts skipped). */
export const packageDestination = (pkg: Package): string =>
  [pkg.receiverAddress, pkg.receiverTown, pkg.receiverCity, pkg.receiverState, pkg.receiverPostal]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ');

/** A row in Apply Payment's To Pay list. */
export type ToPayItem = {
  id: string;
  /** The package's numeric id (`recordId` when applying a payment); null if the server sent none. */
  recordId: number | null;
  fullName: string;
  number: string; // Box number (has letters) or tracking number (digits only).
  amount: number;
};

/** The server may send the list directly or wrapped in an object (e.g. `{ data: [...] }`). */
export const packagesFromResponse = (response: unknown): Package[] => {
  if (Array.isArray(response)) return response;
  if (!response || typeof response !== 'object') return [];
  // A list wrapped in an object: `{ data: [...] }`, `{ Data: [...] }`, `{ items: [...] }`, ...
  const wrapped = response as Record<string, unknown>;
  for (const key of ['data', 'Data', 'items', 'Items', 'result', 'Result', 'records', 'Records']) {
    if (Array.isArray(wrapped[key])) return wrapped[key] as Package[];
  }
  // A single package on its own.
  if ('senderFullName' in wrapped || 'boxno' in wrapped) return [wrapped as Package];
  return [];
};

export const toPayItemFromPackage = (pkg: Package): ToPayItem => ({
  // Without an id, fall back to the package's details so the same one still isn't added twice.
  id: String(pkg.id ?? `${pkg.boxno}|${pkg.senderFullName}|${pkg.payable}`),
  recordId: pkg.id != null && pkg.id !== '' && Number.isInteger(Number(pkg.id)) ? Number(pkg.id) : null,
  fullName: pkg.senderFullName,
  number: pkg.boxno,
  amount: Number(pkg.payable) || 0,
});

/** Filter for GET /package/getAll (PackageFilterDto). The server adds the user's role and agent from the token. */
// TODO: add the filter fields (search, status, ...) once PackageFilterDto's fields are known.
export type PackageListFilter = Record<string, string | number>;

/** One row from GET /package/getAll (PackagesGetAllViewModel; `id` comes from BaseModel). */
export type PackageListItem = {
  id: number;
  senderFullName: string;
  boxno: string;
  equivalent: string;
  destination: string;
  status: string;
  /** When the package was created (read if the server sends it). */
  dateCreated?: string | null;
};

export type PackagesResponse = { data: PackageListItem[]; total: number };

/**
 * The first of `fields` that has a value in `record`, as text ('' when none). For package fields
 * whose exact names aren't known yet (e.g. phone numbers), so several likely names can be tried.
 */
export const packageText = (record: object | null | undefined, fields: string[]): string => {
  if (!record) return '';
  for (const field of fields) {
    const value = (record as Record<string, unknown>)[field];
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') return String(value).trim();
  }
  return '';
};
