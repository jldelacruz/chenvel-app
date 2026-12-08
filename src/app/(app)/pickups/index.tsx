import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';

import { countPickupFilters, defaultPickupFilter, type PickupFilter } from '@/api/pickups';
import { AppDataTable } from '@/components/AppDataTable';
import { Screen, useScreenPadding } from '@/components/Screen';
import { PickupFilterForm } from '@/features/pickups/PickupFilterForm';
import { PickupForm } from '@/features/pickups/PickupForm';
import { pickupColumns } from '@/features/pickups/pickupColumns';
import { errorMessage, useGetPickupsQuery } from '@/store/api';
import { join } from '@/utils/format';

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50]; // The first option is the default.

/** Light blue background for rows that were already reminded (same as the web app). */
const REMINDED_BG = 'rgba(137, 207, 240, 0.35)';

export default function PickupsScreen() {
  const padding = useScreenPadding();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // The form: closed (null), new pickup (0), or editing the pickup with that id.
  const [formRecordId, setFormRecordId] = useState<number | null>(null);
  // The filter applied to the table, and whether its pop-up is open.
  const [filter, setFilter] = useState<PickupFilter>(defaultPickupFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countPickupFilters(filter);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } = useGetPickupsQuery({
    filter,
    start: page * rowsPerPage,
    length: rowsPerPage,
  });
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <Screen title="Pickups" subtitle="Packages scheduled for pickup." fullWidth>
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
              setFilter(defaultPickupFilter);
              setPage(0);
            }}
          >
            Clear
          </Button>
        )}
      </View>

      {/* Mounted only while open, so each open starts fresh (empty, or the record as saved). */}
      {formRecordId !== null && <PickupForm recordId={formRecordId} onClose={() => setFormRecordId(null)} />}

      {/* Also mounted only while open: it starts from the filter that is applied. */}
      {filterOpen && (
        <PickupFilterForm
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
        columns={pickupColumns}
        rows={shown?.data ?? []}
        keyExtractor={(r) => r.id}
        onRowPress={(r) => setFormRecordId(r.id)}
        rowAccessibilityLabel={(r) => `${join(', ', r.pickUpFullName, r.trackingNo, r.status)}. Edit pickup`}
        rowStyle={(r) => (r.reminded ? { backgroundColor: REMINDED_BG } : undefined)}
        loading={isFetching && !shown}
        stale={!currentData && isFetching && !!data}
        error={error && !isFetching ? errorMessage(error) : null}
        onRetry={refetch}
        emptyText={filterCount ? 'No pickups match the filter.' : 'No pickups found.'}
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
