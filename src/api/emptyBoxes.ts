/**
 * What GET /emptybox/getAll gets as URL query parameters (EmptyBoxFilterDto): only the filters
 * that are set. The server adds the user's role and agent from the token.
 */
export type EmptyBoxFilter = Record<string, string | number>;

/**
 * The orders list's filter, as edited in the filter pop-up: the same fields as the web app's
 * "Filter Orders". '' / 0 means "not set". Dates are 'YYYY-MM-DD'.
 */
export type OrderFilter = {
  postingDate: string;
  postingDateEnd: string;
  deliveryDate: string;
  companyId: number;
  agentId: number;
  prefecture: number;
  searchBy: string;
  searchValue: string;
  status: string;
  paymentStatus: string;
  cod: string;
  isEcollect: string;
};

export const defaultOrderFilter: OrderFilter = {
  postingDate: '',
  postingDateEnd: '',
  deliveryDate: '',
  companyId: 0,
  agentId: 0,
  prefecture: 0,
  searchBy: '',
  searchValue: '',
  status: '',
  paymentStatus: '',
  cod: '',
  isEcollect: '',
};

const orderFilterKeys = Object.keys(defaultOrderFilter) as (keyof OrderFilter)[];

/**
 * The query parameters for a filter: only the fields that are set, so the unfiltered list is
 * requested exactly as before. "Search By" is only sent together with a search value.
 */
export const toEmptyBoxFilter = (filter: OrderFilter): EmptyBoxFilter => {
  const params: EmptyBoxFilter = {};
  const searching = !!filter.searchValue.trim() && !!filter.searchBy;
  for (const key of orderFilterKeys) {
    if (key === 'searchBy' || key === 'searchValue') {
      if (searching) params[key] = filter[key].trim();
    } else if (filter[key] !== defaultOrderFilter[key]) {
      params[key] = filter[key];
    }
  }
  return params;
};

/** How many filters are set in the filter pop-up (the search bar's search isn't counted). */
export const countOrderFilters = (filter: OrderFilter): number =>
  Object.keys(toEmptyBoxFilter({ ...filter, searchBy: '', searchValue: '' })).length;

/**
 * The "Search By" options the Orders search text could be meant for, most likely first (the
 * screen tries them all and shows the first that finds something; see useMultiSearch).
 *   - Letters and digits: an order code (like "ABC-123456-789"), or text in the memo.
 *   - Letters only: the client's, operator's or creator's name, or text in the memo.
 *   - Digits: a Dempio # (18 digits), a phone (9 to 11) or a postal code (7); the one whose
 *     length fits goes first. Memos often hold numbers too. Part of a value also matches.
 */
export const orderSearchCandidates = (value: string): string[] => {
  const text = value.trim();
  const hasLetter = /[a-z]/i.test(text);
  const hasDigit = /\d/.test(text);
  if (hasLetter && hasDigit) return ['Order Number', 'Memo'];
  if (hasLetter) return ['Client Name', 'Operator', 'Created By', 'Memo'];
  const digits = text.replace(/\D/g, '').length;
  if (digits === 7) return ['Postal', 'Tracking Number', 'Phone', 'Memo'];
  if (digits >= 9 && digits <= 11) return ['Phone', 'Tracking Number', 'Postal', 'Memo'];
  return ['Tracking Number', 'Phone', 'Postal', 'Memo'];
};

/** The option's name as shown in the app (e.g. 'Tracking Number' -> 'Dempio #'). */
export const orderSearchByLabel = (searchBy: string): string =>
  ORDER_SEARCH_BY.find((option) => option.value === searchBy)?.label ?? searchBy;

/** "Search By" choices of the order filter (same as the web app's ORDER_FILTER_CATEGORY). */
export const ORDER_SEARCH_BY = [
  { value: 'Tracking Number', label: 'Dempio #' },
  { value: 'Client Name', label: 'Client Name' },
  { value: 'Phone', label: 'Client Phone' },
  { value: 'Memo', label: 'Memo' },
  { value: 'Postal', label: 'Postal Code' },
  { value: 'Operator', label: 'Operator' },
  { value: 'Created By', label: 'Created By' },
  { value: 'Order Number', label: 'Order Code' },
];

