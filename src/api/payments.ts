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
  packages.map((pkg) => ({
    paymentModuleId: PAYMENT_MODULE_ID,
    paymentId,
    recordId: pkg.recordId,
    moduleId: PACKAGE_MODULE_ID,
    type: 'PACKAGE',
    amount: pkg.amount,
    discount: 0,
    discountedAmount: pkg.amount,
    commission,
    action: 'apply',
    createdBy: userName,
    dateCreated: now.toISOString(),
    excludeCommission: false,
  }));
