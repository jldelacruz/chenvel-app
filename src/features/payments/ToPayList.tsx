import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Divider, IconButton, Text, useTheme } from 'react-native-paper';

import type { ToPayItem } from '@/api/packages';
import { Panel } from '@/components/Panel';
import { SwipeToDeleteRow } from '@/components/SwipeToDeleteRow';
import { fontFamilies } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';
import { parcelNumberKind, parcelNumberLabel } from '@/utils/parcelNumber';

/** The list shows this many rows; any more scroll inside the list. */
const VISIBLE_ROWS = 5;

/** Payor names are cut to this many characters, then "...". */
const MAX_NAME_LENGTH = 18;

/** From this window width up (desktop / tablet), rows get a visible Delete button instead of swipe. */
const WIDE_LAYOUT = 768;

/** True when rows show a Delete button; otherwise rows are swiped left to delete. */
export function useDeleteButtons() {
  return useWindowDimensions().width >= WIDE_LAYOUT;
}

type Props = {
  items: ToPayItem[];
  onRemove: (item: ToPayItem) => void;
};

/** Apply Payment's "To Pay" list, in a card. Rows are deleted by swiping, or with a button on wide screens. */
export function ToPayList({ items, onRemove }: Props) {
  const theme = useTheme();
  const deleteButtons = useDeleteButtons();
  // Measured row heights (by id), used to size the list to exactly VISIBLE_ROWS rows.
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({});

  // Height of the first VISIBLE_ROWS rows once they have been measured; until then, no limit.
  const firstRows = items.slice(0, VISIBLE_ROWS);
  const maxHeight =
    items.length > VISIBLE_ROWS && firstRows.every((item) => rowHeights[item.id])
      ? firstRows.reduce((sum, item) => sum + rowHeights[item.id], 0)
      : undefined;

  if (items.length === 0) {
    return (
      <Panel>
        <Text variant="bodyMedium" style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>
          Nothing to pay.
        </Text>
      </Panel>
    );
  }

  return (
    <Panel>
      {/* Its own scroll area, so a long list scrolls inside the card instead of pushing the
          Apply Payment button down. nestedScrollEnabled lets it scroll inside the page on Android. */}
      <ScrollView style={{ maxHeight }} nestedScrollEnabled>
        {items.map((item, i) => (
          <View
            key={item.id}
            onLayout={(e) => {
              const height = e.nativeEvent.layout.height;
              setRowHeights((prev) => (prev[item.id] === height ? prev : { ...prev, [item.id]: height }));
            }}
          >
            {i > 0 && <Divider />}
            {deleteButtons ? (
              // Wide screens (usually a mouse): a Delete button on the row instead of swiping.
              <View style={[styles.row, styles.rowWide]}>
                <RowContent item={item} />
                <IconButton
                  icon="trash-can-outline"
                  iconColor={theme.colors.error}
                  size={20}
                  style={styles.deleteButton}
                  accessibilityLabel={`Delete ${item.fullName}`}
                  onPress={() => onRemove(item)}
                />
              </View>
            ) : (
              <SwipeToDeleteRow onDelete={() => onRemove(item)} deleteLabel={`Delete ${item.fullName}`}>
                <View style={styles.row}>
                  <RowContent item={item} />
                </View>
              </SwipeToDeleteRow>
            )}
          </View>
        ))}
      </ScrollView>
    </Panel>
  );
}

/** Name with box/tracking number underneath, and the amount on the right. */
function RowContent({ item }: { item: ToPayItem }) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.rowText}>
        <Text variant="bodyLarge" numberOfLines={1} style={styles.name} accessibilityLabel={item.fullName}>
          {truncate(item.fullName, MAX_NAME_LENGTH)}
        </Text>
        <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
          {parcelNumberLabel(parcelNumberKind(item.number))}: {item.number}
        </Text>
      </View>
      <Text variant="bodyLarge" style={styles.amount}>
        {formatMoney(item.amount)}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 14 },
  rowWide: { paddingRight: 12 }, // The Delete button brings its own padding.
  deleteButton: { margin: 0 },
  rowText: { flex: 1, gap: 2 },
  name: { fontFamily: fontFamilies.medium },
  amount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
