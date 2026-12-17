/** One row of GET /commission/package/details: a package the company earned commission on. */
export type PackageCommission = {
  id: number;
  packageId: number;
  companyId: number;
  companyName: string;
  boxno: string;
  sender: string;
  destination: string;
  status: string;
  arrivalDate: string | null;
  paymentDate: string | null;
  commission: number;
  totalPayable: number;
  totalApplied: number;
  dateReport: string | null;
  payor: string;
  agentId: number;
  agentName: string;
  excludeCommission: boolean;
  isDeleted: boolean;
};

/** One row of GET /commission/emptybox/details: an empty-box order the company earned commission on. */
export type EmptyBoxCommission = {
  id: number;
  companyId: number;
  companyName: string;
  orderDate: string | null;
  orderNumber: string;
  clientName: string;
  regQty: number;
  halfQty: number;
  payable: number;
  paid: number;
  totalCharge: number;
  deliveryCharge: number;
  deposit: number;
  ecollectRate: number;
  amountReserved: number;
  remainingReserved: number;
  previousClaimed: number;
  claimable: number;
  commission: number;
  totalAttached: number;
  plSticker: number;
  agentName: string;
  isDeleted: boolean;
};

/** One page of a commission details list. DateReport is left out (all dates). */
export type CommissionPageArgs = { companyId: number; start: number; length: number };

export type CommissionDetailsPage<T> = {
  rows: T[];
  /** The response's `total`: the sum of the commission over all pages (not a row count). */
  totalCommission: number | null;
};

/** `{ data: [...], total }` from the server; a plain array is accepted too. */
export function commissionDetailsFromResponse<T>(response: unknown): CommissionDetailsPage<T> {
  if (Array.isArray(response)) return { rows: response as T[], totalCommission: null };
  const body = (response ?? {}) as { data?: unknown; total?: unknown };
  return {
    rows: Array.isArray(body.data) ? (body.data as T[]) : [],
    totalCommission: typeof body.total === 'number' ? body.total : null,
  };
}
