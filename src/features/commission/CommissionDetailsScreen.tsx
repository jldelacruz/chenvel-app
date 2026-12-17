import { skipToken } from '@reduxjs/toolkit/query';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import type { CommissionDetailsPage, CommissionPageArgs } from '@/api/commission';
import { AppDataTable, type DataTableColumn } from '@/components/AppDataTable';
import { Screen } from '@/components/Screen';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAppSelector } from '@/store';
import { errorMessage, useGetCommissionDetailsCountQuery, type CommissionKind } from '@/store/api';
import { fontFamilies, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

/** An amount for a table cell; missing amounts show as ¥0. */
export const commissionMoney = (n: number | null | undefined) => formatMoney(Number(n) || 0);

/** The last column of both lists: the row's commission, right-aligned and semibold. */
export function commissionColumn<T extends { commission: number }>(): DataTableColumn<T> {
  return {
    key: 'commission',
    title: 'Commission',
    flex: 2,
    numeric: true,
    value: (r) => commissionMoney(r.commission),
    textStyle: { fontFamily: fontFamilies.semibold },
  };
}

/** What the list's RTK Query hook gives back (useGetPackageCommissionsQuery, ...). */
type ListQuery<T> = {
  currentData?: CommissionDetailsPage<T>;
  data?: CommissionDetailsPage<T>;
  error?: unknown;
  isFetching: boolean;
  refetch: () => unknown;
};

type Props<T extends { id: number; commission: number }> = {
  /** Which list: the row count comes from /commission/{kind}/details/count. */
  kind: CommissionKind;
  /** The list's query hook, e.g. useGetPackageCommissionsQuery. */
  useList: (args: CommissionPageArgs | typeof skipToken) => ListQuery<T>;
  /** The table's columns; `compact` on phones / portrait. */
  columns: (compact: boolean) => DataTableColumn<T>[];
  /** What screen readers say for a row (before "Commission ¥..."). */
  rowLabel: (row: T) => string;
  icon: string;
  title: string;
  subtitle: string;
  emptyText: string;
};

/**
 * A commission details page (opened from a card on the Commission screen): the total commission,
 * then the list in a table, 5 rows a page. Paging happens on the server; the row count comes from
 * the list's /count endpoint. Pull down to reload.
 */
export function CommissionDetailsScreen<T extends { id: number; commission: number }>({
  kind,
  useList,
  columns: columnsFor,
  rowLabel,
  icon,
  title,
  subtitle,
  emptyText,
}: Props<T>) {
  const palette = usePalette();
  const companyId = useAppSelector((state) => state.auth.session?.user.companyId);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  const compact = useCompactLayout();
  const columns = useMemo(() => columnsFor(compact), [columnsFor, compact]);

  // Each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } = useList(
    companyId ? { companyId, start: page * rowsPerPage, length: rowsPerPage } : skipToken,
  );
  // How many rows there are, for "1-5 of 112" and the last page.
  const count = useGetCommissionDetailsCountQuery(companyId ? { kind, companyId } : skipToken);
  // Pull down to reload the page and the count.
  const pull = usePullToRefresh(() => Promise.all([refetch(), count.refetch()]));
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);
  const rows = shown?.rows ?? [];
  const total = data?.totalCommission;

  return (
    <Screen
      icon={icon}
      title={title}
      subtitle={subtitle}
      wide // Same width as the other tables on web / landscape.
      {...pull}
    >
      {/* The response's total: the commission over the whole list, every page. */}
      <View style={styles.total} accessibilityLiveRegion="polite">
        <Text variant="bodyLarge" style={{ color: palette.muted }}>
          Total Commission
        </Text>
        <Text variant="displaySmall" style={[styles.totalAmount, { color: palette.primary }]}>
          {total == null ? (isFetching ? '…' : '—') : formatMoney(total)}
        </Text>
      </View>

      <AppDataTable
        columns={columns}
        rows={rows}
        keyExtractor={(r) => r.id}
        rowAccessibilityLabel={(r) => `${rowLabel(r)}. Commission ${commissionMoney(r.commission)}`}
        loading={isFetching && !shown}
        stale={!currentData && isFetching && !!data}
        error={error && !isFetching ? errorMessage(error as Parameters<typeof errorMessage>[0]) : null}
        onRetry={refetch}
        emptyText={emptyText}
        pagination={{
          page,
          onPageChange: setPage,
          rowsPerPage,
          rowsPerPageOptions: ROWS_PER_PAGE_OPTIONS,
          onRowsPerPageChange: (n) => {
            setRowsPerPage(n);
            setPage(0);
          },
          // Until the count arrives (or if it fails): a full page means there may be another one.
          ...(count.data != null ? { total: count.data } : { hasMore: rows.length === rowsPerPage }),
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  total: { gap: 4, paddingVertical: 8 },
  totalAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
