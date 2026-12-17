import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from 'react-native-paper';

import {
  countPackagesFilters,
  defaultPackagesFilter,
  packageSearchByFor,
  PACKAGE_PAYMENT_STATUSES,
  PACKAGE_STATUSES,
  toPackageListFilter,
  type PackageListItem,
} from '@/api/packages';
import { AppDataTable } from '@/components/AppDataTable';
import { HeaderIconButton } from '@/components/HeaderIconButton';
import { InlineSelect } from '@/components/InlineSelect';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { Screen } from '@/components/Screen';
import { useFieldContentStyle } from '@/components/TextField';
import { packageColumns } from '@/features/packages/packageColumns';
import { PackageFilterDialog } from '@/features/packages/PackageFilterDialog';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { errorMessage, useGetAllPackagesQuery } from '@/store/api';
import { usePalette } from '@/theme';
import { join } from '@/utils/format';

/** The status dropdown beside the title: ALL, then the filter pop-up's statuses. */
const STATUS_OPTIONS = [{ value: '', label: 'ALL' }, ...PACKAGE_STATUSES.map((s) => ({ value: s, label: s }))];

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50]; // The first option is the default.

export default function PackagesScreen() {
  const fieldContent = useFieldContentStyle(); // Input text: 15px, smaller on narrow phones.
  const palette = usePalette();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
  // Set in the filter pop-up (the button at the top right); filtering happens on the server.
  // Opened from a Home or Unpaid card (/packages?status=OUTGOING, ?paymentStatus=UNPAID, or both):
  // show those.
  // A later card press changes the params on this same screen, so follow them (adjusting state
  // while rendering, the React way to react to a changed prop).
  const params = useLocalSearchParams<{ status?: string; paymentStatus?: string }>();
  const linked = {
    status: PACKAGE_STATUSES.includes(params.status ?? '') ? (params.status as string) : '',
    paymentStatus: PACKAGE_PAYMENT_STATUSES.some((o) => o.value === params.paymentStatus)
      ? (params.paymentStatus as string)
      : '',
  };
  const linkKey = `${linked.status}|${linked.paymentStatus}`;
  const [filter, setFilter] = useState(() => ({ ...defaultPackagesFilter, ...linked }));
  const [seenLinkKey, setSeenLinkKey] = useState(linkKey);
  if (linkKey !== seenLinkKey) {
    setSeenLinkKey(linkKey);
    if (linked.status || linked.paymentStatus) {
      setFilter((f) => ({ ...f, ...linked })); // A card sets both (the other one back to all).
      setPage(0);
    }
  }
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = countPackagesFilters(filter);
  // The search bar: box, tracking or phone number; Search By is worked out from what is typed.
  const [searchText, setSearchText] = useState('');

  const search = (text = searchText) => {
    const value = text.trim();
    setFilter((f) => ({ ...f, searchBy: value ? packageSearchByFor(value) : '', searchValue: value }));
    setPage(0);
  };

  const clearSearch = () => {
    setSearchText('');
    search('');
  };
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
        {/* Same search bar as Payments. */}
        <View style={styles.searchRow}>
          <TextInput
            style={[styles.searchInput, { backgroundColor: palette.surface }]}
            contentStyle={fieldContent}
            mode="outlined"
            outlineColor={palette.border}
            label="Search packages"
            placeholder="Name, box, tracking or phone"
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => search()}
            returnKeyType="search"
            autoCapitalize="characters"
            autoCorrect={false}
            left={<TextInput.Icon icon="magnify" color={palette.muted} size={20} />}
            right={
              searchText ? (
                <TextInput.Icon icon="close" color={palette.muted} accessibilityLabel="Clear search" onPress={clearSearch} />
              ) : undefined
            }
          />
          <PrimaryIconButton icon="magnify" accessibilityLabel="Search" onPress={() => search()} />
          {/* Opens the filter pop-up; the badge counts the filters that are set. */}
          <HeaderIconButton
            icon="filter-variant"
            accessibilityLabel={filterCount ? `Filter packages, ${filterCount} set` : 'Filter packages'}
            onPress={() => setFilterOpen(true)}
            badge={filterCount}
            size={50} // Same height as the search field.
          />
        </View>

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
          emptyText={
            filter.searchValue
              ? `No packages found for ${filter.searchBy.toLowerCase()} ${filter.searchValue}.`
              : filterCount
                ? 'No packages match the filter.'
                : 'No packages found.'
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

      <PackageFilterDialog
        visible={filterOpen}
        filter={filter}
        onApply={(next) => {
          // The pop-up has no search fields: keep the search bar's search (Reset included).
          setFilter({ ...next, searchBy: filter.searchBy, searchValue: filter.searchValue });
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

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  searchInput: { flex: 1 },
});
