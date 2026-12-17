import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
  countPickupFilters,
  defaultPickupFilter,
  pickupSearchByLabel,
  pickupSearchCandidates,
  PICKUP_STATUSES,
  type PickupFilter,
} from '@/api/pickups';
import { AppDataTable } from '@/components/AppDataTable';
import { BlockButton } from '@/components/BlockButton';
import { HeaderIconButton } from '@/components/HeaderIconButton';
import { InlineSelect } from '@/components/InlineSelect';
import { ListSearchBar } from '@/components/ListSearchBar';
import { Screen } from '@/components/Screen';
import { useMultiSearch, type SearchCount } from '@/hooks/useMultiSearch';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { pickupColumns } from '@/features/pickups/pickupColumns';
import { PickupFilterDialog } from '@/features/pickups/PickupFilterDialog';
import { errorMessage, useGetPickupsQuery } from '@/store/api';
import { usePalette } from '@/theme';
import { join } from '@/utils/format';

/** The status dropdown beside the title: ALL, then the filter pop-up's statuses. */
const STATUS_OPTIONS = [{ value: '', label: 'ALL' }, ...PICKUP_STATUSES.map((s) => ({ value: s as string, label: s }))];

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

export default function PickupsScreen() {
  const palette = usePalette();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // Set in the filter pop-up (the button at the top right); filtering happens on the server.
  const [filter, setFilter] = useState(defaultPickupFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countPickupFilters(filter);
  // The search bar: Search By is worked out from what is typed (see useMultiSearch).
  const search = useMultiSearch({ filter, candidatesFor: pickupSearchCandidates, useCount: usePickupCount });
  // The list's filter with the search added; null while the search works out its option.
  const listFilter: PickupFilter | null = !search.query
    ? filter
    : search.active
      ? { ...filter, searchBy: search.active, searchValue: search.query }
      : null;
  // The chevron at the end of each row opens the pickup's details; tapping the row opens the
  // edit form (/pickups/123/edit).
  // Phones / portrait: REG / HLF. Landscape and wide windows: REGULAR / HALF.
  const compact = useCompactLayout();
  const columns = useMemo(
    () =>
      pickupColumns((pickup) => router.push({ pathname: '/pickups/[id]', params: { id: String(pickup.id) } }), compact),
    [compact],
  );

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  // Waits (skipToken) while the search works out which option to show.
  const { currentData, data, error, isFetching, refetch } = useGetPickupsQuery(
    listFilter ? { filter: listFilter, start: page * rowsPerPage, length: rowsPerPage } : skipToken,
  );
  const pull = usePullToRefresh(refetch); // Pull down to reload.
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <>
      <Screen
        title="Pickups"
        icon="truck-outline"
        subtitle="Packages scheduled for pickup."
        wide
        titleRight={
          // Same as Status in the filter pop-up (they set the same filter).
          <InlineSelect
            value={filter.status}
            options={STATUS_OPTIONS}
            onChange={(status) => {
              setFilter((f) => ({ ...f, status }));
              setPage(0);
            }}
            accessibilityLabel="Status"
          />
        }
        {...pull}
      >
        {/* Opens the form for a new pickup; above the search, where it's seen first. */}
        <BlockButton icon="calendar-plus" iconPosition="left" onPress={() => router.push('/pickups/new')}>
          Schedule a Pickup
        </BlockButton>
        <ListSearchBar
          search={search}
          label="Search pickups"
          placeholder="Name, tracking, phone or postal"
          optionLabel={pickupSearchByLabel}
          onChange={() => setPage(0)}
          trailing={
            // Opens the filter pop-up; the badge counts the filters that are set.
            <HeaderIconButton
              icon="filter-variant"
              accessibilityLabel={filterCount ? `Filter pickups, ${filterCount} set` : 'Filter pickups'}
              onPress={() => setFilterOpen(true)}
              badge={filterCount}
              size={50} // Same height as the search field.
            />
          }
        />

        <AppDataTable
          columns={columns}
          hideHeader // Each row's two lines (tracking # / name, date / status) need no titles.
          rows={shown?.data ?? []}
          keyExtractor={(r) => r.id}
          onRowPress={(r) => router.push({ pathname: '/pickups/[id]/edit', params: { id: String(r.id) } })}
          rowAccessibilityLabel={(r) => `${join(', ', r.pickUpFullName, r.trackingNo, r.status)}. Edit pickup`}
          // Rows that were already reminded get the light blue tint (the web app also marks them blue).
          rowStyle={(r) => (r.reminded ? { backgroundColor: palette.tint } : undefined)}
          loading={search.waiting || (isFetching && !shown)}
          stale={!currentData && isFetching && !!data}
          error={error && !isFetching ? errorMessage(error) : null}
          onRetry={refetch}
          emptyText={
            search.query
              ? `No pickups found for “${search.query}”.`
              : filterCount
                ? 'No pickups match the filter.'
                : 'No pickups found.'
          }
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

      <PickupFilterDialog
        visible={filterOpen}
        filter={filter}
        onApply={(next) => {
          setFilter(next);
          setPage(0); // The filtered list starts at its first page.
          setFilterOpen(false);
        }}
        onDismiss={() => setFilterOpen(false)}
      />
    </>
  );
}

/** How many pickups `query` finds under one "Search By" option (one row fetched, for its total). */
function usePickupCount(filter: PickupFilter, searchBy: string | null, query: string): SearchCount {
  const { currentData, isError } = useGetPickupsQuery(
    searchBy && query ? { filter: { ...filter, searchBy, searchValue: query }, start: 0, length: 1 } : skipToken,
  );
  return { total: currentData?.total ?? (isError ? 0 : undefined), loading: !!searchBy && !!query && !currentData && !isError };
}
