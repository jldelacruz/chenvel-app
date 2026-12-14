import { skipToken } from '@reduxjs/toolkit/query';

import { useAppSelector } from '@/store';
import { useGetUnpaidTotalQuery } from '@/store/api';

/** The statuses whose unpaid totals make up the user's unpaid total (one call each, added up). */
export const UNPAID_STATUSES = ['WITH DR', 'REMAINING', 'OUTGOING', 'DELIVERED'];

/**
 * The signed-in user's unpaid total in yen (GET /package/unpaid/total with their companyId and
 * agentId). The endpoint needs a status (an empty one is refused, and ALL gives 0), so it is asked
 * once per status in UNPAID_STATUSES and the amounts are added up. `total` is null while loading
 * or when any part failed.
 */
export function useUnpaidTotal() {
  const user = useAppSelector((state) => state.auth.session?.user);
  // One call per status; always the same number of calls, as hooks require.
  const parts = [
    useUnpaidPart(user, UNPAID_STATUSES[0]),
    useUnpaidPart(user, UNPAID_STATUSES[1]),
    useUnpaidPart(user, UNPAID_STATUSES[2]),
    useUnpaidPart(user, UNPAID_STATUSES[3]),
  ];
  const loading = parts.some((part) => part.isLoading);
  const failed = parts.some((part) => part.isError || (!part.isLoading && part.data == null));
  const total = loading || failed ? null : parts.reduce((sum, part) => sum + (part.data ?? 0), 0);
  return { total, loading, failed };
}

function useUnpaidPart(user: { companyId: number; agentId: number } | undefined, status: string) {
  return useGetUnpaidTotalQuery(user ? { companyId: user.companyId, agentId: user.agentId, status } : skipToken);
}
