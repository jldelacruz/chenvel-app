/** Search filter for GET /package/filter (sent as URL query parameters, like /payment/filter). */
export type PackageFilter = {
  SearchBy: string;
  SearchValue: string;
  PaymentStatus: string;
  Start: number;
  Length: number;
};

/** How /package/filter can search. */
export type PackageSearchBy = 'Box Number' | 'Box Number (Like)' | 'Tracking Number' | 'Sender Phone' | 'Sender Name';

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
  /** "UNPAID", or "WITH REPORT" once paid (shown as PAID, see packagePaymentStatusLabel). */
  paymentStatus?: string;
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

/**
 * What GET /package/getAll gets as URL query parameters (PackageFilterDto): only the filters that
 * are set. The server adds the user's role and agent from the token.
 */
export type PackageListFilter = Record<string, string | number>;

/**
 * The packages list's filter, as edited in the filter pop-up: the same fields as the web app's
 * "Filter Packages". '' / 0 / false means "not set". Dates are 'YYYY-MM-DD'.
 * TODO: not yet on the app: ETA Range and Trucking Company.
 */
export type PackagesFilter = {
  isDeleted: boolean;
  isHold: boolean;
  pLDate: string;
  arrivalDate: string;
  /** Island group of the Philippines (PACKAGE_ISLANDS). */
  island: number;
  /** Country the package comes from; its prefectures are the choices of `senderState`. */
  origin: number;
  senderState: number;
  forwarder: number;
  companyId: number;
  agentId: number;
  /** Province of the Philippines. */
  statePH: number;
  searchBy: string;
  searchValue: string;
  /** Package status (PACKAGE_STATUSES); also set by the dropdown beside the Packages title. */
  status: string;
  paymentStatus: string;
  /** "Fragile?" on the form. */
  isCommercial: string;
  equivalent: string;
  approved: string;
};

export const defaultPackagesFilter: PackagesFilter = {
  isDeleted: false,
  isHold: false,
  pLDate: '',
  arrivalDate: '',
  island: 0,
  origin: 0,
  senderState: 0,
  forwarder: 0,
  companyId: 0,
  agentId: 0,
  statePH: 0,
  searchBy: '',
  searchValue: '',
  status: '',
  paymentStatus: '',
  isCommercial: '',
  equivalent: '',
  approved: '',
};

const packagesFilterKeys = Object.keys(defaultPackagesFilter) as (keyof PackagesFilter)[];

/**
 * The query parameters for a filter: only the fields that are set, so the unfiltered list is
 * requested exactly as before. "Search By" is only sent together with a search value.
 */
export const toPackageListFilter = (filter: PackagesFilter): PackageListFilter => {
  const params: PackageListFilter = {};
  const searching = !!filter.searchValue.trim() && !!filter.searchBy;
  for (const key of packagesFilterKeys) {
    const value = filter[key];
    if (key === 'searchBy' || key === 'searchValue') {
      if (searching) params[key] = String(value).trim();
    } else if (value !== defaultPackagesFilter[key]) {
      params[key] = typeof value === 'boolean' ? String(value) : value;
    }
  }
  return params;
};

/** How many filters are set in the filter pop-up (the search bar's search isn't counted). */
export const countPackagesFilters = (filter: PackagesFilter): number => {
  const { searchBy, searchValue, ...rest } = toPackageListFilter(filter);
  return Object.keys(rest).length;
};

/**
 * What "Search By" the Packages search text is, so the user doesn't have to choose it:
 *   - letters only (and spaces, dots, ...): a sender name, matched anywhere in it ("lhealy");
 *   - letters and digits: a box number, matched anywhere in it ("123FG327", or just "123FG");
 *   - exactly 11 digits: a sender phone;
 *   - any other digits: a tracking number.
 */
export const packageSearchByFor = (value: string): PackageSearchBy => {
  const text = value.trim();
  const hasLetter = /[a-z]/i.test(text);
  const hasDigit = /\d/.test(text);
  if (hasLetter && !hasDigit) return 'Sender Name';
  if (hasLetter) return 'Box Number (Like)';
  if (/^\d{11}$/.test(text)) return 'Sender Phone';
  return 'Tracking Number';
};

// Choices of the packages filter. TODO: all assumed, except where noted; check them against the
// web app's api/constants/lists.

/** Island groups (same as the web app's ISLAND). */
export const PACKAGE_ISLANDS = [
  { value: 1, label: 'NCR' },
  { value: 2, label: 'LUZON' },
  { value: 3, label: 'VISAYAS' },
  { value: 4, label: 'MINDANAO' },
];
/** country: only Japan's id is known (JAPAN_COUNTRY_ID). */
export const PACKAGE_ORIGINS = [{ value: 116, label: 'JAPAN' }];
/** REPORT_STATUS. "PAID" is only the label: the server knows it as "WITH REPORT". */
/** Package statuses, in the order a package goes through them (sent as `status`). */
export const PACKAGE_STATUSES = ['PACKING LIST', 'WITH DR', 'REMAINING', 'OUTGOING', 'DELIVERED'];

export const PACKAGE_PAYMENT_STATUSES = [
  { value: 'UNPAID', label: 'UNPAID' },
  { value: 'WITH REPORT', label: 'PAID' },
];

/** A payment status as shown to the user: "WITH REPORT" -> "PAID"; others as they are. */
export const packagePaymentStatusLabel = (value: string | null | undefined): string =>
  PACKAGE_PAYMENT_STATUSES.find((option) => option.value === value)?.label ?? value ?? '';
/** YES_NO ("Fragile?"). */
export const PACKAGE_YES_NO = ['YES', 'NO'];
/** YES_NO_SMALL ("Approved?"). */
export const PACKAGE_YES_NO_SMALL = ['Yes', 'No'];
/** Roles that don't get the "Approved?" filter (same as the web app). */
export const PACKAGE_NO_APPROVED_ROLES = ['Agent', 'Sub-Agent', 'Agent-Staff'];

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
