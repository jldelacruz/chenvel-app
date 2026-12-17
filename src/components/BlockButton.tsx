import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button, Icon } from 'react-native-paper';

import { fontFamilies, radii, shadows, useFontScale } from '@/theme';

type Props = {
  onPress: () => void;
  disabled?: boolean;
  /** Shows a spinner in the button (and ignores presses). */
  loading?: boolean;
  /** Optional 22px icon, e.g. "arrow-right" or "check". */
  icon?: string;
  /** Which side the icon goes. Default right. */
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Main action button: full width, 56 tall, solid blue with a soft blue glow. */
export function BlockButton({
  onPress,
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'right',
  style,
  children,
}: Props) {
  const enabled = !disabled && !loading;
  const scale = useFontScale(); // Smaller label on narrow phones, like the rest of the text.
  return (
    <Button
      mode="contained"
      onPress={onPress}
      loading={loading}
      // Paper draws button icons at 18px; the design wants 22.
      icon={loading || !icon ? undefined : ({ color }) => <Icon source={icon} size={22} color={color} />}
      disabled={disabled || loading}
      style={[styles.button, enabled && { boxShadow: shadows.button }, style]}
      contentStyle={[styles.content, iconPosition === 'right' && styles.iconRight]}
      labelStyle={[styles.label, { fontSize: 16 * scale, lineHeight: Math.round(22 * scale) }]}
    >
      {children}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: radii.md },
  content: { height: 56 },
  iconRight: { flexDirection: 'row-reverse' },
  label: { fontFamily: fontFamilies.semibold, letterSpacing: 0 }, // 16 / 22, times the font scale.
});
