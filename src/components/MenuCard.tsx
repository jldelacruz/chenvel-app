import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { radii, shadows, usePalette } from '@/theme';

type Props = {
  icon: string;
  title: string;
  description: string;
  onPress: () => void;
};

/** Large Home menu card: big blue icon tile, title, grey description and a chevron. */
export function MenuCard({ icon, title, description, onPress }: Props) {
  const palette = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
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
        <Icon source={icon} size={28} color={palette.primary} />
      </View>
      <View style={styles.text}>
        <Text variant="titleLarge" numberOfLines={1} style={{ color: palette.ink }}>
          {title}
        </Text>
        <Text variant="bodyMedium" numberOfLines={2} style={{ color: palette.muted }}>
          {description}
        </Text>
      </View>
      <Icon source="chevron-right" size={24} color={palette.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tile: { width: 56, height: 56, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
});
