import { JAPAN_COUNTRY_ID } from './lookups';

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
  fullName: string;
  number: string; // Box number (has letters) or tracking number (digits only).
  amount: number;
};

/** The server may send the list directly or wrapped in an object (e.g. `{ data: [...] }`). */
export const packagesFromResponse = (response: unknown): Package[] => {
  if (Array.isArray(response)) return response;
  const wrapped = response as { data?: unknown } | null;
  return Array.isArray(wrapped?.data) ? wrapped.data : [];
};

export const toPayItemFromPackage = (pkg: Package): ToPayItem => ({
  // Without an id, fall back to the package's details so the same one still isn't added twice.
  id: String(pkg.id ?? `${pkg.boxno}|${pkg.senderFullName}|${pkg.payable}`),
  fullName: pkg.senderFullName,
  number: pkg.boxno,
  amount: Number(pkg.payable) || 0,
});

/**
 * Filter for GET /package/getAll (PackageFilterDto), with the web app's field names. Only the
 * fields the app's filter form has; the server adds the user's role and agent from the token.
 */
export type PackageListFilter = {
  /** What `searchValue` is matched against (one of PACKAGE_SEARCH_BY), or ''. */
  searchBy: string;
  searchValue: string;
  /** 'YYYY-MM-DD', or '' for any date. */
  pLDate: string;
  arrivalDate: string;
  /** Country id the package comes from. Always Japan: the filter form has no field for it. */
  origin: number;
  /** Sender's prefecture (state of the origin country); 0 = any. */
  senderState: number;
  /** Receiver's province in the Philippines; 0 = any. */
  statePH: number;
  status: string;
  /** Only packages on hold. */
  isHold: boolean;
};

export const defaultPackageListFilter: PackageListFilter = {
  searchBy: '',
  searchValue: '',
  pLDate: '',
  arrivalDate: '',
  origin: JAPAN_COUNTRY_ID,
  senderState: 0,
  statePH: 0,
  status: '',
  isHold: false,
};

const packageFilterKeys = Object.keys(defaultPackageListFilter) as (keyof PackageListFilter)[];

/** How many filters are set (search by + search text count as one). */
export const countPackageFilters = (filter: PackageListFilter): number =>
  packageFilterKeys.filter((key) => key !== 'searchBy' && filter[key] !== defaultPackageListFilter[key]).length;

/** What the search text is matched against (same as the web app's PACKAGE_FILTER_CATEGORY). */
export const PACKAGE_SEARCH_BY = [
  { value: 'Tracking Number', label: 'Tracking Number' },
  { value: 'Box Number', label: 'Box Number' },
  { value: 'Box Number (Like)', label: 'Box Number (Like)' },
  { value: 'Sender Name', label: 'Sender Name' },
  { value: 'Sender Phone', label: 'Sender Phone' },
  { value: 'Receiver Name', label: 'Receiver Name' },
  { value: 'Receiver Phone', label: 'Receiver Phone' },
  { value: 'DR Number', label: 'DR Number' },
  { value: 'Postal', label: 'Postal' },
  // Shown as "Order Code", sent as "Order Number" (as in the web app).
  { value: 'Order Number', label: 'Order Code' },
];

/** URL parameters for the filter: the origin (always sent) plus only the fields that are set. */
export const packageFilterParams = (filter: PackageListFilter) =>
  Object.fromEntries(
    packageFilterKeys
      .filter((key) => key === 'origin' || filter[key] !== defaultPackageListFilter[key])
      .map((key) => [key, filter[key]]),
  );

/** Package statuses (same as the web app's PACKAGE_STATUS). */
export const PACKAGE_STATUSES = [
  'PACKING LIST',
  'REMAINING',
  'WITH DR',
  'OUTGOING',
  'DELIVERED',
  'RETURNED TO (SENDER)',
  'RETURNED TO (JAPAN)',
  'RETURNED',
  'FORFEITED',
];

/** One row from GET /package/getAll (PackagesGetAllViewModel; `id` comes from BaseModel). */
export type PackageListItem = {
  id: number;
  senderFullName: string;
  boxno: string;
  equivalent: string;
  destination: string;
  status: string;
};

export type PackagesResponse = { data: PackageListItem[]; total: number };

type Maybe<T> = T | null | undefined;

/**
 * One package from GET /package/getPackageDetailsById?id= (PackageModel). Only the fields the
 * details pop-up shows are listed. Dates arrive already formatted as text (e.g. "11/19/2026").
 */
export type PackageDetails = {
  id: number;
  // Sender
  senderFullName: Maybe<string>;
  senderContact: Maybe<string>;
  senderPostal: Maybe<string>;
  senderState: Maybe<string>;
  senderCity: Maybe<string>;
  senderTown: Maybe<string>;
  senderAddress: Maybe<string>;
  // Receiver
  receiverFullName: Maybe<string>;
  receiverContact: Maybe<string>;
  receiverState: Maybe<string>;
  receiverCity: Maybe<string>;
  receiverPostal: Maybe<string>;
  receiverAddress: Maybe<string>;
  // Company
  company: Maybe<string>;
  agent: Maybe<string>;
  // Box
  boxno: Maybe<string>;
  trackNo: Maybe<string>;
  equivalent: Maybe<string | number>;
  status: Maybe<string>;
  datePL: Maybe<string>;
  memo: Maybe<string>;
  // Arrival
  shipmentNumber: Maybe<string>;
  shipmentStatus: Maybe<string>;
  departureDate: Maybe<string>;
  eta: Maybe<string>;
  arrivalDate: Maybe<string>;
  dateSticker: Maybe<string>;
  whseRoom: Maybe<string>;
  whseRoomDate: Maybe<string>;
  shipmentMemo: Maybe<string>;
  // Hold
  isHold: Maybe<boolean>;
  dateHold: Maybe<string>;
  isUnhold: Maybe<boolean>;
  dateUnhold: Maybe<string>;
  // Delivery
  checker: Maybe<string>;
  driver: Maybe<string>;
  helper: Maybe<string>;
  deliveryPhone: Maybe<string>;
  dateTimeOut: Maybe<string>;
  dateOut: Maybe<string>;
  dateForwarded: Maybe<string>;
  dateDelivered: Maybe<string>;
  deliveryNotes: Maybe<string>;
  dispatchNumber: Maybe<string | number>;
  deliveryRange: Maybe<string>;
  expectedDeliveryDate: Maybe<string>;
  dateReturned: Maybe<string>;
  deliveryStatus: Maybe<string>;
  // Payment
  paymentStatus: Maybe<string>;
  basicRate: Maybe<number>;
  islandCharge: Maybe<number>;
  provincialCharge: Maybe<number>;
  totalUnpaidEmptyBox: Maybe<number>;
  totalPaid: Maybe<number>;
  datePayment: Maybe<string>;
  dateReport: Maybe<string>;
  isRequest: Maybe<string>; // "YES" when a release was requested.
  dateRequest: Maybe<string>;
  release: Maybe<string>; // "YES" when released.
  approvedReleaseDate: Maybe<string>;
  releaseReason: Maybe<string>;
};
