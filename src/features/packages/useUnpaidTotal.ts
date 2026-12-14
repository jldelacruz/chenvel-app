import { skipToken } from '@reduxjs/toolkit/query';

import { useAppSelector } from '@/store';
import { useGetUnpaidTotalQuery } from '@/store/api';

/** The statuses whose unpaid totals make up the user's unpaid total (one call each, added up). */
export const UNPAID_STATUSES = ['WITH DR', 'REMAINING', 'OUTGOING', 'DELIVERED'];

/** One status's unpaid amount (null until loaded or when it failed). */
export type UnpaidPart = { status: string; amount: number | null; loading: boolean; failed: boolean };

/**
 * The signed-in user's unpaid total in yen (GET /package/unpaid/total with their companyId and
 * agentId). The endpoint needs a status (an empty one is refused, and ALL gives 0), so it is asked
 * once per status in UNPAID_STATUSES and the amounts are added up. `parts` has each status's
 * amount; `total` is null while loading or when any part failed.
 */
export function useUnpaidTotal() {
  const user = useAppSelector((state) => state.auth.session?.user);
  // One call per status; always the same number of calls, as hooks require.
  const queries = [
    useUnpaidPart(user, UNPAID_STATUSES[0]),
    useUnpaidPart(user, UNPAID_STATUSES[1]),
    useUnpaidPart(user, UNPAID_STATUSES[2]),
    useUnpaidPart(user, UNPAID_STATUSES[3]),
  ];
  const parts: UnpaidPart[] = queries.map((query, i) => ({
    status: UNPAID_STATUSES[i],
    amount: query.data ?? null,
    loading: query.isLoading,
    failed: query.isError || (!query.isLoading && query.data == null),
  }));
  const loading = parts.some((part) => part.loading);
  const failed = parts.some((part) => part.failed);
  const total = loading || failed ? null : parts.reduce((sum, part) => sum + (part.amount ?? 0), 0);
  const refetch = () => Promise.all(queries.map((query) => query.refetch()));
  return { parts, total, loading, failed, refetch };
}

function useUnpaidPart(user: { companyId: number; agentId: number } | undefined, status: string) {
  return useGetUnpaidTotalQuery(user ? { companyId: user.companyId, agentId: user.agentId, status } : skipToken);
}
