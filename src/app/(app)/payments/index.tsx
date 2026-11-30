import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { ActivityIndicator, Button, Checkbox, DataTable, Text, TextInput, useTheme } from 'react-native-paper';

import { defaultPaymentFilter, type Payment } from '@/api/payments';
import { Panel } from '@/components/Panel';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { RowsPerPagePicker } from '@/components/RowsPerPagePicker';
import { Screen } from '@/components/Screen';
import { useAppDispatch, useAppSelector } from '@/store';
import { errorMessage, useGetPaymentsQuery } from '@/store/api';
import { clearSelectedPayments, togglePayment } from '@/store/paymentsSlice';
import { fontFamilies, shadows } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';

/** Payor names are cut to this many characters, then "...". */
const MAX_PAYOR_LENGTH = 11;

const ROWS_PER_PAGE_OPTIONS = [6, 10, 25, 50]; // The first option is the default.

export default function PaymentsScreen() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { width, height } = useWindowDimensions();
  // Landscape (wide) windows: the payment date has its own column, first in the row.
  // Phones and portrait (vertical) windows: the date sits above the payor name in the same cell.
  const narrow = width < 600 || height > width;
  const payorCol = { flex: 2 };
  const dateCol = { flex: 1 };
  const amountCol = [styles.amountCol, { flex: 1 }];
  const combinedAmountCol = [styles.amountCol, { flex: 1.3 }];
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState(''); // The search that was last submitted.
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  const user = useAppSelector((state) => state.auth.session?.user);
  const selectedIds = useAppSelector((state) => state.payments.selectedPaymentIds);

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

  // Clicking a row or its checkbox selects / unselects that payment (see store/paymentsSlice.ts).
  // Any number can be selected, across pages and searches.
  const toggleSelected = (row: Payment) => dispatch(togglePayment({ id: row.id, available: row.excess }));
  const hasSelection = selectedIds.length > 0;
  // Sum of the selected payments' available amounts (including ones on other pages).
  const selectedAvailable = useAppSelector((state) => state.payments.selectedAvailable);
  const totalSelected = selectedIds.reduce((sum, id) => sum + (Number(selectedAvailable[id]) || 0), 0);

  const changeRowsPerPage = (n: number) => {
    setRowsPerPage(n);
    setPage(0); // Go back to the first page when the page size changes.
  };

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

      <View style={styles.totalRow} accessibilityLiveRegion="polite">
        <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          Total Selected:
        </Text>
        <Text variant="titleMedium" style={[styles.totalValue, { color: theme.colors.error }]}>
          {formatMoney(totalSelected)}
        </Text>
      </View>

      <Panel>
        <DataTable>
          <DataTable.Header style={{ backgroundColor: theme.colors.elevation.level2 }}>
            {!narrow && <DataTable.Title style={dateCol}>Payment Date</DataTable.Title>}
            <DataTable.Title style={payorCol}>Payor</DataTable.Title>
            {narrow ? (
              <DataTable.Title numeric style={combinedAmountCol}>Amount</DataTable.Title>
            ) : (
              <>
                <DataTable.Title numeric numberOfLines={2} style={amountCol}>Paid Amt</DataTable.Title>
                <DataTable.Title numeric numberOfLines={2} style={amountCol}>Available</DataTable.Title>
              </>
            )}
            <DataTable.Title style={styles.checkCol} accessibilityLabel="Selected">{''}</DataTable.Title>
          </DataTable.Header>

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
              {rows.map((row) => (
                <DataTable.Row
                  key={row.id}
                  onPress={() => toggleSelected(row)}
                  accessibilityLabel={`${row.payor}, ${row.paymentDate}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selectedIds.includes(row.id) }}
                >
                  {!narrow && <DataTable.Cell style={dateCol}>{row.paymentDate}</DataTable.Cell>}
                  <DataTable.Cell style={payorCol}>
                    {/* Own Text so the date can sit above the name on phones. */}
                    <View style={styles.payorCell}>
                      {narrow && (
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          {row.paymentDate}
                        </Text>
                      )}
                      {/* Only MAX_PAYOR_LENGTH shortens names. Wide (full-width) names that don't fit
                          the column wrap to a second line instead of being cut off early. */}
                      <Text variant="bodyMedium" numberOfLines={2} style={styles.payorName} accessibilityLabel={row.payor}>
                        {truncate(row.payor, MAX_PAYOR_LENGTH)}
                      </Text>
                    </View>
                  </DataTable.Cell>
                  {narrow ? (
                    // Phones / portrait: one column, paid amount on the date's line and the
                    // (bigger, red) available amount on the payor name's line.
                    <DataTable.Cell numeric style={combinedAmountCol}>
                      <View style={styles.amountStack}>
                        <Text variant="bodySmall" numberOfLines={1} accessibilityLabel={`Paid ${formatMoney(row.amount)}`}>
                          {formatMoney(row.amount)}
                        </Text>
                        <Text
                          variant="bodyMedium"
                          numberOfLines={1}
                          style={[styles.amountValue, { color: theme.colors.error }]}
                          accessibilityLabel={`Available ${formatMoney(row.excess)}`}
                        >
                          {formatMoney(row.excess)}
                        </Text>
                      </View>
                    </DataTable.Cell>
                  ) : (
                    <>
                      <DataTable.Cell numeric style={amountCol}>
                        {formatMoney(row.amount)}
                      </DataTable.Cell>
                      <DataTable.Cell numeric style={amountCol} textStyle={{ color: theme.colors.error }}>
                        {formatMoney(row.excess)}
                      </DataTable.Cell>
                    </>
                  )}
                  <DataTable.Cell style={styles.checkCol}>
                    <BesideDate enabled={narrow} align="center">
                      {/* Checkbox.Android: a real box on every platform (the iOS style is a bare tick). */}
                      <Checkbox.Android
                        status={selectedIds.includes(row.id) ? 'checked' : 'unchecked'}
                        onPress={() => toggleSelected(row)}
                        accessibilityLabel={`Select ${row.payor}`}
                      />
                    </BesideDate>
                  </DataTable.Cell>
                </DataTable.Row>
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
            <DataTable.Pagination
              page={page}
              numberOfPages={numberOfPages}
              onPageChange={setPage}
              label={pageLabel}
            />
          </View>
        </DataTable>
      </Panel>

      {/* Opens Apply Payment for the selected payments (their ids are in the store). */}
      <Button
        mode="contained"
        onPress={() => router.push('/payments/apply')}
        disabled={!hasSelection}
        style={[styles.applyButton, hasSelection && { boxShadow: shadows.button }]}
        contentStyle={styles.applyButtonContent}
        labelStyle={styles.applyButtonLabel}
      >
        Use Payment{selectedIds.length > 1 ? 's' : ''}
      </Button>
    </Screen>
  );
}

/**
 * Phones / portrait: the payor cell has the date above the name. This puts an empty line the
 * height of the date above `children` and gives them the name's line, so they (the checkbox)
 * line up with the payor name. When not `enabled`, no change.
 */
function BesideDate({
  enabled,
  align = 'right',
  children,
}: {
  enabled: boolean;
  align?: 'right' | 'center';
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <View style={[styles.besideDate, align === 'center' && styles.centered]}>
      <Text variant="bodySmall" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {' '}
      </Text>
      <View style={[styles.nameLine, align === 'center' && styles.centered]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same vertical padding as the payor cell, so both columns' lines match up.
  besideDate: { alignItems: 'flex-end', paddingVertical: 8 },
  centered: { alignItems: 'center' },
  // Same vertical padding as the payor cell, so Paid / Available line up with date / name.
  amountStack: { alignItems: 'flex-end', paddingVertical: 8 },
  amountValue: { fontFamily: fontFamilies.semibold },
  // One bodyMedium line (20px). Taller content (the 36px checkbox) is centred on it and may
  // overflow it, so it doesn't make the row taller.
  nameLine: { height: 20, justifyContent: 'center', alignItems: 'flex-end', overflow: 'visible' },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  totalValue: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchInput: { flex: 1 },
  amountCol: { paddingLeft: 12 }, // Keeps the two amount columns apart on narrow screens.
  message: { padding: 24, alignItems: 'center', gap: 12 },
  center: { textAlign: 'center' },
  stale: { opacity: 0.5 },
  // A bit smaller than body text; the line height stays 20 so the date / amount / checkbox lines still match.
  payorName: { fontSize: 13, lineHeight: 20 },
  payorCell: { flex: 1, paddingVertical: 8 },
  // Fixed narrow column, just wide enough for the checkbox.
  checkCol: { flexGrow: 0, flexShrink: 0, flexBasis: 44, justifyContent: 'center', alignItems: 'center' },
  selection: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 'auto' },
  // Same look as the Apply Payment button on the Apply Payment screen.
  applyButton: { borderRadius: 12 },
  applyButtonContent: { height: 52 },
  applyButtonLabel: { fontSize: 16 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 16 },
});
