import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';

import type { DataTableColumn } from '@/components/AppDataTable';
import { usePalette } from '@/theme';

/**
 * Last column of a list row (Pickups, Orders, Packages): a chevron button that opens the row's
 * record, same as tapping the row. `label` is what screen readers say, e.g. "Open pickup 123".
 */
export function chevronColumn<T>(onOpen: (row: T) => void, label: (row: T) => string): DataTableColumn<T> {
  return {
    key: 'open',
    title: '',
    flex: 0,
    style: chevronColumnStyle,
    render: (row) => <OpenButton onPress={() => onOpen(row)} label={label(row)} />,
  };
}

function OpenButton({ onPress, label }: { onPress: () => void; label: string }) {
  const palette = usePalette();
  return (
    <View style={styles.cell}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={10}
        style={({ pressed }) => [
          styles.button,
          // Light blue circle; the thin darker edge keeps it visible on light blue (highlighted) rows.
          { backgroundColor: palette.tint, borderColor: palette.infoBg },
          pressed && { opacity: 0.5 },
        ]}
      >
        <Icon source="chevron-right" size={22} color={palette.primary} />
      </Pressable>
    </View>
  );
}

// Exactly 52 wide: min/max width so neither the table's default `flex` nor the other columns can
// stretch or squeeze it. Its 16px reach into the row padding puts the chevron mid-way between
// the content and the card edge.
// Shared with the Payments rows (PaymentRow), so every table's chevron column is the same width.
export const chevronColumnStyle = StyleSheet.create({
  column: {
    width: 52,
    minWidth: 52,
    maxWidth: 52,
    flexShrink: 0,
    marginRight: -16,
    paddingLeft: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
}).column;

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
