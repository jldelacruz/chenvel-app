import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';

import { Platform } from 'react-native';

import {
  commissionDetailsFromResponse,
  type CommissionDetailsPage,
  type CommissionPageArgs,
  type EmptyBoxCommission,
  type PackageCommission,
} from '@/api/commission';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '@/api/config';
import {
  packagesFromResponse,
  type Package,
  type PackageFilter,
  type PackageListFilter,
  type PackageListItem,
  type PackagesResponse,
} from '@/api/packages';
import { logsFromResponse, type PaymentLog, type PaymentLogKind } from '@/api/paymentLogs';
import type { Payment, PaymentApplication, PaymentFilter, ReceiptImage, ReceiptVerification } from '@/api/payments';
import type {
  EmptyBoxesResponse,
  EmptyBoxFilter,
  EmptyBoxOrder,
  LastOrder,
  NewOrder,
  OrderRate,
  OrderRateArgs,
  OrderRecord,
  SaveOrderResponse,
} from '@/api/emptyBoxes';
import type { AgentItem, CreditLimit, NamedItem, StateItem, Town } from '@/api/lookups';
import type {
  LastPickup,
  NewPickup,
  Pickup,
  PickupFilter,
  PickupRecord,
  PickupsResponse,
  SavePickupResponse,
} from '@/api/pickups';

import { logout } from './authSlice';
import type { RootState } from './index';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  // Every request goes out as the signed-in user.
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.session?.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    headers.set('Accept', 'application/json');
    return headers;
  },
  // Errors come back as plain text; successes as JSON.
  responseHandler: 'content-type',
});

/** Like fetchBaseQuery, but a 401 (sign-in no longer accepted) sends the user back to login. */
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (result.error?.status === 401) api.dispatch(logout());
  return result;
};

/**
 * Newest first (highest id on top). The API has no sort option, so this sorts the rows of each
 * page only; which rows land on which page is still up to the server.
 */
const byIdDesc = <T extends { id: number }>(rows: T[]): T[] => [...rows].sort((a, b) => b.id - a.id);
const pageByIdDesc = <T extends { id: number }>(page: { data: T[]; total: number }) => ({
  ...page,
  data: byIdDesc(page.data ?? []),
});

export type PaymentsArgs = { filter: PaymentFilter; start: number; length: number };
/** One page of payments. The API sends no total count, so `hasMore` says whether a next page exists. */
export type PaymentsPage = { rows: Payment[]; hasMore: boolean };

/** GET /payment/{id}: a Payment, but with the available amount named `availableAmount`. */
type PaymentDetails = Payment & { availableAmount?: number };
type PaymentDetailsResponse = PaymentDetails | { data: PaymentDetails };

export type PaymentLogsArgs = { kind: PaymentLogKind; paymentId: number; length: number };
/** The first `length` history entries of a payment, and whether there are more. */
export type PaymentLogsPage = { rows: PaymentLog[]; hasMore: boolean };

/** Where a commission comes from: packages or empty-box orders. */
export type CommissionKind = 'package' | 'emptybox';

export type TotalExcessArgs = {
  companyId: number;
  agentId: number;
  isConfirmed: boolean;
  isHold: boolean;
  status: string;
};

/**
 * The total from /payment/totalExcess: a bare number (or numeric string), or an object holding it
 * (e.g. `{ totalExcess: 123 }`). Null when no number is found.
 */
const totalFromResponse = (
  response: unknown,
  keys = ['totalExcess', 'TotalExcess', 'excess', 'total', 'balance', 'amount', 'data', 'Data'],
): number | null => {
  const asNumber = (value: unknown) =>
    (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value))
      ? Number(value)
      : null;
  const direct = asNumber(response);
  if (direct != null) return direct;
  if (!response || typeof response !== 'object') return null;
  const record = response as Record<string, unknown>;
  for (const key of keys) {
    const value = asNumber(record[key]);
    if (value != null) return value;
  }
  return null;
};

