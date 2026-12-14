import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { skipToken } from '@reduxjs/toolkit/query';

import { useAppSelector } from '@/store';
import { useGetCommissionTotalQuery } from '@/store/api';
import { brandColors, fontFamilies, radii, shadows } from '@/theme';
import { formatMoney } from '@/utils/format';

/**
 * Home's hero banner: the company's commission in big type on the brand gradient
 * (GET /commission/package/filter/count with the signed-in user's companyId).
 */
export function CommissionHero() {
  const companyId = useAppSelector((state) => state.auth.session?.user.companyId);
  const { data, isLoading, isError } = useGetCommissionTotalQuery(companyId ?? skipToken);
  // "…" while loading, "—" when it couldn't be loaded.
  const shown = isLoading ? '…' : isError || data == null ? '—' : formatMoney(data);

  return (
    <LinearGradient
      colors={[brandColors.from, brandColors.to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { boxShadow: shadows.card }]}
    >
      {/* Soft circles in the corner, for depth. */}
      <View style={[styles.circle, styles.circleLarge]} />
      <View style={[styles.circle, styles.circleSmall]} />

      <View style={styles.labelRow}>
        <View style={styles.iconTile}>
          <Icon source="hand-coin-outline" size={20} color={brandColors.on} />
        </View>
        <Text variant="titleMedium" style={styles.label}>
          Commission
        </Text>
      </View>
      <Text
        variant="displaySmall"
        style={styles.amount}
        accessibilityLabel={isLoading ? 'Commission loading' : `Commission ${shown}`}
      >
        {shown}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radii.lg, padding: 20, gap: 12, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  circleLarge: { width: 180, height: 180, top: -70, right: -50 },
  circleSmall: { width: 90, height: 90, bottom: -40, right: 70 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  label: { color: 'rgba(255,255,255,0.9)' },
  amount: { color: brandColors.on, fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
