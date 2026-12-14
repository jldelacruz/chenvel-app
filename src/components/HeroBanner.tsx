import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { brandColors, fontFamilies, radii, shadows } from '@/theme';

type Props = {
  icon: string;
  label: string;
  /** The figure in big type (e.g. "¥731,635", or "…" while loading). */
  value: string;
  /** Read by screen readers instead of label + value (e.g. while loading). */
  accessibilityLabel: string;
  onPress: () => void;
  /** Gradient, light to dark (top left to bottom right). Default: the brand blue. */
  colors?: readonly [string, string];
};

/**
 * Home's hero banner: icon, label and a chevron, then a figure in big white type, on a gradient
 * with soft circles for depth. Pressing it opens a page with more.
 */
export function HeroBanner({ icon, label, value, accessibilityLabel, onPress, colors }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <LinearGradient
        colors={colors ?? [brandColors.from, brandColors.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { boxShadow: shadows.card }]}
      >
        {/* Soft circles in the corner, for depth. */}
        <View style={[styles.circle, styles.circleLarge]} />
        <View style={[styles.circle, styles.circleSmall]} />

        <View style={styles.labelRow}>
          <View style={styles.iconTile}>
            <Icon source={icon} size={20} color={brandColors.on} />
          </View>
          <Text variant="titleMedium" style={styles.label}>
            {label}
          </Text>
          <View style={styles.chevron}>
            <Icon source="chevron-right" size={22} color={brandColors.on} />
          </View>
        </View>
        <Text variant="displaySmall" style={styles.amount}>
          {value}
        </Text>
      </LinearGradient>
    </Pressable>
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
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  chevron: { marginLeft: 'auto' },
  label: { color: 'rgba(255,255,255,0.9)' },
  amount: { color: brandColors.on, fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
