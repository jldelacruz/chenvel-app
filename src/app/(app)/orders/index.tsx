import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';

import { countEmptyBoxFilters, defaultEmptyBoxFilter, type EmptyBoxFilter } from '@/api/emptyBoxes';
import { AppDataTable } from '@/components/AppDataTable';
import { Screen, useScreenPadding } from '@/components/Screen';
import { OrderForm } from '@/features/orders/OrderForm';
import { OrderFilterForm } from '@/features/orders/OrderFilterForm';
import { orderColumns } from '@/features/orders/orderColumns';
import { errorMessage, useGetEmptyBoxesQuery } from '@/store/api';
import { join } from '@/utils/format';

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50]; // The first option is the default.

export default function OrdersScreen() {
  const padding = useScreenPadding();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // The filter applied to the table, and whether its pop-up is open.
  const [filter, setFilter] = useState<EmptyBoxFilter>(defaultEmptyBoxFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  // The form: closed (null), new order (0), or editing the order with that id.
  const [formRecordId, setFormRecordId] = useState<number | null>(null);
  const filterCount = countEmptyBoxFilters(filter);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } = useGetEmptyBoxesQuery({
    filter,
    start: page * rowsPerPage,
    length: rowsPerPage,
  });
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <Screen title="Orders" subtitle="Empty box orders." fullWidth>
      <View style={[styles.actions, { paddingHorizontal: padding }]}>
        <Button mode="contained" icon="plus" onPress={() => setFormRecordId(0)}>
          Add
        </Button>
        <Button
          mode={filterCount ? 'contained-tonal' : 'outlined'}
          icon="filter-variant"
          onPress={() => setFilterOpen(true)}
          accessibilityLabel={filterCount ? `Filter, ${filterCount} set` : 'Filter'}
        >
          {filterCount ? `Filter (${filterCount})` : 'Filter'}
        </Button>
        {filterCount > 0 && (
          <Button
            mode="text"
            icon="close"
            onPress={() => {
              setFilter(defaultEmptyBoxFilter);
              setPage(0);
            }}
          >
            Clear
          </Button>
        )}
      </View>

      {/* Mounted only while open, so each open starts fresh (empty, or the record as saved). */}
      {formRecordId !== null && <OrderForm recordId={formRecordId} onClose={() => setFormRecordId(null)} />}

      {/* Mounted only while open, so it starts from the filter that is applied. */}
      {filterOpen && (
        <OrderFilterForm
          filter={filter}
          onApply={(next) => {
            setFilter(next);
            setPage(0); // The old page may not exist in the new results.
          }}
          onClose={() => setFilterOpen(false)}
        />
      )}

      <AppDataTable
        style={styles.table}
        columns={orderColumns}
        rows={shown?.data ?? []}
        keyExtractor={(r) => r.id}
        onRowPress={(r) => setFormRecordId(r.id)}
        rowAccessibilityLabel={(r) => `${join(', ', r.name, r.trackingNo)}. Edit order`}
        loading={isFetching && !shown}
        stale={!currentData && isFetching && !!data}
        error={error && !isFetching ? errorMessage(error) : null}
        onRetry={refetch}
        emptyText={filterCount ? 'No orders match the filter.' : 'No orders found.'}
        pagination={{
          page,
          onPageChange: setPage,
          rowsPerPage,
          rowsPerPageOptions: ROWS_PER_PAGE_OPTIONS,
          onRowsPerPageChange: (n) => {
            setRowsPerPage(n);
            setPage(0);
          },
          total: shown?.total ?? 0,
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-start', flexWrap: 'wrap', gap: 8 },
  // Nearly full width: a small gap at the sides, smaller than the page padding.
  table: { marginHorizontal: 8 },
});
