import type { UserCredential } from './auth';

/** Search filter for GET /payment/filter (sent as URL query parameters, with start/length paging). */
export type PaymentFilter = {
  paymentDate: string;
  paidThru: number;
  searchBy: string;
  searchValue: string;
  status: string;
  isConfirmed: boolean;
  isHold: boolean;
  method: string;
  agentId: number;
  companyId: number;
};

/**
 * One payment, as returned by GET /payment/filter. Field types were read from a real response;
 * any of them may turn out to be null for some records.
 */
export type Payment = {
  id: number;
  referenceNo: number;
  serialNo: string;
  paymentDate: string;
  payor: string;
  amount: number;
  /** Available amount (not yet applied), as GET /payment/filter calls it. */
  excess: number;
  memo: string;
  method: string;
  type: string;
  status: string;
  paidThru: number;
  paidThru2: string;
  paymentDays: number;
  agent: number;
  agentName: string;
  company: number;
  companyName: string;
  isDeleted: boolean;
  createdBy: string;
  dateCreated: string;
};

/**
 * The default filter (everything), scoped to the signed-in user's agent and company.
 * With `payorSearch`, only payments whose payor matches it (server-side search).
 */
export const defaultPaymentFilter = (user: UserCredential, payorSearch = ''): PaymentFilter => ({
  paymentDate: '',
  paidThru: 0,
  // The server only recognises "Payor" with this exact capitalisation.
  searchBy: payorSearch ? 'Payor' : '',
  searchValue: payorSearch,
  status: 'ALL',
  isConfirmed: true,
  isHold: false,
  method: '',
  agentId: user.agentId,
  companyId: user.companyId,
});

/** One entry of the body of POST /payment/apply (PaymentLogFormModel): part of a payment applied to a package. */
export type PaymentApplication = {
  paymentModuleId: number;
  paymentId: number;
  recordId: number;
  moduleId: number;
  type: 'PACKAGE';
  amount: number;
  discount: number;
  discountedAmount: number;
  commission: number;
  action: 'apply';
  createdBy: string;
  dateCreated: string; // ISO date-time
  excludeCommission: boolean;
};

/** Fixed module ids the server expects when applying a payment to packages. */
const PAYMENT_MODULE_ID = 6151;
const PACKAGE_MODULE_ID = 6229;

/** One entry: `amount` of payment `paymentId` applied to package `recordId`. */
const packageApplication = (
  paymentId: number,
  recordId: number,
  amount: number,
  commission: number,
  userName: string,
  now: Date,
): PaymentApplication => ({
  paymentModuleId: PAYMENT_MODULE_ID,
  paymentId,
  recordId,
  moduleId: PACKAGE_MODULE_ID,
  type: 'PACKAGE',
  amount,
  discount: 0,
  discountedAmount: amount,
  commission,
  action: 'apply',
  createdBy: userName,
  dateCreated: now.toISOString(),
  excludeCommission: false,
});

/**
 * The POST /payment/apply body for applying one payment to several packages (one entry per
 * package). `commission` goes on every entry.
 */
export const packageApplications = (
  paymentId: number,
  packages: { recordId: number; amount: number }[],
  userName: string,
  commission = 0,
  now = new Date(),
): PaymentApplication[] =>
  packages.map((pkg) => packageApplication(paymentId, pkg.recordId, pkg.amount, commission, userName, now));

/**
 * The POST /payment/apply body for paying ONE package with several payments: the payment with
 * the smallest available amount is used first, then the next smallest, and so on until the
 * payable is covered (one entry per payment used). No commission.
 * Returns null if the payments' available amounts together don't cover the payable.
 */
export const splitAcrossPayments = (
  payments: { id: number; available: number }[],
  pkg: { recordId: number; amount: number },
  userName: string,
  now = new Date(),
): PaymentApplication[] | null => {
  const entries: PaymentApplication[] = [];
  let remaining = pkg.amount;
  for (const payment of [...payments].sort((a, b) => a.available - b.available)) {
    if (remaining <= 0) break;
    const part = Math.min(payment.available, remaining);
    if (part <= 0) continue; // Nothing left on this payment.
    entries.push(packageApplication(payment.id, pkg.recordId, part, 0, userName, now));
    remaining = Math.round((remaining - part) * 100) / 100; // Avoid floating-point leftovers.
  }
  return remaining > 0 ? null : entries;
};

/** A picked receipt image, ready to upload. `uri` is a file on the device (a blob/data address on web). */
export type ReceiptImage = { uri: string; name: string; type: string };

/**
 * The answer of POST /payment/verify-receipt when a payment matches the receipt (PaymentViewDto;
 * only the fields the app uses). No match comes back as an error (404) with a `message`.
 */
export type ReceiptVerification = {
  found: true;
  /** Whether the name read off the receipt matches the payment's payor. */
  payorMatched: boolean;
  payment: {
    id: number;
    payor: string;
    amount: number | null;
    /** What is still left to apply: the amount minus what was already applied. */
    availableAmount: number | null;
    referenceNo: number | null;
    serialNo: string | null;
    paymentDate: string | null;
    status: string | null;
  };
};

/**
 * A payment found by GET /payment/customerName?name=. The response isn't documented, so this reads
 * the likely fields: the payment id (`paymentId`, else `id`) and its available amount, which this
 * endpoint calls `balance`. Returns null when there is no usable id.
 */
export const customerPaymentFrom = (row: unknown): { id: number; available?: number; payor?: string } | null => {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const id = Number(r.paymentId ?? r.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const available = r.balance;
  return {
    id,
    available: available == null || available === '' ? undefined : Number(available) || 0,
    payor: typeof r.payor === 'string' ? r.payor : undefined,
  };
};
