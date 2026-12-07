import { StyleSheet } from 'react-native';
import { IconButton, useTheme } from 'react-native-paper';

import { radii, usePalette } from '@/theme';

type Props = {
  icon: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shows a spinner instead of the icon and ignores presses (keeps the blue look). */
  loading?: boolean;
};

/** 50×50 rounded-square blue button, the height of an outlined text field's box (align them with flex-end: the field has 6px of label room above its box). */
export function PrimaryIconButton({ icon, accessibilityLabel, onPress, disabled, loading }: Props) {
  const palette = usePalette();
  const theme = useTheme();
  // Greyed out only when really unavailable; while loading it stays blue with a white spinner.
  const dimmed = disabled && !loading;
  return (
    <IconButton
      mode="contained"
      icon={icon}
      size={22}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled || loading}
      loading={loading}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      // Custom colours would hide Paper's disabled look, so only apply them when enabled.
      containerColor={dimmed ? undefined : palette.primary}
      iconColor={dimmed ? undefined : theme.colors.onPrimary}
      style={styles.button}
    />
  );
}

const styles = StyleSheet.create({
  button: { width: 50, height: 50, borderRadius: radii.sm, margin: 0 },
});
