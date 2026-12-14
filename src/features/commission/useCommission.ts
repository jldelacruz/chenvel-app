import { skipToken } from '@reduxjs/toolkit/query';

import { useAppSelector } from '@/store';
import { useGetCommissionTotalQuery } from '@/store/api';

/** One part of the commission: its amount (null until loaded or when it failed). */
export type CommissionPart = { amount: number | null; loading: boolean; failed: boolean };

/**
 * The signed-in company's commission: the package part (GET /commission/package/company/{id}),
 * the empty-box part (GET /commission/emptybox/company/{id}) and their sum.
 */
/**
 * Whether the empty-box commission is part of the commission (added to the total, with its own
 * card on the Commission screen). Set to false to show the package commission only.
 */
export const INCLUDE_EMPTY_BOX_COMMISSION = true;

export function useCommission() {
  const companyId = useAppSelector((state) => state.auth.session?.user.companyId);
  const packages = useGetCommissionTotalQuery(companyId ? { kind: 'package', companyId } : skipToken);
  const emptyBoxes = useGetCommissionTotalQuery(
    companyId && INCLUDE_EMPTY_BOX_COMMISSION ? { kind: 'emptybox', companyId } : skipToken,
  );

  const part = (query: typeof packages): CommissionPart => ({
    amount: query.data ?? null,
    loading: query.isLoading,
    failed: query.isError || (!query.isLoading && query.data == null),
  });
  const packagePart = part(packages);
  const emptyBoxPart: CommissionPart = INCLUDE_EMPTY_BOX_COMMISSION
    ? part(emptyBoxes)
    : { amount: 0, loading: false, failed: false }; // Left out: counts as nothing.

  const loading = packagePart.loading || emptyBoxPart.loading;
  // Every part included is needed for the sum.
  const failed = packagePart.failed || emptyBoxPart.failed;
  const total = loading || failed ? null : (packagePart.amount ?? 0) + (emptyBoxPart.amount ?? 0);

  const refetch = () =>
    Promise.all(INCLUDE_EMPTY_BOX_COMMISSION ? [packages.refetch(), emptyBoxes.refetch()] : [packages.refetch()]);

  return { packages: packagePart, emptyBoxes: emptyBoxPart, total, loading, failed, refetch };
}

/** How an amount is shown: "…" while loading, "—" when it couldn't be loaded. */
export const commissionText = (amount: number | null, loading: boolean, format: (n: number) => string) =>
  loading ? '…' : amount == null ? '—' : format(amount);
