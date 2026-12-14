import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useGetPackageStatusCountQuery } from '@/store/api';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';

/** Home's package counts under the hero, three cards per row. Add a status here to add a card. */
const stats = [
  { status: 'outgoing', label: 'Outgoing', icon: 'truck-fast-outline' },
  { status: 'remaining', label: 'Remaining', icon: 'package-variant' },
];

const COLUMNS = 3;
/** Space between cards (kept small to leave the narrow cards more room). */
const GAP = 10;

export function HomeStats() {
  // Rows of COLUMNS cards; a short last row gets empty space so its cards keep the same width.
  const rows: (typeof stats)[] = [];
  for (let i = 0; i < stats.length; i += COLUMNS) rows.push(stats.slice(i, i + COLUMNS));

  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View key={row.map((stat) => stat.status).join('|')} style={styles.row}>
          {row.map((stat) => (
            <StatCard key={stat.status} {...stat} />
          ))}
          {Array.from({ length: COLUMNS - row.length }, (_, i) => (
            <View key={`empty-${i}`} style={styles.empty} />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * White card: icon tile, label, then the count (GET /package/status/count) in big type, stacked so
 * it fits a third of a phone's width.
 */
function StatCard({ status, label, icon }: { status: string; label: string; icon: string }) {
  const palette = usePalette();
  const compact = useCompactLayout(); // Phones and portrait windows: everything centred.
  const { data, isLoading, isError } = useGetPackageStatusCountQuery(status);
  // "…" while loading, "—" when it couldn't be loaded.
  const shown = isLoading ? '…' : isError || data == null ? '—' : data.toLocaleString('en-US');

  return (
    <View
      style={[styles.card, compact && styles.centered, { backgroundColor: palette.surface, borderColor: palette.border, boxShadow: shadows.card }]}
      accessible
      accessibilityLabel={isLoading ? `${label} loading` : `${label} ${shown}`}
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
        adjustsFontSizeToFit // Phones: a long count shrinks a little rather than being cut off.
        style={[styles.count, compact && styles.centeredText, { color: palette.ink }]}
      >
        {shown}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  empty: { flex: 1 },
  card: { flex: 1, gap: 6, padding: 12, borderRadius: radii.lg, borderWidth: 1 },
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