export type PickupsArgs = { filter: PickupFilter; start: number; length: number };
export type PackagesArgs = { filter: PackageListFilter; start: number; length: number };
export type EmptyBoxesArgs = { filter: EmptyBoxFilter; start: number; length: number };

/**
 * All server data goes through here. Results are cached per set of arguments (filter + page), so
 * going back to a page shown recently is instant; cached data is kept 5 minutes after the last
 * screen using it closes, and is reloaded when a screen opens with data older than 30 seconds.
 * The cache is emptied on logout (see store/index.ts).
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Pickups', 'Pickup', 'Payments', 'Orders', 'Order'],
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 30,
  endpoints: (build) => ({
    getPayments: build.query<PaymentsPage, PaymentsArgs>({
      // Ask for one extra row: if it comes back, there is a next page.
      query: ({ filter, start, length }) => ({
        url: '/payment/filter',
        params: { ...filter, start, length: length + 1 },
      }),
      transformResponse: (rows: Payment[], _meta, { length }) => ({
        rows: byIdDesc(rows.slice(0, length)),
        hasMore: rows.length > length,
      }),
      providesTags: ['Payments'],
    }),
    // GET /payment/{id}: one payment, for the details screen. Reloads when payments change.
    getPayment: build.query<Payment, number>({
      query: (id) => `/payment/${id}`,
      transformResponse: (response: PaymentDetailsResponse) => {
        // Not seen yet whether the payment comes bare or wrapped in { data }; accept both.
        const payment = response && 'data' in response && response.data ? response.data : (response as PaymentDetails);
        // This endpoint returns PaymentFormModel, which calls the available amount
        // `availableAmount`; the list (and the rest of the app) calls it `excess`.
        return { ...payment, excess: Number(payment.availableAmount ?? payment.excess) || 0 };
      },
      providesTags: ['Payments'],
    }),
    // GET /payment/package/logs or /payment/emptybox/logs?PaymentId=&Start=0&Length=: what the
    // payment was applied to. Applying a payment reloads it.
    getPaymentLogs: build.query<PaymentLogsPage, PaymentLogsArgs>({
      // Ask for one extra entry: if it comes back, there are more.
      query: ({ kind, paymentId, length }) => ({
        url: `/payment/${kind}/logs`,
        params: { PaymentId: paymentId, Start: 0, Length: length + 1 },
      }),
      transformResponse: (response: unknown, _meta, { length }) => {
        const rows = logsFromResponse(response);
        return {
          // Newest first, when the entries have ids.
          rows: [...rows.slice(0, length)].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0)),
          hasMore: rows.length > length,
        };
      },
      providesTags: ['Payments'],
    }),
    // GET /payment/customerName?name=: payments of a customer (used by Apply Payment when no
    // payment was selected). Response not documented: a plain list or one wrapped in { data }.
    searchPaymentsByCustomer: build.query<unknown[], string>({
      query: (name) => ({ url: '/payment/customerName', params: { name } }),
      transformResponse: (response: unknown) => logsFromResponse(response),
    }),
    // GET /package/status/count?countStatus=outgoing[&month=12] -> a plain number (e.g. 3937):
    // how many packages have that status, optionally in one month (1-12) (Home's stat cards).
    // Reloaded after a payment is applied.
    getPackageStatusCount: build.query<number | null, { countStatus: string; month?: number }>({
      query: (params) => ({ url: '/package/status/count', params }),
      transformResponse: (response: unknown) => totalFromResponse(response, ['count', 'Count', 'total', 'data', 'Data']),
      providesTags: ['Payments'],
    }),
    // GET /package/unpaid/total?companyId&agentId&status -> a plain amount (e.g. 65970.00): the
    // unpaid total of the packages with that status. `status` is required (empty is refused with
    // 400, and ALL gives 0), so Home adds up one call per status. Reloaded after a payment is applied.
    getUnpaidTotal: build.query<number | null, { companyId: number; agentId: number; status: string }>({
      query: (params) => ({ url: '/package/unpaid/total', params }),
      transformResponse: (response: unknown) => totalFromResponse(response, ['total', 'amount', 'data']),
      providesTags: ['Payments'],
    }),
    // GET /commission/{package|emptybox}/company/{companyId} -> { companyId, companyName,
    // totalCommission, ... }: the company's commission from packages or from empty-box orders.
    // Reloaded after a payment is applied or an order is saved.
    getCommissionTotal: build.query<number | null, { kind: CommissionKind; companyId: number }>({
      query: ({ kind, companyId }) => `/commission/${kind}/company/${companyId}`,
      transformResponse: (response: unknown) =>
        totalFromResponse(response, ['totalCommission', 'commission', 'total', 'amount', 'count', 'data']),
      providesTags: ['Payments', 'Orders'],
    }),
    // GET /commission/{package|emptybox}/details?CompanyId&Start&Length (DateReport left out: all
    // dates): what the company earned commission on, one page. Its `total` is the commission sum,
    // not a row count: the row count comes from getCommissionDetailsCount.
    getPackageCommissions: build.query<CommissionDetailsPage<PackageCommission>, CommissionPageArgs>({
      query: ({ companyId, start, length }) => ({
        url: '/commission/package/details',
        params: { CompanyId: companyId, Start: start, Length: length },
      }),
      transformResponse: commissionDetailsFromResponse<PackageCommission>,
      providesTags: ['Payments', 'Orders'],
    }),
    getEmptyBoxCommissions: build.query<CommissionDetailsPage<EmptyBoxCommission>, CommissionPageArgs>({
      query: ({ companyId, start, length }) => ({
        url: '/commission/emptybox/details',
        params: { CompanyId: companyId, Start: start, Length: length },
      }),
      transformResponse: commissionDetailsFromResponse<EmptyBoxCommission>,
      providesTags: ['Payments', 'Orders'],
    }),
    // GET /commission/{package|emptybox}/details/count?CompanyId: how many rows the list has (a number).
    getCommissionDetailsCount: build.query<number | null, { kind: CommissionKind; companyId: number }>({
      query: ({ kind, companyId }) => ({ url: `/commission/${kind}/details/count`, params: { CompanyId: companyId } }),
      transformResponse: (response: unknown) => totalFromResponse(response, ['count', 'total', 'data']),
      providesTags: ['Payments', 'Orders'],
    }),
    // GET /payment/totalExcess?companyId&agentId&isConfirmed&isHold&status: the total amount still
    // available on the user's payments. Reloaded after a payment is applied ('Payments' tag).
    getTotalExcess: build.query<number | null, TotalExcessArgs>({
      query: (params) => ({ url: '/payment/totalExcess', params }),
      transformResponse: (response: unknown) => totalFromResponse(response),
      providesTags: ['Payments'],
    }),
    // POST /payment/apply with one entry per package. Success reloads the payments table, since
    // the payments' available amounts change.
    applyPayment: build.mutation<unknown, PaymentApplication[]>({
      query: (body) => ({ url: '/payment/apply', method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : ['Payments']),
    }),
    // POST /payment/verify-receipt (multipart, field "image"): the server reads the receipt's amount
    // and payor and looks for the user's available payment that matches. 404 = none found.
    // The form is built here so the argument kept in the store stays plain data.
    verifyReceipt: build.mutation<ReceiptVerification, ReceiptImage>({
      queryFn: async (image, _api, _extraOptions, baseQuery) => {
        const body = new FormData();
        if (Platform.OS === 'web') {
          const blob = await (await fetch(image.uri)).blob();
          body.append('image', blob, image.name);
        } else {
          // React Native's way of attaching a file on the device.
          body.append('image', { uri: image.uri, name: image.name, type: image.type } as unknown as Blob);
        }
        // Reading a receipt takes longer than an ordinary request.
        const result = await baseQuery({ url: '/payment/verify-receipt', method: 'POST', body, timeout: 60_000 });
        return result.error ? { error: result.error } : { data: result.data as ReceiptVerification };
      },
    }),
    // GET /pickup/filter?...filter&start=0&length=10 -> { data: Pickup[], total: number }
    getPickups: build.query<PickupsResponse, PickupsArgs>({
      query: ({ filter, start, length }) => ({
        url: '/pickup/filter',
        params: { ...filter, start, length },
      }),
      transformResponse: pageByIdDesc<Pickup>,
      providesTags: ['Pickups'],
    }),
    // Saving a pickup reloads the pickups table.
    addPickup: build.mutation<SavePickupResponse, NewPickup>({
      query: (pickup) => ({ url: '/pickup', method: 'POST', body: pickup }),
      invalidatesTags: (_result, error) => (error ? [] : ['Pickups']),
    }),
    // TODO: check these two URLs against the web app's getPickUp / updatePickUp (assumed here).
    getPickup: build.query<PickupRecord, number>({
      query: (id) => `/pickup/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Pickup', id }],
    }),
    updatePickup: build.mutation<SavePickupResponse, { id: number; pickup: NewPickup }>({
      query: ({ id, pickup }) => ({ url: `/pickup/${id}`, method: 'PUT', body: pickup }),
      invalidatesTags: (_result, error, { id }) => (error ? [] : ['Pickups', { type: 'Pickup', id }]),
    }),
    getLastPickupByPhone: build.query<LastPickup | null, string>({
      query: (phoneNumber) => ({ url: '/pickup/lastPickup', params: { companyId: 0, phoneNumber } }),
    }),

    // Lists for forms. These rarely change, so they are kept for an hour.
    getCompanies: build.query<NamedItem[], void>({
      query: () => '/company',
      keepUnusedDataFor: 3600,
    }),
    getAgents: build.query<AgentItem[], number>({
      query: (companyId) => `/agents/${companyId}`,
      keepUnusedDataFor: 3600,
    }),
    getStates: build.query<StateItem[], number>({
      query: (countryId) => `/states/${countryId}`,
      keepUnusedDataFor: 3600,
    }),
    // Provinces of the Philippines (their own table, not /states/{countryId}).
    getStatesPh: build.query<NamedItem[], void>({
      query: () => '/statesph',
      keepUnusedDataFor: 3600,
    }),
    // Cities of a province of the Philippines, for the destinations of a COD order.
    getCitiesPh: build.query<NamedItem[], number>({
      query: (stateId) => `/citiesph/${stateId}`,
      keepUnusedDataFor: 3600,
    }),
    getCities: build.query<NamedItem[], number>({
      query: (stateId) => `/cities/${stateId}`,
      keepUnusedDataFor: 3600,
    }),
    getTowns: build.query<Town[], number>({
      query: (cityId) => `/towns/${cityId}`,
      keepUnusedDataFor: 3600,
    }),
    getTownById: build.query<Town, number>({
      query: (id) => `/towns/byId/${id}`,
    }),
    getTownByPostal: build.query<Town | null, string>({
      query: (postalCode) => `/towns/postal/${encodeURIComponent(postalCode)}`,
    }),
    getCreditLimit: build.query<CreditLimit, number>({
      query: (agentId) => `/accounting/creditlimit/${agentId}`,
    }),
    // GET /package/getAll?...filter&start=0&length=10 -> { data: PackageListItem[], total: number }
    getAllPackages: build.query<PackagesResponse, PackagesArgs>({
      query: ({ filter, start, length }) => ({
        url: '/package/getAll',
        params: { ...filter, start, length },
      }),
      transformResponse: pageByIdDesc<PackageListItem>,
    }),
    // GET /emptybox/getAll?...filter&start=0&length=10 -> { data: EmptyBoxOrder[], total: number }
    getEmptyBoxes: build.query<EmptyBoxesResponse, EmptyBoxesArgs>({
      query: ({ filter, start, length }) => ({
        url: '/emptybox/getAll',
        params: { ...filter, start, length },
      }),
      transformResponse: pageByIdDesc<EmptyBoxOrder>,
      providesTags: ['Orders'],
    }),
    // Order form (ported from commit f97e953). Saving an order reloads the orders list.
    addOrder: build.mutation<SaveOrderResponse, NewOrder>({
      query: (order) => ({ url: '/emptybox', method: 'POST', body: order }),
      invalidatesTags: (_result, error) => (error ? [] : ['Orders']),
    }),
    // TODO: check these two URLs against the web app's getOrder / updateOrder (assumed here).
    getOrder: build.query<OrderRecord, number>({
      query: (id) => `/emptybox/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    updateOrder: build.mutation<SaveOrderResponse, { id: number; order: NewOrder }>({
      query: ({ id, order }) => ({ url: `/emptybox/${id}`, method: 'PUT', body: order }),
      invalidatesTags: (_result, error, { id }) => (error ? [] : ['Orders', { type: 'Order', id }]),
    }),
    // Price of one box to a destination (COD orders).
    getOrderRate: build.query<OrderRate, OrderRateArgs>({
      query: ({ prefecture, agent, equivalent, cityId, postalCode }) => ({
        url: '/emptybox/rate',
        params: { prefecture, agent, equivalent, cityId, postalCode },
      }),
    }),
    getLastOrderByPhone: build.query<LastOrder | null, string>({
      query: (phoneNumber) => ({ url: '/emptybox/lastOrder', params: { companyId: 0, phoneNumber } }),
    }),
    // Whether this client gets plain boxes; a 404 means "no".
    checkPlainBox: build.query<{ message?: string }, { name: string; townId: number; phone: string }>({
      query: (client) => ({ url: '/dynamic/validation', params: { ...client, module: 'Order', type: 'Plain Box' } }),
    }),
    // Response shape not known yet, so it stays `unknown` until it has been logged and typed.
    // e.g. /package/filter?PaymentStatus=UNPAID&SearchBy=Box%20Number&SearchValue=114EB194&Start=0&Length=10
    searchPackages: build.query<unknown, PackageFilter>({
      query: ({ PaymentStatus, SearchBy, SearchValue, Start, Length }) => ({
        url: '/package/filter',
        params: { PaymentStatus, SearchBy, SearchValue, Start, Length },
      }),
    }),
    // Package Details: the package's full record (sender / receiver details), found by its box
    // number with /package/filter (paid or not). The one with the same id, else the first result.
    getPackageDetails: build.query<Package | null, { id: number; boxno: string }>({
      query: ({ boxno }) => ({
        url: '/package/filter',
        params: { PaymentStatus: '', SearchBy: 'Box Number', SearchValue: boxno, Start: 0, Length: 10 },
      }),
      transformResponse: (response: unknown, _meta, { id }) => {
        const found = packagesFromResponse(response);
        return found.find((pkg) => Number(pkg.id) === id) ?? found[0] ?? null;
      },
    }),
  }),
});

export const {
  useGetPaymentsQuery,
  useGetPaymentQuery,
  useLazyGetPaymentQuery,
  useLazySearchPaymentsByCustomerQuery,
  useGetTotalExcessQuery,
  useGetCommissionTotalQuery,
  useGetCommissionDetailsCountQuery,
  useGetEmptyBoxCommissionsQuery,
  useGetPackageCommissionsQuery,
  useGetPackageStatusCountQuery,
  useGetUnpaidTotalQuery,
  useGetPaymentLogsQuery,
  useApplyPaymentMutation,
  useGetPickupsQuery,
  useAddPickupMutation,
  useGetPickupQuery,
  useUpdatePickupMutation,
  useLazyGetLastPickupByPhoneQuery,
  useGetCompaniesQuery,
  useGetAgentsQuery,
  useGetStatesQuery,
  useGetCitiesQuery,
  useGetTownsQuery,
  useLazyGetTownByIdQuery,
  useLazyGetTownByPostalQuery,
  useGetCreditLimitQuery,
  useGetAllPackagesQuery,
  useGetEmptyBoxesQuery,
  useAddOrderMutation,
  useGetOrderQuery,
  useUpdateOrderMutation,
  useGetOrderRateQuery,
  useLazyGetOrderRateQuery,
  useLazyGetLastOrderByPhoneQuery,
  useLazyCheckPlainBoxQuery,
  useGetStatesPhQuery,
  useGetCitiesPhQuery,
  useLazySearchPackagesQuery,
  useGetPackageDetailsQuery,
  useVerifyReceiptMutation,
} = api;

/** A short, user-facing message for a failed request. */
export function errorMessage(error: unknown): string {
  const e = error as FetchBaseQueryError | undefined;
  if (e?.status === 'TIMEOUT_ERROR') return 'The server took too long to respond. Please try again.';
  if (e?.status === 'FETCH_ERROR') return 'Can’t reach the server. Check your internet connection and try again.';
  if (e && typeof e.status === 'number' && typeof e.data === 'string' && e.data.trim() && e.data.length < 200) {
    return e.data.trim();
  }
  // Some endpoints answer errors as JSON: { message: "..." }.
  const message = e && typeof e.status === 'number' ? (e.data as { message?: unknown } | null)?.message : undefined;
  if (typeof message === 'string' && message.trim()) return message.trim();
  return `Something went wrong${e && typeof e.status === 'number' ? ` (${e.status})` : ''}. Please try again.`;
}

