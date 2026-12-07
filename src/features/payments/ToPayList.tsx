import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { IconButton, Text } from 'react-native-paper';

import type { ToPayItem } from '@/api/packages';
import { EmptyState } from '@/components/EmptyState';
import { ListCard } from '@/components/ListCard';
import { Panel } from '@/components/Panel';
import { SwipeToDeleteRow } from '@/components/SwipeToDeleteRow';
import { spacing, usePalette } from '@/theme';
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

/** Apply Payment's "To Pay" list of compact cards. Cards are deleted by swiping, or with a button on wide screens. */
export function ToPayList({ items, onRemove }: Props) {
  const palette = usePalette();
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
        <EmptyState icon="package-variant" message="Nothing to pay." />
      </Panel>
    );
  }

  return (
    // Its own scroll area, so a long list scrolls inside instead of pushing the page down.
    // nestedScrollEnabled lets it scroll inside the page on Android.
    <ScrollView style={{ maxHeight }} nestedScrollEnabled>
      {items.map((item, i) => (
        <View
          key={item.id}
          // The gap is padding inside the measured view, so it counts towards the list height.
          style={i > 0 && styles.gap}
          onLayout={(e) => {
            const height = e.nativeEvent.layout.height;
            setRowHeights((prev) => (prev[item.id] === height ? prev : { ...prev, [item.id]: height }));
          }}
        >
          {deleteButtons ? (
            // Wide screens (usually a mouse): a Delete button on the card instead of swiping.
            <ToPayCard
              item={item}
              trailing={
                <View style={styles.trailing}>
                  <Amount item={item} />
                  <IconButton
                    icon="trash-can-outline"
                    iconColor={palette.error}
                    size={20}
                    style={styles.deleteButton}
                    accessibilityLabel={`Delete ${item.fullName}`}
                    onPress={() => onRemove(item)}
                  />
                </View>
              }
            />
          ) : (
            <SwipeToDeleteRow onDelete={() => onRemove(item)} deleteLabel={`Delete ${item.fullName}`} rounded>
              <ToPayCard item={item} trailing={<Amount item={item} />} />
            </SwipeToDeleteRow>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

/** Compact card: name, the box / tracking number underneath, and the amount on the right. */
function ToPayCard({ item, trailing }: { item: ToPayItem; trailing: ReactNode }) {
  return (
    <ListCard
      icon="package-variant-closed"
      title={truncate(item.fullName, MAX_NAME_LENGTH)}
      subtitle={`${parcelNumberLabel(parcelNumberKind(item.number))}: ${item.number}`}
      trailing={trailing}
      accessibilityLabel={`${item.fullName}, ${formatMoney(item.amount)}`}
    />
  );
}

function Amount({ item }: { item: ToPayItem }) {
  const palette = usePalette();
  return (
    <Text variant="titleSmall" style={[styles.amount, { color: palette.ink }]}>
      {formatMoney(item.amount)}
    </Text>
  );
}

const styles = StyleSheet.create({
  gap: { paddingTop: spacing.compactCard },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deleteButton: { margin: 0 },
  amount: { fontVariant: ['tabular-nums'] },
});
