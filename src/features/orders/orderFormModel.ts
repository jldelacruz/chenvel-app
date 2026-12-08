import {
  MAX_DELIVERY_DAYS,
  MAX_DEPOSIT,
  ORDER_RATES,
  PAID_THRU_CONVINI,
  eCollectRate,
  type NewOrder,
  type NewOrderChild,
  type OrderRateArgs,
  type OrderRecord,
} from '@/api/emptyBoxes';

/** One destination of a COD order, as edited in the form. */
export type DestinationRow = {
  /** Identifies the row in the form (rows can be removed from the middle). Not sent. */
  key: number;
  /** The saved destination's id; 0 for a new one. */
  id: number;
  stateId: number;
  cityId: number;
  equivalent: string;
  quantity: string;
};

export type DestinationErrors = Partial<Record<'stateId' | 'cityId' | 'equivalent' | 'quantity', string>>;

let nextRowKey = 1;
export const newDestinationRow = (): DestinationRow => ({
  key: nextRowKey++,
  id: 0,
  stateId: 0,
  cityId: 0,
  equivalent: '',
  quantity: '',
});

/** What the order form edits. Numbers are text while typing and become numbers on save. */
export type OrderFormValues = {
  // Client
  phone: string;
  postalCode: string;
  name: string;
  prefecture: number;
  city: number;
  town: number;
  streetAddress: string;
  apartment: string;
  // Schedule
  postingDate: string;
  deliveryDate: string;
  timeFrom: string;
  timeTo: string;
  trackingNo: string;
  company: number;
  agent: number;
  paidThru: number;
  accountName: string;
  type: string;
  // Order
  regQty: string;
  halfQty: string;
  pl: string;
  sticker: string;
  deposit: string;
  isEcollect: boolean;
  /** Cash on delivery: the order then lists where its boxes are going (`orderChild`). */
  cod: boolean;
  orderChild: DestinationRow[];
  isGenkan: boolean;
  isReplacement: boolean;
  memo: string;
  addnlNote: string;
  status: string;
  operator: string;
};

export type OrderFormErrors = Partial<Record<keyof OrderFormValues, string>>;

/** Today as 'YYYY-MM-DD' in local time. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** A new, empty order (defaults as shown by the web app's "New Order" form). */
export const emptyOrderForm = (): OrderFormValues => ({
  phone: '',
  postalCode: '',
  name: '',
  prefecture: 0,
  city: 0,
  town: 0,
  streetAddress: '',
  apartment: '',
  postingDate: today(),
  deliveryDate: '',
  timeFrom: '08:00 am',
  timeTo: '09:00 pm',
  trackingNo: '',
  company: 0,
  agent: 0,
  paidThru: 0,
  accountName: '',
  type: 'TM',
  regQty: '0',
  halfQty: '0',
  pl: '0',
  sticker: '0',
  deposit: '0',
  isEcollect: true,
  cod: false,
  orderChild: [],
  isGenkan: false,
  isReplacement: false,
  memo: '',
  addnlNote: '#',
  status: 'LINED-UP',
  operator: '',
});

const count = (text: string) => Number(text) || 0;

/** Fields the form doesn't show. A new order sends the defaults; an edit sends back what was saved. */
export type OrderKeptFields = {
  otherStatus: string;
  basicCharge: number;
  provincialCharge: number;
  orderRegQty: number;
  orderHalfQty: number;
  consigneePhone?: string | null;
  pasabayRegQty?: number;
  pasabayHalfQty?: number;
};

export const newOrderKeptFields: OrderKeptFields = {
  otherStatus: '',
  basicCharge: 0,
  provincialCharge: 0,
  orderRegQty: 0,
  orderHalfQty: 0,
};

/** Form values (and the fields to send back unchanged) for editing an existing order. */
export function fromOrderRecord(r: OrderRecord): { values: OrderFormValues; kept: OrderKeptFields } {
  const e = emptyOrderForm();
  const text = (v: string | null | undefined, fallback = '') => v ?? fallback;
  const num = (v: number | null | undefined) => Number(v) || 0;
  // The server may send a full date-time ("2026-11-25T00:00:00"); the form uses the date part.
  const date = (v: string | null | undefined) => text(v).slice(0, 10);
  return {
    values: {
      phone: text(r.phone),
      postalCode: text(r.postalCode),
      name: text(r.name),
      prefecture: num(r.prefecture),
      city: num(r.city),
      town: num(r.town),
      streetAddress: text(r.streetAddress),
      apartment: text(r.apartment),
      postingDate: date(r.postingDate),
      deliveryDate: date(r.deliveryDate),
      timeFrom: text(r.timeFrom, e.timeFrom),
      timeTo: text(r.timeTo, e.timeTo),
      trackingNo: text(r.trackingNo),
      company: num(r.company),
      agent: num(r.agent),
      paidThru: num(r.paidThru),
      accountName: text(r.accountName),
      type: text(r.type),
      regQty: String(num(r.regQty)),
      halfQty: String(num(r.halfQty)),
      pl: String(num(r.pl)),
      sticker: String(num(r.sticker)),
      deposit: String(num(r.deposit)),
      isEcollect: !!r.isEcollect,
      cod: !!r.cod,
      orderChild: (r.orderChild ?? []).map((c) => ({
        ...newDestinationRow(),
        id: num(c.id),
        stateId: num(c.stateId),
        cityId: num(c.cityId),
        equivalent: text(c.equivalent),
        quantity: String(num(c.quantity)),
      })),
      isGenkan: !!r.isGenkan,
      isReplacement: !!r.isReplacement,
      memo: text(r.memo),
      addnlNote: text(r.addnlNote, e.addnlNote),
      status: text(r.status, e.status),
      operator: text(r.operator),
    },
    kept: {
      otherStatus: text(r.otherStatus),
      basicCharge: num(r.basicCharge),
      provincialCharge: num(r.provincialCharge),
      orderRegQty: num(r.orderRegQty),
      orderHalfQty: num(r.orderHalfQty),
      consigneePhone: r.consigneePhone,
      pasabayRegQty: num(r.pasabayRegQty),
      pasabayHalfQty: num(r.pasabayHalfQty),
    },
  };
}

