import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
  countPackagesFilters,
  defaultPackagesFilter,
  toPackageListFilter,
  type PackageListItem,
} from '@/api/packages';
import { AppDataTable } from '@/components/AppDataTable';
import { HeaderIconButton } from '@/components/HeaderIconButton';
import { Screen } from '@/components/Screen';
import { packageColumns } from '@/features/packages/packageColumns';
import { PackageFilterDialog } from '@/features/packages/PackageFilterDialog';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { errorMessage, useGetAllPackagesQuery } from '@/store/api';
import { join } from '@/utils/format';

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

export default function PackagesScreen() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // Set in the filter pop-up (the button at the top right); filtering happens on the server.
  const [filter, setFilter] = useState(defaultPackagesFilter);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countPackagesFilters(filter);
  // Phones / portrait: REG / HLF. Landscape and wide windows: REGULAR / HALF.
  const compact = useCompactLayout();
  const columns = useMemo(() => packageColumns(openPackage, compact), [compact]);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } = useGetAllPackagesQuery({
    filter: toPackageListFilter(filter),
    start: page * rowsPerPage,
    length: rowsPerPage,
  });
  const pull = usePullToRefresh(refetch); // Pull down to reload.
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <>
      <Screen
        icon="package-variant-closed"
        title="Packages"
        subtitle="All packages."
        wide
        headerRight={
          // Opens the filter pop-up; the badge counts the filters that are set.
          <HeaderIconButton
            icon="filter-variant"
            accessibilityLabel={filterCount ? `Filter packages, ${filterCount} set` : 'Filter packages'}
            onPress={() => setFilterOpen(true)}
            badge={filterCount}
          />
        }
        {...pull}
      >
        <AppDataTable
          columns={columns}
          hideHeader // Each row's lines (box # / sender / size and destination, date / status) need no titles.
          rows={shown?.data ?? []}
          keyExtractor={(r) => r.id}
          onRowPress={openPackage} // Same as the chevron: Package Details.
          rowAccessibilityLabel={(r) =>
            `${join(', ', r.boxno, r.senderFullName, r.equivalent, r.destination, r.status)}. View package`
          }
          loading={isFetching && !shown}
          stale={!currentData && isFetching && !!data}
          error={error && !isFetching ? errorMessage(error) : null}
          onRetry={refetch}
          emptyText={filterCount ? 'No packages match the filter.' : 'No packages found.'}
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

      <PackageFilterDialog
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

/** Opens Package Details (/packages/123). */
const openPackage = (pkg: PackageListItem) =>
  router.push({ pathname: '/packages/[id]', params: { id: String(pkg.id) } });
