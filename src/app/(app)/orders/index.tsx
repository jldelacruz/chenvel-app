import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
  countOrderFilters,
  defaultOrderFilter,
  ORDER_STATUSES,
  orderNumber,
  orderSearchByLabel,
  orderSearchCandidates,
  toEmptyBoxFilter,
  type EmptyBoxOrder,
  type OrderFilter,
} from '@/api/emptyBoxes';
import { AppDataTable } from '@/components/AppDataTable';
import { BlockButton } from '@/components/BlockButton';
import { HeaderIconButton } from '@/components/HeaderIconButton';
import { InlineSelect } from '@/components/InlineSelect';
import { ListSearchBar } from '@/components/ListSearchBar';
import { Screen } from '@/components/Screen';
import { orderColumns } from '@/features/orders/orderColumns';
import { OrderFilterDialog } from '@/features/orders/OrderFilterDialog';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useMultiSearch, type SearchCount } from '@/hooks/useMultiSearch';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { errorMessage, useGetEmptyBoxesQuery } from '@/store/api';
import { join } from '@/utils/format';

/** The status dropdown beside the title: ALL, then the filter pop-up's statuses. */
const STATUS_OPTIONS = [{ value: '', label: 'ALL' }, ...ORDER_STATUSES.map((s) => ({ value: s, label: s }))];

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

export default function OrdersScreen() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // Set in the filter pop-up (the button at the top right); filtering happens on the server.
  const [filter, setFilter] = useState(defaultOrderFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countOrderFilters(filter);
  // The search bar: Search By is worked out from what is typed (see useMultiSearch).
  const search = useMultiSearch({ filter, candidatesFor: orderSearchCandidates, useCount: useOrderCount });
  // The list's filter with the search added; null while the search works out its option.
  const listFilter: OrderFilter | null = !search.query
    ? filter
    : search.active
      ? { ...filter, searchBy: search.active, searchValue: search.query }
      : null;
  // Phones / portrait: REG / HLF. Landscape and wide windows: REGULAR / HALF.
  const compact = useCompactLayout();
  const columns = useMemo(() => orderColumns(openOrder, compact), [compact]);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  // Waits (skipToken) while the search works out which option to show.
  const { currentData, data, error, isFetching, refetch } = useGetEmptyBoxesQuery(
    listFilter ? { filter: toEmptyBoxFilter(listFilter), start: page * rowsPerPage, length: rowsPerPage } : skipToken,
  );
  const pull = usePullToRefresh(refetch); // Pull down to reload.
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <>
      <Screen
        icon="cart-outline"
        title="Orders"
        subtitle="Empty box orders."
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
        {/* Opens the form for a new order; above the search, where it's seen first. */}
        <BlockButton icon="cart-plus" iconPosition="left" onPress={() => router.push('/orders/new')}>
          Order a Box
        </BlockButton>
        <ListSearchBar
          search={search}
          label="Search orders"
          placeholder="Name, phone, Dempio # or order code"
          optionLabel={orderSearchByLabel}
          onChange={() => setPage(0)}
          trailing={
            // Opens the filter pop-up; the badge counts the filters that are set.
            <HeaderIconButton
              icon="filter-variant"
              accessibilityLabel={filterCount ? `Filter orders, ${filterCount} set` : 'Filter orders'}
              onPress={() => setFilterOpen(true)}
              badge={filterCount}
              size={50} // Same height as the search field.
            />
          }
        />

        <AppDataTable
          columns={columns}
          hideHeader // Each row's lines (order # / name / boxes, date / status) need no titles.
          rows={shown?.data ?? []}
          keyExtractor={(r) => r.id}
          // Like Pickups: the chevron opens the details, tapping the row opens the edit form.
          onRowPress={(r) => router.push({ pathname: '/orders/[id]/edit', params: { id: String(r.id) } })}
          rowAccessibilityLabel={(r) => `${join(', ', orderNumber(r), r.name, r.status)}. Edit order`}
          loading={search.waiting || (isFetching && !shown)}
          stale={!currentData && isFetching && !!data}
          error={error && !isFetching ? errorMessage(error) : null}
          onRetry={refetch}
          emptyText={
            search.query
              ? `No orders found for “${search.query}”.`
              : filterCount
                ? 'No orders match the filter.'
                : 'No orders found.'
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

      <OrderFilterDialog
        visible={filterOpen}
        filter={filter}
        onApply={(next) => {
          setFilter({ ...next, searchBy: '', searchValue: '' }); // The search bar does the searching.
          setPage(0); // The filtered list starts at its first page.
          setFilterOpen(false);
        }}
        onDismiss={() => setFilterOpen(false)}
      />
    </>
  );
}

/** Opens Order Details (/orders/123). */
const openOrder = (order: EmptyBoxOrder) =>
  router.push({ pathname: '/orders/[id]', params: { id: String(order.id) } });

/** How many orders `query` finds under one "Search By" option (one row fetched, for its total). */
function useOrderCount(filter: OrderFilter, searchBy: string | null, query: string): SearchCount {
  const { currentData, isError } = useGetEmptyBoxesQuery(
    searchBy && query
      ? { filter: toEmptyBoxFilter({ ...filter, searchBy, searchValue: query }), start: 0, length: 1 }
      : skipToken,
  );
  return { total: currentData?.total ?? (isError ? 0 : undefined), loading: !!searchBy && !!query && !currentData && !isError };
}
