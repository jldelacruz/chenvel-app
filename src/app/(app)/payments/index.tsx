import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, DataTable, Text, TextInput, useTheme } from 'react-native-paper';

import { defaultPaymentFilter, type Payment } from '@/api/payments';
import { BlockButton } from '@/components/BlockButton';
import { Panel } from '@/components/Panel';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { RowsPerPagePicker } from '@/components/RowsPerPagePicker';
import { Screen } from '@/components/Screen';
import { TotalAmount } from '@/components/TotalAmount';
import { PaymentRow, PaymentsHeader } from '@/features/payments/PaymentRow';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useAppDispatch, useAppSelector } from '@/store';
import { errorMessage, useGetPaymentsQuery } from '@/store/api';
import {
  clearSelectedPayments,
  selectSelectedAvailableTotal,
  selectSelectedPaymentIds,
  togglePayment,
} from '@/store/paymentsSlice';

const ROWS_PER_PAGE_OPTIONS = [6, 10, 25, 50]; // The first option is the default.

export default function PaymentsScreen() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  // Phones and portrait windows: the date sits above the payor name, and the two amounts share a column.
  const compact = useCompactLayout();
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState(''); // The search that was last submitted.
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  const user = useAppSelector((state) => state.auth.session?.user);
  const selectedIds = useAppSelector(selectSelectedPaymentIds);
  const totalSelected = useAppSelector(selectSelectedAvailableTotal);
  const hasSelection = selectedIds.length > 0;

  // Search and paging both happen on the server; each page is cached (see src/store/api.ts).
  const filter = useMemo(() => (user ? defaultPaymentFilter(user, query.trim()) : null), [user, query]);
  const from = page * rowsPerPage;
  const { currentData, data, error, isFetching, refetch } = useGetPaymentsQuery(
    filter ? { filter, start: from, length: rowsPerPage } : skipToken,
  );
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);
  const rows = shown?.rows ?? [];
  const stale = !currentData && isFetching && !!data;
  const firstLoad = isFetching && !shown;
  const failed = !!error && !isFetching;

  // The API has no total count, so the pager only knows whether there is a next page.
  const numberOfPages = shown?.hasMore ? page + 2 : page + 1;
  const pageLabel = rows.length ? `${from + 1}–${from + rows.length}` : '0';

  const search = (text = searchText) => {
    setQuery(text);
    setPage(0);
  };

  const clearSearch = () => {
    setSearchText('');
    search('');
  };

  const changeRowsPerPage = (n: number) => {
    setRowsPerPage(n);
    setPage(0); // Go back to the first page when the page size changes.
  };

  // Rows (and their checkboxes) select / unselect payments; any number, across pages and searches.
  // Stable, so rows that didn't change don't re-render.
  const toggleSelected = useCallback(
    (payment: Payment) => dispatch(togglePayment({ id: payment.id, available: payment.excess })),
    [dispatch],
  );

  return (
    <Screen title="Payments" subtitle="Search and review payor balances.">
      <View style={styles.searchRow}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: theme.colors.surface }]}
          mode="outlined"
          dense
          placeholder="Search payor"
          value={searchText}
          onChangeText={setSearchText}
          onSubmitEditing={() => search()}
          returnKeyType="search"
          left={<TextInput.Icon icon="magnify" />}
          right={
            searchText ? (
              <TextInput.Icon icon="close" accessibilityLabel="Clear search" onPress={clearSearch} />
            ) : undefined
          }
        />
        <PrimaryIconButton icon="magnify" accessibilityLabel="Search" onPress={() => search()} />
      </View>

      <TotalAmount label="Total Selected" amount={totalSelected} style={styles.totalRow} />

      <Panel>
        <DataTable>
          <PaymentsHeader compact={compact} />

          {firstLoad ? (
            <View style={styles.message}>
              <ActivityIndicator accessibilityLabel="Loading payments" />
            </View>
          ) : failed ? (
            <View style={styles.message} accessibilityRole="alert">
              <Text variant="bodyMedium" style={[styles.center, { color: theme.colors.error }]}>
                {errorMessage(error)}
              </Text>
              <Button mode="outlined" icon="refresh" onPress={refetch}>
                Try again
              </Button>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.message}>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {query.trim() ? `No payors match “${query.trim()}”.` : 'No payments yet.'}
              </Text>
            </View>
          ) : (
            <View style={stale && styles.stale}>
              {rows.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  compact={compact}
                  selected={selectedIds.includes(payment.id)}
                  onToggle={toggleSelected}
                />
              ))}
            </View>
          )}

          <View style={styles.footer}>
            {hasSelection && (
              <View style={styles.selection}>
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                  {selectedIds.length} selected
                </Text>
                <Button compact onPress={() => dispatch(clearSelectedPayments())}>
                  Clear
                </Button>
              </View>
            )}
            <RowsPerPagePicker value={rowsPerPage} options={ROWS_PER_PAGE_OPTIONS} onChange={changeRowsPerPage} />
            <DataTable.Pagination page={page} numberOfPages={numberOfPages} onPageChange={setPage} label={pageLabel} />
          </View>
        </DataTable>
      </Panel>

      {/* Opens Apply Payment for the selected payments (their ids are in the store). */}
      <BlockButton onPress={() => router.push('/payments/apply')} disabled={!hasSelection}>
        Use Payment{selectedIds.length > 1 ? 's' : ''}
      </BlockButton>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchInput: { flex: 1 },
  totalRow: { gap: 8 },
  message: { padding: 24, alignItems: 'center', gap: 12 },
  center: { textAlign: 'center' },
  stale: { opacity: 0.5 },
  selection: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 'auto' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 16 },
});
