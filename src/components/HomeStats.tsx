import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useGetPackageStatusCountQuery } from '@/store/api';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';

/** Home's package counts under the banners, three per row. Add an entry here to add a card. */
type Stat = {
  /** Counted by GET /package/status/count?countStatus=... */
  status: string;
  label: string;
  icon: string;
  /** Count only this month's packages (sends `month`, 1-12). */
  thisMonth?: boolean;
};

const stats: Stat[] = [
  { status: 'outgoing', label: 'Outgoing', icon: 'truck-fast-outline' },
  { status: 'remaining', label: 'Remaining', icon: 'package-variant' },
  { status: 'delivered', label: 'Delivered', icon: 'package-variant-closed-check', thisMonth: true },
];

const COLUMNS = 3;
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
            <CountCard key={stat.label} {...stat} />
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={`empty-${i}`} style={styles.empty} />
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
  return (
    <StatCard
      label={label}
      icon={icon}
      value={display(isError ? null : data, isLoading, (n) => n.toLocaleString('en-US'))}
      loading={isLoading}
      href={{ pathname: '/packages', params: { status: status.toUpperCase() } }}
    />
  );
}

type CardProps = { label: string; icon: string; value: string; loading: boolean; href: Href };

/** White card: icon tile, label, then the value in big type, stacked to fit a third of a phone. */
function StatCard({ label, icon, value, loading, href }: CardProps) {
  const palette = usePalette();
  const compact = useCompactLayout(); // Phones and portrait windows: everything centred.

  return (
    <Pressable
      onPress={() => router.navigate(href)}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${loading ? 'loading' : value}. View packages`}
      android_ripple={{ color: palette.ripple }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        compact && styles.centered,
        {
          backgroundColor: pressed ? palette.tint : palette.surface,
          borderColor: hovered ? palette.primaryLight : palette.border,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: palette.tint }]}>
        <Icon source={icon} size={20} color={palette.primary} />
      </View>
      <Text variant="labelLarge" numberOfLines={1} style={[compact && styles.centeredText, { color: palette.muted }]}>
        {label}
      </Text>
      <Text
        variant="headlineSmall"
        numberOfLines={1}
        adjustsFontSizeToFit // Phones: a long value shrinks a little rather than being cut off.
        style={[styles.count, compact && styles.centeredText, { color: palette.ink }]}
      >
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  empty: { flex: 1 },
  card: { flex: 1, gap: 6, padding: 12, borderRadius: radii.lg, borderWidth: 1, overflow: 'hidden' },
  tile: {
    width: 36,
    height: 36,
    marginBottom: 4,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { alignItems: 'center' },
  centeredText: { textAlign: 'center' },
  count: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
