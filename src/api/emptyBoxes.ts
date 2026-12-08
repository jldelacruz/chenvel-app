/**
 * Filter for GET /emptybox/getAll (EmptyBoxFilterDto), with the web app's field names. The server
 * adds the user's role and agent from the token.
 */
export type EmptyBoxFilter = {
  /** What `searchValue` is matched against (one of ORDER_SEARCH_BY), or ''. */
  searchBy: string;
  searchValue: string;
  /** 'YYYY-MM-DD', or '' for any date. */
  postingDate: string;
  postingDateEnd: string;
  deliveryDate: string;
  /** 0 = any. */
  companyId: number;
  agentId: number;
  prefecture: number;
  status: string;
  paymentStatus: string;
  /** 'YES', 'NO' or '' (any). */
  cod: string;
  isEcollect: string;
};

export const defaultEmptyBoxFilter: EmptyBoxFilter = {
  searchBy: '',
  searchValue: '',
  postingDate: '',
  postingDateEnd: '',
  deliveryDate: '',
  companyId: 0,
  agentId: 0,
  prefecture: 0,
  status: '',
  paymentStatus: '',
  cod: '',
  isEcollect: '',
};

const filterKeys = Object.keys(defaultEmptyBoxFilter) as (keyof EmptyBoxFilter)[];

/** How many filters are set (search by + search text count as one). */
export const countEmptyBoxFilters = (filter: EmptyBoxFilter): number =>
  filterKeys.filter((key) => key !== 'searchBy' && filter[key] !== defaultEmptyBoxFilter[key]).length;

/** URL parameters for the filter: only the fields that are set, so "no filter" sends nothing. */
export const emptyBoxFilterParams = (filter: EmptyBoxFilter) =>
  Object.fromEntries(
    filterKeys.filter((key) => filter[key] !== defaultEmptyBoxFilter[key]).map((key) => [key, filter[key]]),
  );

/** What the search text is matched against (same as the web app's ORDER_FILTER_CATEGORY). */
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

/** Order statuses (same as the web app's ORDER_STATUS). */
export const ORDER_STATUSES = ['LINED-UP', 'ORDERED', 'CANCELLED', 'RETURNED', 'DELIVERED'];

/** Payment statuses (same as the web app's PAID_UNPAID). */
export const ORDER_PAYMENT_STATUSES = ['UNPAID', 'PAID'];

/** Choices of "COD?" and "With Ecollect?" (same as the web app's ORDER_IS_COD). */
export const YES_NO = ['YES', 'NO'];

/** One empty-box order from GET /emptybox/getAll (EmptyBoxModel; `id` comes from BaseModel). */
export type EmptyBoxOrder = {
  id: number;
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
};

export type EmptyBoxesResponse = { data: EmptyBoxOrder[]; total: number };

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
