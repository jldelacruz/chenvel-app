/**
 * Payment history: what a payment was applied to.
 *   GET /payment/package/logs?PaymentId=&Start=&Length=
 *   GET /payment/emptybox/logs?PaymentId=&Start=&Length=
 *
 * The API doesn't document what these return, so entries are read loosely: the fields of
 * PaymentLogFormModel (what POST /payment/apply sends) plus whatever names the server adds for the
 * package / box. Check a real response and tighten this type once it is known.
 */

/** Which history: payments applied to packages, or to empty-box orders. */
export type PaymentLogKind = 'package' | 'emptybox';

export type PaymentLog = {
  id?: number;
  recordId?: number;
  amount?: number;
  commission?: number;
  discount?: number;
  action?: string;
  type?: string;
  createdBy?: string;
  dateCreated?: string;
  [field: string]: unknown;
};

/** The entries of a response: a plain list, or a list wrapped in `{ data: [...] }` (or similar). */
export const logsFromResponse = (response: unknown): PaymentLog[] => {
  const list = Array.isArray(response)
    ? response
    : response && typeof response === 'object'
      ? ['data', 'Data', 'items', 'Items', 'result', 'Result', 'records', 'Records']
          .map((key) => (response as Record<string, unknown>)[key])
          .find(Array.isArray)
      : undefined;
  return ((list ?? []) as unknown[]).filter((row): row is PaymentLog => !!row && typeof row === 'object');
};

/** The first of `fields` that has a non-empty value, as text. */
const firstText = (log: PaymentLog, fields: string[]): string => {
  for (const field of fields) {
    const value = log[field];
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') return String(value).trim();
  }
  return '';
};

/** Box sizes in short form: "Regular" -> "REG", "Half" -> "HLF" (any letter case, whole words). */
const shortSize = (equivalent: string) => equivalent.replace(/\bregular\b/gi, 'REG').replace(/\bhalf\b/gi, 'HLF');

/** Who the payment went to: the package's sender, or the empty-box order's name. */
export const logTitle = (log: PaymentLog, kind: PaymentLogKind): string =>
  firstText(
    log,
    kind === 'package'
      ? ['senderFullName2', 'senderFullName', 'senderName', 'fullName', 'name']
      : ['senderFullName', 'senderName', 'name', 'fullName', 'customerName'],
  ) || (log.recordId != null ? `Record #${log.recordId}` : 'Payment');

/**
 * The line under the name: the package's size (`equivalent`) and destination, or the empty-box
 * order's number (or the closest thing the server sends: its tracking number, reference number or
 * record id).
 */
export const logReference = (log: PaymentLog, kind: PaymentLogKind): string => {
  if (kind === 'package') {
    return [shortSize(firstText(log, ['equivalent'])), firstText(log, ['destination'])].filter(Boolean).join(' · ');
  }
  const order = firstText(log, ['orderNo', 'orderNumber', 'orderNO', 'emptyBoxNo']);
  if (order) return `Order # ${order}`;
  const tracking = firstText(log, ['trackingNo', 'trackNo', 'trackingNumber']);
  if (tracking) return `Tracking # ${tracking}`;
  const reference = firstText(log, ['referenceNo', 'refNo']);
  if (reference) return `Reference # ${reference}`;
  return log.recordId != null ? `Order # ${log.recordId}` : '';
};

/** The amount applied. */
export const logAmount = (log: PaymentLog): number =>
  Number(log.discountedAmount ?? log.amount ?? log.payable ?? 0) || 0;
