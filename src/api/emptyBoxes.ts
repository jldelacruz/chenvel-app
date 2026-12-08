/** Filter for GET /emptybox/getAll (EmptyBoxFilterDto). The server adds the user's role and agent from the token. */
// TODO: add the filter fields (search, dates, ...) once EmptyBoxFilterDto's fields are known.
export type EmptyBoxFilter = Record<string, string | number>;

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