/**
 * The payment as shown in the Payments table, if a loaded table page has it (newest page wins).
 * Payment Details uses its available amount so both screens always show the same figure (the one
 * Apply Payment uses), and shows it straight away while the details load.
 */
export const selectListedPayment = (state: RootState, id: number): Payment | undefined => {
  let found: Payment | undefined;
  let newest = -1;
  for (const query of Object.values(state.api.queries)) {
    if (query?.endpointName !== 'getPayments' || query.status !== 'fulfilled') continue;
    const row = (query.data as PaymentsPage | undefined)?.rows.find((p) => p.id === id);
    const time = query.fulfilledTimeStamp ?? 0;
    if (row && time > newest) {
      found = row;
      newest = time;
    }
  }
  return found;
};

/** The row with `id` from the newest loaded page of a `{ data: [...] }` list query (`endpoint`). */
const selectListedRow = <T extends { id: number }>(state: RootState, endpoint: string, id: number): T | undefined => {
  let found: T | undefined;
  let newest = -1;
  for (const query of Object.values(state.api.queries)) {
    if (query?.endpointName !== endpoint || query.status !== 'fulfilled') continue;
    const row = (query.data as { data?: T[] } | undefined)?.data?.find((r) => r.id === id);
    const time = query.fulfilledTimeStamp ?? 0;
    if (row && time > newest) {
      found = row;
      newest = time;
    }
  }
  return found;
};

/**
 * The pickup as shown in the Pickups list, if a loaded list page has it (newest page wins). It has
 * the names (company, agent, place) that GET /pickup/{id} only sends as ids.
 */
export const selectListedPickup = (state: RootState, id: number) => selectListedRow<Pickup>(state, 'getPickups', id);

/**
 * The order as shown in the Orders list, if a loaded list page has it (newest page wins). There is
 * no endpoint for one order, so Order Details shows this row.
 */
export const selectListedOrder = (state: RootState, id: number) =>
  selectListedRow<EmptyBoxOrder>(state, 'getEmptyBoxes', id);

/**
 * The package as shown in the Packages list, if a loaded list page has it (newest page wins).
 * There is no endpoint for one package, so Package Details shows this row.
 */
export const selectListedPackage = (state: RootState, id: number) =>
  selectListedRow<PackageListItem>(state, 'getAllPackages', id);
