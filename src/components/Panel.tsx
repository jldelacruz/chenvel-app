import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radii, usePalette } from '@/theme';

/** White card with a 1px border and rounded corners (no shadow: the border does the separating). */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  return (
    <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.border }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radii.sm, borderWidth: 1, overflow: 'hidden' },
});
