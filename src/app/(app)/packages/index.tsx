import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "react-native-paper";

import {
  countPackageFilters,
  defaultPackageListFilter,
  type PackageListFilter,
} from "@/api/packages";
import { AppDataTable } from "@/components/AppDataTable";
import { Screen, useScreenPadding } from "@/components/Screen";
import { packageColumns } from "@/features/packages/packageColumns";
import { PackageDetailsModal } from "@/features/packages/PackageDetailsModal";
import { PackageFilterForm } from "@/features/packages/PackageFilterForm";
import { errorMessage, useGetAllPackagesQuery } from "@/store/api";

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50]; // The first option is the default.

export default function PackagesScreen() {
  const padding = useScreenPadding();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // The package whose details pop-up is open (null = closed).
  const [openId, setOpenId] = useState<number | null>(null);
  // The filter applied to the table, and whether its pop-up is open.
  const [filter, setFilter] = useState<PackageListFilter>(
    defaultPackageListFilter,
  );
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countPackageFilters(filter);

  // Paging happens on the server; each page is cached (see src/store/api.ts).
  const { currentData, data, error, isFetching, refetch } =
    useGetAllPackagesQuery({
      filter,
      start: page * rowsPerPage,
      length: rowsPerPage,
    });
  // While a new page loads, keep showing the previous one (dimmed) instead of an empty table.
  const shown = currentData ?? (isFetching ? data : undefined);

  return (
    <Screen title="Packages" subtitle="All packages." fullWidth>
      <View style={[styles.actions, { paddingHorizontal: padding }]}>
        <Button
          mode={filterCount ? "contained-tonal" : "outlined"}
          icon="filter-variant"
          onPress={() => setFilterOpen(true)}
          accessibilityLabel={
            filterCount ? `Filter, ${filterCount} set` : "Filter"
          }
        >
          {filterCount ? `Filter (${filterCount})` : "Filter"}
        </Button>
        {filterCount > 0 && (
          <Button
            mode="text"
            icon="close"
            onPress={() => {
              setFilter(defaultPackageListFilter);
              setPage(0);
            }}
          >
            Clear
          </Button>
        )}
      </View>

      {/* Mounted only while open, so it starts from the filter that is applied. */}
      {filterOpen && (
        <PackageFilterForm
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
        columns={packageColumns}
        rows={shown?.data ?? []}
        keyExtractor={(r) => r.id}
        loading={isFetching && !shown}
        stale={!currentData && isFetching && !!data}
        error={error && !isFetching ? errorMessage(error) : null}
        onRetry={refetch}
        emptyText={
          filterCount ? "No packages match the filter." : "No packages found."
        }
        onRowPress={(r) => setOpenId(r.id)}
        rowAccessibilityLabel={(r) => `View details of package ${r.boxno}`}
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
      <PackageDetailsModal
        packageId={openId}
        onDismiss={() => setOpenId(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    justifyContent: "flex-start",
    flexWrap: "wrap",
    gap: 8,
  },
  // Nearly full width: a small gap at the sides, smaller than the page padding.
  table: { marginHorizontal: 8 },
});
