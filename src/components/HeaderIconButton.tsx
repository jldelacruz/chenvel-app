import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Icon } from 'react-native-paper';

import { radii, usePalette } from '@/theme';

type Props = {
  icon: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** Number in a small blue badge on the corner (e.g. how many filters are set). Hidden when 0. */
  badge?: number;
  /** Width and height. Default 44 (header); 50 next to a search field, to match its height. */
  size?: number;
};

/**
 * Rounded-square icon button (44×44 by default), the same look as the back button; used for
 * the lists' filter button next to their search button.
 * With a badge it turns light blue, to show that something is switched on.
 */
export function HeaderIconButton({ icon, accessibilityLabel, onPress, badge = 0, size = 44 }: Props) {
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
            width: size,
            height: size,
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
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: { position: 'absolute', top: -6, right: -6 },
});
