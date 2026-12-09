import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
  countOrderFilters,
  defaultOrderFilter,
  orderNumber,
  toEmptyBoxFilter,
  type EmptyBoxOrder,
} from '@/api/emptyBoxes';
import { AppDataTable } from '@/components/AppDataTable';
import { BlockButton } from '@/components/BlockButton';
import { HeaderIconButton } from '@/components/HeaderIconButton';
import { Screen } from '@/components/Screen';
import { orderColumns } from '@/features/orders/orderColumns';
import { OrderFilterDialog } from '@/features/orders/OrderFilterDialog';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { errorMessage, useGetEmptyBoxesQuery } from '@/store/api';
import { join } from '@/utils/format';

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

export default function OrdersScreen() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // Set in the filter pop-up (the button at the top right); filtering happens on the server.
  const [filter, setFilter] = useState(defaultOrderFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countOrderFilters(filter);
  // Phones / portrait: REG / HLF. Landscape and wide windows: REGULAR / HALF.
  const compact = useCompactLayout();
  const columns = useMemo(() => orderColumns(openOrder, compact), [compact]);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } = useGetEmptyBoxesQuery({
    filter: toEmptyBoxFilter(filter),
    start: page * rowsPerPage,
    length: rowsPerPage,
  });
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
        headerRight={
          // Opens the filter pop-up; the badge counts the filters that are set.
          <HeaderIconButton
            icon="filter-variant"
            accessibilityLabel={filterCount ? `Filter orders, ${filterCount} set` : 'Filter orders'}
            onPress={() => setFilterOpen(true)}
            badge={filterCount}
          />
        }
        {...pull}
        footer={
          // Opens the form for a new order.
          <BlockButton icon="cart-plus" iconPosition="left" onPress={() => router.push('/orders/new')}>
            Order a Box
          </BlockButton>
        }
      >
        <AppDataTable
          columns={columns}
          hideHeader // Each row's lines (order # / name / boxes, date / status) need no titles.
          rows={shown?.data ?? []}
          keyExtractor={(r) => r.id}
          // Like Pickups: the chevron opens the details, tapping the row opens the edit form.
          onRowPress={(r) => router.push({ pathname: '/orders/[id]/edit', params: { id: String(r.id) } })}
          rowAccessibilityLabel={(r) => `${join(', ', orderNumber(r), r.name, r.status)}. Edit order`}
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

      <OrderFilterDialog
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

/** Opens Order Details (/orders/123). */
const openOrder = (order: EmptyBoxOrder) =>
  router.push({ pathname: '/orders/[id]', params: { id: String(order.id) } });
