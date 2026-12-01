import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from 'react-native-paper';

import { shadows } from '@/theme';

type Props = {
  onPress: () => void;
  disabled?: boolean;
  /** Shows a spinner in the button (and ignores presses). */
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Full-width, tall main action button for the bottom of a screen (e.g. "Apply Payment"). */
export function BlockButton({ onPress, disabled = false, loading = false, style, children }: Props) {
  const enabled = !disabled && !loading;
  return (
    <Button
      mode="contained"
      onPress={onPress}
      loading={loading}
      disabled={disabled || loading}
      style={[styles.button, enabled && { boxShadow: shadows.button }, style]}
      contentStyle={styles.content}
      labelStyle={styles.label}
    >
      {children}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 12 },
  content: { height: 52 },
  label: { fontSize: 16 },
});
