import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DataTable, Icon, Text, useTheme } from 'react-native-paper';

import type { Payment } from '@/api/payments';
import { chevronColumnStyle } from '@/components/ChevronColumn';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { fontFamilies, usePalette } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';

/** In portrait, payor names are cut to this many characters, then "...". Landscape shows them whole. */
const MAX_PAYOR_LENGTH = 15;

/**
 * Column widths, shared by the header (PaymentsHeader) and the rows so they line up. Same layout on
 * every screen size: Payor (date above the name) | Amount (paid above available) | >
 */
const columns = StyleSheet.create({
  payor: { flex: 2 },
  amount: { flex: 1.3, paddingLeft: 12 }, // paddingLeft keeps the amounts off the payor names.
  // Chevron (details button) at the end of each row: same column as the other tables.
  chevron: chevronColumnStyle,
});

export function PaymentsHeader() {
  const palette = usePalette();
  return (
    <DataTable.Header style={{ backgroundColor: palette.background, borderBottomColor: palette.border }}>
      <DataTable.Title style={columns.payor}>Payor</DataTable.Title>
      <DataTable.Title numeric style={columns.amount}>
        Amount
      </DataTable.Title>
      <DataTable.Title style={columns.chevron}>{''}</DataTable.Title>
    </DataTable.Header>
  );
}

type RowProps = {
  payment: Payment;
  selected: boolean;
  onToggle: (payment: Payment) => void;
};

/**
 * One payment; pressing the row selects / unselects it, and the chevron at the end opens its
 * details. Selected rows are solid blue with white
 * text (the red "available" amount turns white too, so it stays readable on the blue).
 */
export const PaymentRow = memo(function PaymentRow({ payment, selected, onToggle }: RowProps) {
  const palette = usePalette();
  const { colors, fonts } = useTheme();
  const onPrimary = colors.onPrimary;
  // A bit smaller than body text (bodySmall's size) on body text's line height, so the lines still
  // match; both from the theme, so they shrink with it on narrow phones.
  const payorSize = { fontSize: fonts.bodySmall.fontSize, lineHeight: fonts.bodyMedium.lineHeight };
  // Phones / portrait: short names. Landscape and wide windows have room for the whole name.
  const compact = useCompactLayout();
  const text = { color: selected ? onPrimary : palette.ink };
  const muted = { color: selected ? onPrimary : palette.muted };
  const red = { color: selected ? onPrimary : palette.error };

  return (
    <DataTable.Row
      style={[
        { borderBottomColor: palette.border },
        selected && { backgroundColor: palette.primary, borderBottomColor: palette.primary },
      ]}
      onPress={() => onToggle(payment)}
      // Still announced as a checkbox (checked / not checked), as there is no visible box any more.
      accessibilityLabel={`${payment.payor}, ${payment.paymentDate}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
    >
      <DataTable.Cell style={columns.payor}>
        <View style={styles.stack}>
          <Text variant="bodySmall" style={muted}>
            {payment.paymentDate}
          </Text>
          {/* Portrait: cut to MAX_PAYOR_LENGTH. Either way, a name that doesn't fit wraps. */}
          <Text
            variant="bodyMedium"
            numberOfLines={2}
            style={[payorSize, text]}
            accessibilityLabel={payment.payor}
          >
            {compact ? truncate(payment.payor, MAX_PAYOR_LENGTH) : payment.payor}
          </Text>
        </View>
      </DataTable.Cell>

      {/* Paid amount on the date's line, the (bigger, red) available amount on the name's line. */}
      <DataTable.Cell numeric style={columns.amount}>
        <View style={[styles.stack, styles.right]}>
          <Text
            variant="bodySmall"
            numberOfLines={1}
            style={text}
            accessibilityLabel={`Paid ${formatMoney(payment.amount)}`}
          >
            {formatMoney(payment.amount)}
          </Text>
          <Text
            variant="bodyMedium"
            numberOfLines={1}
            style={[styles.available, red]}
            accessibilityLabel={`Available ${formatMoney(payment.excess)}`}
          >
            {formatMoney(payment.excess)}
          </Text>
        </View>
      </DataTable.Cell>

      <DataTable.Cell style={columns.chevron}>
        {/* Its own button: opens the details without selecting the row. */}
        <Pressable
          onPress={() => router.push({ pathname: '/payments/[id]', params: { id: String(payment.id) } })}
          accessibilityRole="button"
          accessibilityLabel={`View details of ${payment.payor}`}
          hitSlop={10}
          style={({ pressed }) => [
            styles.chevronButton,
            // Light blue circle; on a selected (blue) row, a see-through white one instead.
            selected
              ? { backgroundColor: 'rgba(255,255,255,0.2)', borderColor: 'rgba(255,255,255,0.35)' }
              : { backgroundColor: palette.tint, borderColor: palette.infoBg },
            pressed && { opacity: 0.5 },
          ]}
        >
          <Icon source="chevron-right" size={22} color={selected ? onPrimary : palette.primary} />
        </Pressable>
      </DataTable.Cell>
    </DataTable.Row>
  );
});

const styles = StyleSheet.create({
  // Two lines (small date line + 20px name line) with the same padding in every column, so the
  // lines of all columns match up.
  stack: { flex: 1, paddingVertical: 8 },
  right: { alignItems: 'flex-end' },
  available: { fontFamily: fontFamilies.semibold },
  chevronButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
