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
 * Home's hero banner: icon and label, then a figure in big white type, on a gradient
 * with soft circles for depth. Sized for half a phone's width (two side by side, see Home), so
 * there's no chevron: like the count cards, the whole card is the button. It fills its row's share. Pressing it opens a page with more.
 */
export function HeroBanner({ icon, label, value, accessibilityLabel, onPress, colors }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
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
            <Icon source={icon} size={16} color={brandColors.on} />
          </View>
          <Text variant="titleSmall" numberOfLines={1} style={styles.label}>
            {label}
          </Text>
        </View>
        <Text
          variant="headlineSmall"
          numberOfLines={1}
          adjustsFontSizeToFit // A long amount shrinks a little rather than being cut off.
          style={styles.amount}
        >
          {value}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: { flex: 1, borderRadius: radii.lg, padding: 14, gap: 10, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  circleLarge: { width: 120, height: 120, top: -50, right: -40 },
  circleSmall: { width: 60, height: 60, bottom: -28, right: 40 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconTile: {
    width: 28,
    height: 28,
    borderRadius: radii.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  label: { flex: 1, color: 'rgba(255,255,255,0.9)' },
  amount: { color: brandColors.on, fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
