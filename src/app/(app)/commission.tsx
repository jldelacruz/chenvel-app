import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { Screen } from '@/components/Screen';
import {
  commissionText,
  INCLUDE_EMPTY_BOX_COMMISSION,
  useCommission,
  type CommissionPart,
} from '@/features/commission/useCommission';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

/**
 * Commission (opened from the hero on Home): the total, and the two parts it is made of, from
 * packages and from empty-box orders. Pull down to reload.
 */
export default function CommissionScreen() {
  const palette = usePalette();
  const commission = useCommission();
  const pull = usePullToRefresh(commission.refetch);

  return (
    <Screen
      icon="hand-coin-outline"
      title="Commission"
      subtitle={
        INCLUDE_EMPTY_BOX_COMMISSION ? 'Your commission from packages and empty box orders.' : 'Your commission from packages.'
      }
      wide // Same width as Home on web / landscape.
      {...pull}
    >
      <View style={styles.total} accessibilityLiveRegion="polite">
        <Text variant="bodyLarge" style={{ color: palette.muted }}>
          Total Commission
        </Text>
        <Text variant="displaySmall" style={[styles.totalAmount, { color: palette.primary }]}>
          {commissionText(commission.total, commission.loading, formatMoney)}
        </Text>
      </View>

      <PartCard icon="package-variant-closed" label="Packages" part={commission.packages} />
      {INCLUDE_EMPTY_BOX_COMMISSION ? (
        <PartCard icon="cart-outline" label="Empty Boxes" part={commission.emptyBoxes} />
      ) : null}

      {commission.failed && !commission.loading ? (
        <Text variant="bodySmall" style={{ color: palette.error }}>
          Some of the commission couldn’t be loaded. Pull down to try again.
        </Text>
      ) : null}
    </Screen>
  );
}

/** White card: icon tile and label on the left, the part's amount on the right. */
function PartCard({ icon, label, part }: { icon: string; label: string; part: CommissionPart }) {
  const palette = usePalette();
  const shown = commissionText(part.amount, part.loading, formatMoney);
  return (
    <View
      style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border, boxShadow: shadows.card }]}
      accessible
      accessibilityLabel={`${label} commission ${part.loading ? 'loading' : shown}`}
    >
      <View style={[styles.tile, { backgroundColor: palette.tint }]}>
        <Icon source={icon} size={22} color={palette.primary} />
      </View>
      <View style={styles.cardText}>
        <Text variant="titleMedium" style={{ color: palette.ink }}>
          {label}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.muted }}>
          Commission
        </Text>
      </View>
      <Text variant="titleLarge" style={[styles.cardAmount, { color: palette.ink }]}>
        {shown}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  total: { gap: 4, paddingVertical: 8 },
  totalAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radii.lg, borderWidth: 1 },
  tile: { width: 44, height: 44, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1 },
  cardAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
