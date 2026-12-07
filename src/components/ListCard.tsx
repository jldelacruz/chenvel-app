import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { radii, usePalette } from '@/theme';

type Props = {
  icon: string;
  title: string;
  /** Optional grey line(s) under the title. */
  subtitle?: string;
  /** Lines the subtitle may take (break it with a "\n"). Default 1. */
  subtitleLines?: number;
  /** Optional status badge (see StatusBadge) under the text. */
  badge?: ReactNode;
  /**
   * What goes on the right. Default: a chevron when the card can be pressed, nothing otherwise.
   * Pass e.g. an amount to show that instead.
   */
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** Compact white card: blue icon tile, title, optional grey line and badge, and a chevron. */
export function ListCard({
  icon,
  title,
  subtitle,
  subtitleLines = 1,
  badge,
  trailing,
  onPress,
  accessibilityLabel,
}: Props) {
  const palette = usePalette();
  const right =
    trailing ?? (onPress ? <Icon source="chevron-right" size={20} color={palette.muted} /> : null);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      android_ripple={onPress ? { color: palette.ripple } : undefined}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed && onPress ? palette.tint : palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: palette.tint }]}>
        <Icon source={icon} size={20} color={palette.primary} />
      </View>
      <View style={styles.text}>
        <Text variant="titleSmall" numberOfLines={1} style={{ color: palette.ink }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodySmall" numberOfLines={subtitleLines} style={{ color: palette.muted }}>
            {subtitle}
          </Text>
        ) : null}
        {badge ? <View style={styles.badge}>{badge}</View> : null}
      </View>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radii.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tile: { width: 38, height: 38, borderRadius: radii.tile, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  badge: { flexDirection: 'row', marginTop: 4 },
});