/** Adds or removes a word (e.g. " GENKAN") at the end of the additional note. */
export const withNoteTag = (note: string, tag: string, on: boolean) => {
  const without = note.split(` ${tag}`).join('');
  return on ? `${without} ${tag}` : without;
};

export type OrderAmounts = {
  deliveryCharge: number;
  regAmount: number;
  halfAmount: number;
  plAmount: number;
  stickerAmount: number;
  eCollectRate: number;
  islandCharge: number;
  totalPayable: number;
};

/** Everything the client pays (same formula as the web app). */
export function orderAmounts(v: OrderFormValues, deliveryCharge: number, islandCharge: number): OrderAmounts {
  const regAmount = count(v.regQty) * ORDER_RATES.regular;
  const halfAmount = count(v.halfQty) * ORDER_RATES.half;
  const plAmount = count(v.pl) * ORDER_RATES.packingList;
  const stickerAmount = count(v.sticker) * ORDER_RATES.sticker;
  const eCollect = v.isEcollect ? eCollectRate(count(v.deposit)) : 0;
  return {
    deliveryCharge,
    regAmount,
    halfAmount,
    plAmount,
    stickerAmount,
    eCollectRate: eCollect,
    islandCharge,
    totalPayable: deliveryCharge + regAmount + halfAmount + plAmount + stickerAmount + eCollect + islandCharge,
  };
}

/** Letters, digits, spaces and - _ . only (the address is printed on the courier's label). */
const PLAIN_TEXT = /^[a-zA-Z 0-9\-_.]*$/;
const MAX_ADDRESS_LENGTH = 15;

/** Field checks (same rules as the web app's orderValidation). Empty result = valid. */
export function validateOrder(v: OrderFormValues): OrderFormErrors {
  const e: OrderFormErrors = {};
  const isWhole = (s: string) => /^\d*$/.test(s.trim());

  const phone = v.phone.trim();
  if (!phone) e.phone = 'Please input phone number.';
  else if (phone.length < 7 || phone.length > 11) e.phone = 'Please input a valid phone number.';
  if (!v.postalCode) e.postalCode = 'Please input postal code.';
  else if (v.postalCode.length !== 7) e.postalCode = 'Must be exactly 7 numbers.';
  if (!v.name.trim()) e.name = 'Please input client full name.';
  if (v.prefecture < 1) e.prefecture = 'Please select a prefecture.';
  if (v.city < 1) e.city = 'Please select a city.';
  if (v.town < 1) e.town = 'Please select a town.';

  if (!v.streetAddress.trim()) e.streetAddress = 'Please input street address.';
  else if (!PLAIN_TEXT.test(v.streetAddress)) e.streetAddress = 'Special characters are not allowed.';
  else if (v.streetAddress.length > MAX_ADDRESS_LENGTH) {
    e.streetAddress = `Please enter no more than ${MAX_ADDRESS_LENGTH} characters.`;
  }
  if (!PLAIN_TEXT.test(v.apartment)) e.apartment = 'Special characters are not allowed.';
  else if (v.apartment.length > MAX_ADDRESS_LENGTH) {
    e.apartment = `Please enter no more than ${MAX_ADDRESS_LENGTH} characters.`;
  }

  if (!v.postingDate) e.postingDate = 'Posting date is required.';
  if (!v.deliveryDate) e.deliveryDate = 'Delivery date is required.';
  // 'YYYY-MM-DD' text compares like dates.
  else if (v.postingDate && v.deliveryDate <= v.postingDate) {
    e.deliveryDate = 'Delivery date must be after the posting date.';
  }
  if (!v.timeFrom) e.timeFrom = 'Time (from) is required.';
  if (!v.timeTo) e.timeTo = 'Time (to) is required.';
  if (v.company < 1) e.company = 'Please select a company.';
  if (v.agent < 1) e.agent = 'Please select an agent.';
  if (v.paidThru < 1) e.paidThru = 'Please select mode of payment.';
  if (!v.status) e.status = 'Please select a status.';

  if (!isWhole(v.regQty)) e.regQty = 'Invalid number.';
  if (!isWhole(v.halfQty)) e.halfQty = 'Invalid number.';
  if (!isWhole(v.pl)) e.pl = 'Invalid number.';
  if (!isWhole(v.sticker)) e.sticker = 'Invalid number.';
  if (!isWhole(v.deposit)) e.deposit = 'Please input a valid deposit amount.';
  else if (v.isEcollect && count(v.deposit) < 1) e.deposit = 'Deposit is required when E-Collect is on.';
  else if (v.cod && count(v.deposit) < 1) e.deposit = 'If COD, deposit must not be 0.';

  if (v.cod && v.orderChild.length === 0) e.orderChild = 'Add at least one destination.';
  return e;
}

