import { Pressable, StyleSheet } from 'react-native';
import { Icon, Switch, Text } from 'react-native-paper';

import { fontFamilies, radii, usePalette } from '@/theme';

type Props = {
  label: string;
  icon: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

/** Yes / no row styled like a text field; pressing anywhere on it flips the switch. */
export function SwitchField({ label, icon, value, onChange, disabled = false }: Props) {
  const palette = usePalette();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      role="switch"
      aria-checked={value}
      aria-label={label}
      android_ripple={{ color: palette.ripple }}
      style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }, disabled && styles.disabled]}
    >
      <Icon source={icon} size={20} color={palette.muted} />
      <Text variant="bodyLarge" style={[styles.label, { color: palette.ink }]}>
        {label}
      </Text>
      {/* Not focusable on its own: the row is the control. */}
      <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityElementsHidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: radii.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  label: { flex: 1, fontFamily: fontFamilies.medium },
  disabled: { opacity: 0.5 },
});
