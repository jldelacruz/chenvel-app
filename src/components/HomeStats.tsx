import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { defaultPackagesFilter, toPackageListFilter } from '@/api/packages';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useGetAllPackagesQuery, useGetPackageStatusCountQuery } from '@/store/api';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';

/** Home's package counts under the banners, four per row. Add an entry here to add a card. */
type Stat = {
  /** Counted by GET /package/status/count?countStatus=... (lower case), or see `fromList`. */
  status: string;
  label: string;
  icon: string;
  /** Count only this month's packages (sends `month`, 1-12). */
  thisMonth?: boolean;
  /**
   * Count with the Packages list's own query instead (its `total` for this status), for statuses
   * the count endpoint doesn't know: it answers "with dr" with its count of everything.
   */
  fromList?: boolean;
};

const stats: Stat[] = [
  { status: 'with dr', label: 'With DR', icon: 'file-document-outline', fromList: true },
  { status: 'outgoing', label: 'Outgoing', icon: 'truck-fast-outline' },
  { status: 'remaining', label: 'Remaining', icon: 'package-variant' },
  { status: 'delivered', label: 'Delivered', icon: 'package-variant-closed-check', thisMonth: true },
];

const COLUMNS = 4;
/** Space between cards (kept small to leave the narrow cards more room). */
const GAP = 10;

export function HomeStats() {
  // Rows of COLUMNS cards; a short last row gets empty space so its cards keep the same width.
  const rows: Stat[][] = [];
  for (let i = 0; i < stats.length; i += COLUMNS) rows.push(stats.slice(i, i + COLUMNS));

  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View key={row.map((stat) => stat.label).join('|')} style={styles.row}>
          {row.map((stat) => (
            <View key={stat.label} style={styles.cell}>
              {stat.fromList ? <ListCountCard {...stat} /> : <CountCard {...stat} />}
            </View>
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={`empty-${i}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** "…" while loading, "—" when it couldn't be loaded. */
const display = (value: number | null | undefined, loading: boolean, format: (n: number) => string) =>
  loading ? '…' : value == null ? '—' : format(value);

/** A package count; pressing it opens Packages showing that status (e.g. OUTGOING). */
function CountCard({ status, label, icon, thisMonth }: Stat) {
  const month = thisMonth ? new Date().getMonth() + 1 : undefined; // getMonth() is 0-11.
  const { data, isLoading, isError } = useGetPackageStatusCountQuery(
    month ? { countStatus: status, month } : { countStatus: status },
  );
  return <CountResult status={status} label={label} icon={icon} count={isError ? null : data} loading={isLoading} />;
}

/** A package count from the Packages list's query (one row is enough: its `total` is the count). */
function ListCountCard({ status, label, icon }: Stat) {
  const { data, isLoading, isError } = useGetAllPackagesQuery({
    filter: toPackageListFilter({ ...defaultPackagesFilter, status: status.toUpperCase() }),
    start: 0,
    length: 1,
  });
  return <CountResult status={status} label={label} icon={icon} count={isError ? null : data?.total} loading={isLoading} />;
}

type ResultProps = { status: string; label: string; icon: string; count: number | null | undefined; loading: boolean };

/** The count's card: pressing it opens Packages showing that status. */
function CountResult({ status, label, icon, count, loading }: ResultProps) {
  const value = display(count, loading, (n) => n.toLocaleString('en-US'));
  return (
    <StatCard
      dense // Four to a row.
      label={label}
      icon={icon}
      value={value}
      accessibilityLabel={`${label} ${loading ? 'loading' : value}. View packages`}
      onPress={() => router.navigate({ pathname: '/packages', params: { status: status.toUpperCase() } })}
    />
  );
}

type CardProps = {
  label: string;
  icon: string;
  /** Big number under the label; leave out for a plain card (e.g. Home's Menus). */
  value?: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Smaller padding, icon and type, to fit a quarter of a phone (Home's counts). */
  dense?: boolean;
};

/**
 * White card: icon tile, label, then the value (if any) in big type, stacked to fit a third of a
 * phone (a quarter when `dense`). Also used by HomeMenus.
 */
export function StatCard({ label, icon, value, accessibilityLabel, onPress, dense = false }: CardProps) {
  const palette = usePalette();
  const compact = useCompactLayout(); // Phones and portrait windows: everything centred.

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: palette.ripple }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        dense && styles.cardDense,
        compact && styles.centered,
        {
          backgroundColor: pressed ? palette.tint : palette.surface,
          borderColor: hovered ? palette.primaryLight : palette.border,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={[styles.tile, dense && styles.tileDense, { backgroundColor: palette.tint }]}>
        <Icon source={icon} size={dense ? 16 : 20} color={palette.primary} />
      </View>
      <Text
        variant={value === undefined ? 'titleSmall' : dense ? 'labelSmall' : 'labelLarge'}
        numberOfLines={1}
        adjustsFontSizeToFit={dense} // Phones: "Remaining" shrinks a little rather than being cut off.
        style={[compact && styles.centeredText, { color: value === undefined ? palette.ink : palette.muted }]}
      >
        {label}
      </Text>
      {value !== undefined ? (
        <Text
          variant={dense ? 'titleLarge' : 'headlineSmall'}
          numberOfLines={1}
          adjustsFontSizeToFit // Phones: a long value shrinks a little rather than being cut off.
          style={[styles.count, compact && styles.centeredText, { color: palette.ink }]}
        >
          {value}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  // Equal columns: the card sits inside, so its padding can't make it wider than an empty cell.
  cell: { flex: 1 },
  card: { flex: 1, gap: 6, padding: 12, borderRadius: radii.lg, borderWidth: 1, overflow: 'hidden' },
  cardDense: { gap: 4, paddingHorizontal: 4, paddingVertical: 10, borderRadius: radii.sm },
  tile: {
    width: 36,
    height: 36,
    marginBottom: 4,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileDense: { width: 30, height: 30, marginBottom: 2, borderRadius: radii.tile },
  centered: { alignItems: 'center' },
  centeredText: { textAlign: 'center' },
  count: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