/** Checks of the COD destinations, by row key. Empty result = valid. */
export function validateDestinations(v: OrderFormValues): Record<number, DestinationErrors> {
  const all: Record<number, DestinationErrors> = {};
  if (!v.cod) return all;
  for (const row of v.orderChild) {
    const e: DestinationErrors = {};
    if (row.stateId < 1) e.stateId = 'Please select a state.';
    if (row.cityId < 1) e.cityId = 'Please select a city.';
    if (!row.equivalent) e.equivalent = 'Please select an equivalent.';
    if (!row.quantity.trim()) e.quantity = 'Please enter a quantity.';
    else if (!/^\d+$/.test(row.quantity.trim())) e.quantity = 'Quantity must be a whole number.';
    else if (count(row.quantity) < 1) e.quantity = 'Quantity must be at least 1.';
    if (Object.keys(e).length) all[row.key] = e;
  }
  return all;
}

/** What to ask the server to price a destination, or null while the row isn't complete. */
export const destinationRateArgs = (v: OrderFormValues, row: DestinationRow): OrderRateArgs | null =>
  count(row.quantity) > 0 && row.equivalent && row.cityId
    ? {
        prefecture: v.prefecture,
        agent: v.agent,
        cityId: row.cityId,
        equivalent: row.equivalent,
        postalCode: v.postalCode,
      }
    : null;

/** A destination as saved: with its amounts (rate x quantity). */
export const toNewOrderChild = (row: DestinationRow, rate: { sagawa: number; privateP: number }): NewOrderChild => ({
  id: row.id,
  stateId: row.stateId,
  cityId: row.cityId,
  equivalent: row.equivalent,
  quantity: count(row.quantity),
  amount: (Number(rate.sagawa) || 0) * count(row.quantity),
  privateAmount: (Number(rate.privateP) || 0) * count(row.quantity),
});

type RuleContext = {
  totalPayable: number;
  /** The chosen agent's clients may deposit less than the total payable. */
  lowDepositAllowed: boolean;
  /** This user may save an order without boxes. */
  mayOrderNoBoxes: boolean;
};

/** Checks across fields (same rules as the web app), done after validateOrder passes. Returns the problem, or null. */
export function checkOrderRules(v: OrderFormValues, ctx: RuleContext): string | null {
  const reg = count(v.regQty);
  const half = count(v.halfQty);
  const deposit = count(v.deposit);

  const days = (Date.parse(v.deliveryDate) - Date.parse(v.postingDate)) / 86_400_000;
  if (Math.abs(days) > MAX_DELIVERY_DAYS) {
    return `Delivery Date cannot be more than ${MAX_DELIVERY_DAYS} days from the Posting Date.`;
  }
  if (deposit > 0 && !v.isEcollect) return 'E-Collect is required if the order has a deposit.';
  if (reg === 0 && half === 0 && !ctx.mayOrderNoBoxes) return 'At least 1 Jumbo or Half box is required.';
  if (reg > 0 && half > 0 && reg + half > 6) return 'Maximum 6 boxes per order.';
  if (reg === 0 && half > 8) return 'Maximum 8 half boxes per order.';
  if (reg > 5 && half === 0) return 'Maximum 5 Jumbo boxes per order.';
  if (deposit > MAX_DEPOSIT) return `Deposit cannot exceed ${MAX_DEPOSIT.toLocaleString('en-US')}.`;
  if (deposit > 0 && deposit < ctx.totalPayable && !ctx.lowDepositAllowed) {
    return 'Deposit must be greater than the Total Payable.';
  }
  return null;
}

/** The body for POST /emptybox and PUT /emptybox/{id}. */
export const toNewOrder = (
  v: OrderFormValues,
  amounts: OrderAmounts,
  orderChild: NewOrderChild[],
  kept: OrderKeptFields = newOrderKeptFields,
): NewOrder => ({
  ...kept,
  ...v,
  phone: v.phone.trim(),
  name: v.name.trim(),
  regQty: count(v.regQty),
  halfQty: count(v.halfQty),
  pl: count(v.pl),
  sticker: count(v.sticker),
  dempio: 0,
  deposit: count(v.deposit),
  ...amounts,
  commission: count(v.deposit) - amounts.totalPayable,
  withConvini: v.paidThru === PAID_THRU_CONVINI,
  orderChild,
});
