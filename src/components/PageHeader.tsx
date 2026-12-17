import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { radii, usePalette } from '@/theme';

type Props = {
  title: string;
  subtitle?: string;
  /** Icon in a light blue tile before the title (same icons as Home's menu cards). */
  icon?: string;
  /** Shown at the right end of the title's row (e.g. a small dropdown). */
  titleRight?: ReactNode;
};

/** Bold page title (28), optionally with an icon tile before it, and a grey subtitle (15) underneath. */
export function PageHeader({ title, subtitle, icon, titleRight }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        {icon ? (
          <View style={[styles.tile, { backgroundColor: palette.tint }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon source={icon} size={24} color={palette.primary} />
          </View>
        ) : null}
        <Text variant="headlineMedium" accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
          {title}
        </Text>
        {titleRight ? <View style={styles.titleRight}>{titleRight}</View> : null}
      </View>
      {subtitle ? (
        <Text variant="bodyLarge" style={{ color: palette.muted }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tile: { width: 44, height: 44, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  title: { flexShrink: 1 },
  titleRight: { marginLeft: 'auto' }, // Long titles wrap beside the icon instead of pushing off screen.
});