/** "COD?" and "With Ecollect?" choices of the order filter (same as the web app's ORDER_IS_COD). */
export const ORDER_YES_NO = [
  { value: 'YES', label: 'YES' },
  { value: 'NO', label: 'NO' },
];

/** Payment statuses of the order filter (same as the web app's PAID_UNPAID). */
export const ORDER_PAYMENT_STATUSES = ['UNPAID', 'PAID'];

/** One empty-box order from GET /emptybox/getAll (EmptyBoxModel; `id` comes from BaseModel). */
export type EmptyBoxOrder = {
  id: number;
  /** Order number. Not in EmptyBoxModel's documented fields; read if the server sends it. */
  orderNo?: string | null;
  orderNumber?: string | null;
  trackingNo: string;
  postingDate: string;
  deliveryDate: string;
  company: string;
  agent: string;
  timeFrom: string;
  timeTo: string;
  name: string;
  phone: string;
  postalCode: string;
  prefecture: string;
  city: string;
  town: string;
  streetAddress: string;
  apartment: string;
  regQty: number | null;
  regRate: number | null;
  halfQty: number | null;
  halfRate: number | null;
  /** "Regular/Half" counts, formatted by the server. */
  totalOrder: string;
  /** Order status, if the server sends one. */
  status?: string | null;
};

/** The order's number: `orderNo` (or `orderNumber`), else its tracking number, else its id. */
export const orderNumber = (order: EmptyBoxOrder): string =>
  String(order.orderNo || order.orderNumber || order.trackingNo || `#${order.id}`);

export type EmptyBoxesResponse = { data: EmptyBoxOrder[]; total: number };

// Ported from commit f97e953 (the order form).

/** Order statuses (same as the web app's ORDER_STATUS). */
export const ORDER_STATUSES = ['LINED-UP', 'ORDERED', 'CANCELLED', 'RETURNED', 'DELIVERED'];

// ---------------------------------------------------------------------------------------------
// New order form
// ---------------------------------------------------------------------------------------------

export const ORDER_TIMES_FROM = ['08:00 am', '12:00 nn', '02:00 pm', '04:00 pm', '06:00 pm', '07:00 pm'];
export const ORDER_TIMES_TO = ['08:00 am', '12:00 nn', '02:00 pm', '04:00 pm', '06:00 pm', '08:00 pm', '09:00 pm'];

/** Mode of payment, `paidThru` (same as the web app's PAYMENT_ACCOUNT). */
export const PAYMENT_ACCOUNTS = [
  { value: 2, label: 'SERIAL NO. ACCOUNT' },
  { value: 4, label: 'AGENTS ACCOUNT' },
  { value: 5, label: 'CUSTOMERS ACCOUNT' },
  { value: 7, label: 'EBUENG CHELY ECHALUSE' },
  { value: 8, label: 'CONVENIENCE STORE' },
  { value: 9, label: 'SAGAWA EXPRESS E-COLLECT' },
  { value: 21, label: 'PH BANK' },
  { value: 20, label: 'COMMISSION' },
  { value: 10, label: 'OTHERS' },
];

/** Order types (same as the web app's CUSTOMER_STATUS2). */
export const ORDER_TYPES = ['TM', 'Viber', 'Received'];
/** Paying at a convenience store: marks the order "CONVINI". */
export const PAID_THRU_CONVINI = 8;
/** Sagawa e-collect: makes the order COD. */
export const PAID_THRU_COD = 9;

/** Prices in yen (same as the web app). */
export const ORDER_RATES = { regular: 600, half: 390, packingList: 10, sticker: 15 };

