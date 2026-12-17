import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { Screen } from '@/components/Screen';
import { useUnpaidTotal, type UnpaidPart } from '@/features/packages/useUnpaidTotal';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

/** Each status's icon on its card. */
const STATUS_ICONS: Record<string, string> = {
  'WITH DR': 'file-document-outline',
  REMAINING: 'package-variant',
  OUTGOING: 'truck-fast-outline',
  DELIVERED: 'package-variant-closed-check',
};

/** "…" while loading, "—" when it couldn't be loaded. */
const money = (amount: number | null, loading: boolean) => (loading ? '…' : amount == null ? '—' : formatMoney(amount));

/**
 * Unpaid (opened from the banner on Home): the user's unpaid total, and the unpaid total of each
 * status it is made of (see useUnpaidTotal). Pull down to reload.
 */
export default function UnpaidScreen() {
  const palette = usePalette();
  const unpaid = useUnpaidTotal();
  const pull = usePullToRefresh(unpaid.refetch);

  return (
    <Screen
      icon="cash-clock"
      title="Unpaid"
      subtitle="What is still unpaid, by package status."
      wide // Same width as Home on web / landscape.
      {...pull}
    >
      <View style={styles.total} accessibilityLiveRegion="polite">
        <Text variant="bodyLarge" style={{ color: palette.muted }}>
          Total Unpaid
        </Text>
        <Text variant="displaySmall" style={[styles.totalAmount, { color: palette.error }]}>
          {money(unpaid.total, unpaid.loading)}
        </Text>
      </View>

      {unpaid.parts.map((part) => (
        <StatusCard key={part.status} part={part} />
      ))}

      {unpaid.failed && !unpaid.loading ? (
        <Text variant="bodySmall" style={{ color: palette.error }}>
          Some of the amounts couldn’t be loaded. Pull down to try again.
        </Text>
      ) : null}
    </Screen>
  );
}

/**
 * White card: the status's icon and name on the left, its unpaid amount on the right. Pressing it
 * opens Packages showing that status's unpaid packages.
 */
function StatusCard({ part }: { part: UnpaidPart }) {
  const palette = usePalette();
  const shown = money(part.amount, part.loading);
  return (
    <Pressable
      onPress={() => router.navigate({ pathname: '/packages', params: { status: part.status, paymentStatus: 'UNPAID' } })}
      accessibilityRole="button"
      accessibilityLabel={`${part.status} unpaid ${part.loading ? 'loading' : shown}. View packages`}
      android_ripple={{ color: palette.ripple }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        {
          backgroundColor: pressed ? palette.tint : palette.surface,
          borderColor: hovered ? palette.primaryLight : palette.border,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: palette.tint }]}>
        <Icon source={STATUS_ICONS[part.status] ?? 'package-variant'} size={22} color={palette.primary} />
      </View>
      <View style={styles.cardText}>
        <Text variant="titleMedium" style={{ color: palette.ink }}>
          {part.status}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.muted }}>
          Unpaid
        </Text>
      </View>
      <Text variant="titleLarge" style={[styles.cardAmount, { color: palette.ink }]}>
        {shown}
      </Text>
      <Icon source="chevron-right" size={22} color={palette.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  total: { gap: 4, paddingVertical: 8 },
  totalAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tile: { width: 44, height: 44, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1 },
  cardAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
