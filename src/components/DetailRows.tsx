import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Panel } from '@/components/Panel';
import { fontFamilies, spacing, usePalette } from '@/theme';

/** One "Label ...... value" line. Text values are right-aligned; a badge or other element is too. */
export type DetailRow = [label: string, value: ReactNode];

/** Shown for an empty value (null, undefined, blank text). */
const EMPTY = '-';

const isEmpty = (value: ReactNode) =>
  value === null || value === undefined || value === false || (typeof value === 'string' && !value.trim());

/**
 * Card listing a record's details, one "label / value" line each, with dividers between them.
 * Every line is shown; empty values show as "-".
 */
export function DetailRows({ rows }: { rows: DetailRow[] }) {
  const palette = usePalette();
  if (rows.length === 0) return null;

  return (
    <Panel>
      {rows.map(([label, raw], i) => {
        const value = isEmpty(raw) ? EMPTY : raw;
        return (
          <View key={label} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: palette.border }]}>
            <Text variant="bodyMedium" style={[styles.label, { color: palette.muted }]}>
              {label}
            </Text>
            <View style={styles.value}>
              {typeof value === 'string' || typeof value === 'number' ? (
                <Text variant="bodyMedium" style={[styles.valueText, { color: palette.ink }]} selectable>
                  {value}
                </Text>
              ) : (
                value
              )}
            </View>
          </View>
        );
      })}
    </Panel>
  );
}

/** A titled card of details (e.g. "Client"). Empty values show as "-". */
export function DetailSection({ title, rows }: { title: string; rows: DetailRow[] }) {
  const palette = usePalette();
  if (rows.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
        {title}
      </Text>
      <DetailRows rows={rows} />
    </View>
  );
}

/** For a StatusBadge used as a value: keeps it right-aligned like the text values. */
export const detailBadgeStyle = { alignSelf: 'flex-end' } as const;

const styles = StyleSheet.create({
  section: { gap: spacing.compactCard, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 12 },
  label: { width: 130 }, // Fits "Pasabay Payable" on one line.
  value: { flex: 1, alignItems: 'flex-end' },
  valueText: { fontFamily: fontFamilies.medium, textAlign: 'right' },
});
