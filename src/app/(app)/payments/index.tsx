import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, DataTable, Text, TextInput } from 'react-native-paper';

import { defaultPaymentFilter, type Payment } from '@/api/payments';
import { BlockButton } from '@/components/BlockButton';
import { EmptyState } from '@/components/EmptyState';
import { Panel } from '@/components/Panel';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { RowsPerPagePicker } from '@/components/RowsPerPagePicker';
import { Screen } from '@/components/Screen';
import { useFieldContentStyle } from '@/components/TextField';
import { TotalAmount } from '@/components/TotalAmount';
import { PaymentRow, PaymentsHeader } from '@/features/payments/PaymentRow';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAppDispatch, useAppSelector } from '@/store';
import { errorMessage, useGetPaymentsQuery } from '@/store/api';
import {
  clearSelectedPayments,
  selectSelectedAvailableTotal,
  selectSelectedPaymentIds,
  togglePayment,
} from '@/store/paymentsSlice';
import { usePalette } from '@/theme';

const ROWS_PER_PAGE_OPTIONS = [6, 10, 25, 50]; // The first option is the default.

export default function PaymentsScreen() {
  const fieldContent = useFieldContentStyle(); // Input text: 15px, smaller on narrow phones.
  const palette = usePalette();
  const dispatch = useAppDispatch();
  // Phones and portrait windows: the date sits above the payor name, and the two amounts share a column.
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
  const pull = usePullToRefresh(refetch); // Pull down to reload.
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

  // Pressing a row selects / unselects the payment; any number, across pages and searches.
  // Stable, so rows that didn't change don't re-render.
  const toggleSelected = useCallback(
    (payment: Payment) => dispatch(togglePayment({ id: payment.id, available: payment.excess })),
    [dispatch],
  );

  return (
    <Screen
      title="Payments"
      icon="credit-card-outline"
      subtitle="Search and review payor balances."
      wide
      {...pull}
      footer={
        // Opens Apply Payment for the selected payments (their ids are in the store).
        <BlockButton onPress={() => router.push('/payments/apply')} disabled={!hasSelection} icon="arrow-right">
          Use Payment{selectedIds.length > 1 ? 's' : ''}
        </BlockButton>
      }
    >
      <View style={styles.searchRow}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: palette.surface }]}
          contentStyle={fieldContent}
          mode="outlined"
          outlineColor={palette.border}
          label="Search payor"
          value={searchText}
          onChangeText={setSearchText}
          onSubmitEditing={() => search()}
          returnKeyType="search"
          left={<TextInput.Icon icon="magnify" color={palette.muted} size={20} />}
          right={
            searchText ? (
              <TextInput.Icon icon="close" color={palette.muted} accessibilityLabel="Clear search" onPress={clearSearch} />
            ) : undefined
          }
        />
        <PrimaryIconButton icon="magnify" accessibilityLabel="Search" onPress={() => search()} />
      </View>

      <TotalAmount label="Total Selected" amount={totalSelected} style={styles.totalRow} />

      <Panel>
        <DataTable>
          <PaymentsHeader />

          {firstLoad ? (
            <View style={styles.message}>
              <ActivityIndicator accessibilityLabel="Loading payments" />
            </View>
          ) : failed ? (
            <View style={styles.message} accessibilityRole="alert">
              <Text variant="bodyMedium" style={[styles.center, { color: palette.error }]}>
                {errorMessage(error)}
              </Text>
              <Button mode="outlined" icon="refresh" onPress={refetch}>
                Try again
              </Button>
            </View>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={query.trim() ? 'account-search-outline' : 'credit-card-outline'}
              message={query.trim() ? `No payors match “${query.trim()}”.` : 'No payments yet.'}
            />
          ) : (
            <View style={stale && styles.stale}>
              {rows.map((payment) => (
                <PaymentRow
                  key={payment.id}
                  payment={payment}
                  selected={selectedIds.includes(payment.id)}
                  onToggle={toggleSelected}
                />
              ))}
            </View>
          )}

          <View style={styles.footer}>
            {/* Rows per page (and the selection count) on the left; the page arrows on the right. */}
            <View style={styles.footerLeft}>
              <RowsPerPagePicker value={rowsPerPage} options={ROWS_PER_PAGE_OPTIONS} onChange={changeRowsPerPage} />
              {hasSelection && (
                <View style={styles.selection}>
                  <Text variant="bodyMedium" style={{ color: palette.muted }}>
                    {selectedIds.length} selected
                  </Text>
                  <Button compact onPress={() => dispatch(clearSelectedPayments())}>
                    Clear
                  </Button>
                </View>
              )}
            </View>
            <DataTable.Pagination page={page} numberOfPages={numberOfPages} onPageChange={setPage} label={pageLabel} />
          </View>
        </DataTable>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  searchInput: { flex: 1 },
  totalRow: { gap: 8 },
  message: { padding: 24, alignItems: 'center', gap: 12 },
  center: { textAlign: 'center' },
  stale: { opacity: 0.5 },
  footerLeft: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginRight: 'auto' },
  selection: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 16 },
});
