import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { StatusBadge } from '@/components/StatusBadge';
import { fontFamilies, usePalette } from '@/theme';
import { boxSizeNames, formatDate } from '@/utils/format';

/** A grey line under the title; `label` is what screen readers say instead of the text. */
export type CellLine = { text: string; label?: string };

/**
 * First cell of a list row (Pickups, Orders): a semibold title (e.g. tracking or order number)
 * with grey lines under it. Empty lines are left out.
 */
export function TitleCell({ title, lines }: { title: string | null | undefined; lines: CellLine[] }) {
  const palette = usePalette();
  return (
    <View style={styles.stack}>
      <Text variant="bodyMedium" numberOfLines={1} style={[styles.title, { color: palette.ink }]}>
        {title || '-'}
      </Text>
      {lines
        .filter((line) => line.text)
        .map((line, i) => (
          <Text
            key={i}
            variant="bodySmall"
            numberOfLines={1}
            style={{ color: palette.muted }}
            accessibilityLabel={line.label}
          >
            {line.text}
          </Text>
        ))}
    </View>
  );
}

/**
 * Box counts line: "REG 2 · HLF 1" when `short` (phones / portrait), "REGULAR 2 · HALF 1" otherwise,
 * with a spoken label ("Regular 2, half 1"). Missing counts show as 0.
 */
export const boxCountsLine = (
  regular: number | null | undefined,
  half: number | null | undefined,
  short: boolean,
): CellLine => {
  const names = boxSizeNames(short);
  return {
    text: `${names.regular} ${regular ?? 0} · ${names.half} ${half ?? 0}`,
    label: `Regular ${regular ?? 0}, half ${half ?? 0}`,
  };
};

/**
 * Right-aligned cell: a date (MM/dd/yyyy), with a status badge under it when there is a status.
 * Without a date, just the badge.
 */
export function DateStatusCell({ date, status }: { date?: string | null; status?: string | null }) {
  const palette = usePalette();
  return (
    <View style={[styles.stack, styles.right]}>
      {date ? (
        <Text variant="bodyMedium" numberOfLines={1} style={[styles.rightText, { color: palette.ink }]}>
          {formatDate(date)}
        </Text>
      ) : null}
      {status ? <StatusBadge status={status} style={styles.rightBadge} /> : null}
    </View>
  );
}

/**
 * Style for the column holding a DateStatusCell: starts it at the top of the row (cells are centred
 * by default), so its date lines up with the first cell's title and its status with the line under it.
 */
export const topAlignedColumn = { alignItems: 'flex-start' } as const;

const styles = StyleSheet.create({
  stack: { gap: 4 },
  title: { fontFamily: fontFamilies.semibold },
  right: { alignItems: 'flex-end' },
  rightText: { textAlign: 'right' },
  rightBadge: { alignSelf: 'flex-end' },
});
