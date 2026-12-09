import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Icon } from 'react-native-paper';

import { radii, usePalette } from '@/theme';

type Props = {
  icon: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Number in a small blue badge on the corner (e.g. how many filters are set). Hidden when 0. */
  badge?: number;
};

/**
 * 44×44 rounded-square button for a Screen's `headerRight`, the same look as the back button.
 * With a badge it turns light blue, to show that something is switched on.
 */
export function HeaderIconButton({ icon, accessibilityLabel, onPress, badge = 0 }: Props) {
  const palette = usePalette();
  const active = badge > 0;
  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={6}
        android_ripple={{ color: palette.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: pressed || active ? palette.tint : palette.surface,
            borderColor: active ? palette.primary : palette.border,
          },
        ]}
      >
        <Icon source={icon} size={22} color={active ? palette.primary : palette.ink} />
      </Pressable>
      {/* Outside the Pressable, which clips its content (for the ripple). */}
      <Badge visible={active} size={18} style={[styles.badge, { backgroundColor: palette.primary }]}>
        {badge}
      </Badge>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: { position: 'absolute', top: -6, right: -6 },
});
