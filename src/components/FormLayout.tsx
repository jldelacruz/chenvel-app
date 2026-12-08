import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { fontFamilies, radii, spacing, usePalette } from '@/theme';

/**
 * Building blocks of the full-screen forms (pickup, order): phone / portrait first, one column of
 * fields under section headings.
 */

/** A group of fields with a heading. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const palette = usePalette();
  return (
    <View style={styles.section}>
      <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Two short fields side by side, equal width (also on phones). */
export function FormRow({ children }: { children: ReactNode }) {
  return (
    <View style={styles.row}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={styles.cell}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Coloured message box: tinted background with darker text of the same hue (like the status badges). */
export function FormBanner({ tone, children }: { tone: 'warning' | 'error'; children: ReactNode }) {
  const palette = usePalette();
  const theme = useTheme();
  const colours =
    tone === 'warning'
      ? { backgroundColor: palette.warningBg, color: palette.warning }
      : { backgroundColor: theme.colors.errorContainer, color: theme.colors.onErrorContainer };
  return (
    <View style={[styles.banner, { backgroundColor: colours.backgroundColor }]} accessibilityRole="alert">
      <Text variant="bodyMedium" style={[styles.bannerText, { color: colours.color }]}>
        {children}
      </Text>
    </View>
  );
}

/** Error or success message above a form's save button. */
export function FormNotice({ notice }: { notice: { type: 'success' | 'error'; text: string } | null }) {
  const theme = useTheme();
  if (!notice) return null;
  return (
    <Text
      variant="bodyMedium"
      accessibilityRole="alert"
      style={[styles.notice, { color: notice.type === 'error' ? theme.colors.error : theme.colors.primary }]}
    >
      {notice.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.field, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  cell: { flex: 1 },
  banner: { borderRadius: radii.sm, padding: 12 },
  bannerText: { fontFamily: fontFamilies.medium },
  notice: { textAlign: 'center' },
});