/** E-collect fee for a deposit (same steps as the web app); 0 above 300,000. */
export const eCollectRate = (deposit: number): number =>
  deposit <= 10000 ? 350 : deposit <= 30000 ? 440 : deposit <= 100000 ? 660 : deposit <= 300000 ? 1100 : 0;

export const MAX_DEPOSIT = 30000;
/** The delivery date can be at most this many days after the posting date. */
export const MAX_DELIVERY_DAYS = 6;

/** Body of POST /emptybox and PUT /emptybox/{id} (same fields as the web app's orderModel). */
export type NewOrder = {
  postingDate: string;
  deliveryDate: string;
  timeFrom: string;
  timeTo: string;
  name: string;
  phone: string;
  postalCode: string;
  prefecture: number;
  city: number;
  town: number;
  streetAddress: string;
  apartment: string;
  trackingNo: string;
  company: number;
  agent: number;
  paidThru: number;
  accountName: string;
  type: string;
  regQty: number;
  halfQty: number;
  pl: number;
  sticker: number;
  dempio: number;
  deliveryCharge: number;
  regAmount: number;
  halfAmount: number;
  plAmount: number;
  stickerAmount: number;
  eCollectRate: number;
  islandCharge: number;
  totalPayable: number;
  deposit: number;
  commission: number;
  cod: boolean;
  isEcollect: boolean;
  isGenkan: boolean;
  withConvini: boolean;
  isReplacement: boolean;
  memo: string;
  addnlNote: string;
  status: string;
  otherStatus: string;
  operator: string;
  // Not used by the form; sent with the web app's defaults.
  basicCharge: number;
  provincialCharge: number;
  orderRegQty: number;
  orderHalfQty: number;
  /** Destinations of a COD order; empty when the order is not COD. */
  orderChild: NewOrderChild[];
};

/** One destination of a COD order (same fields as the web app's orderChildModel). */
export type NewOrderChild = {
  id: number;
  /** Province and city in the Philippines. */
  stateId: number;
  cityId: number;
  /** Box size, one of EQUIVALENTS. */
  equivalent: string;
  quantity: number;
  /** Sagawa rate x quantity. */
  amount: number;
  /** Private rate x quantity. */
  privateAmount: number;
};

/** Box sizes (same as the web app's EQUIVALENT). */
export const EQUIVALENTS = [
  '2IN1',
  'UNDERSIZED',
  'REGULAR',
  'OVERSIZED 1.5',
  'OVERSIZED 2',
  'OVERSIZED 2.5',
  'OVERSIZED 3',
  'OVERSIZED 3.5',
  'OVERSIZED 4',
  'OVERSIZED 4.5',
  'OVERSIZED 5',
  'OVERSIZED 5.5',
  'OVERSIZED 6',
];

/** What GET /emptybox/rate needs to price one box to a destination. */
export type OrderRateArgs = {
  prefecture: number;
  agent: number;
  cityId: number;
  equivalent: string;
  postalCode: string;
};
/** Price of one box: by Sagawa, and by private delivery. */
export type OrderRate = { sagawa: number; privateP: number };

/**
 * One order as returned by GET /emptybox/{id}, used to fill in the edit form. Same fields as
 * NewOrder (types assumed from the web app), plus a few the form doesn't show but must send back.
 */
export type OrderRecord = Partial<Omit<NewOrder, 'orderChild'>> & {
  orderChild?: Partial<NewOrderChild>[] | null;
  consigneePhone?: string | null;
  pasabayRegQty?: number | null;
  pasabayHalfQty?: number | null;
};

/** Response of POST /emptybox, e.g. { message: 'Insert Success', message1: '...' }. */
export type SaveOrderResponse = { message: string; message1?: string | null };

/** Last order of a phone number (GET /emptybox/lastOrder), used to fill in a returning client. */
export type LastOrder = {
  name?: string | null;
  postalCode?: string | null;
  prefecture?: number | null;
  city?: number | null;
  town?: number | null;
  streetAddress?: string | null;
  apartment?: string | null;
  agent?: number | null;
};
