import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DataTable, Icon, Text, useTheme } from 'react-native-paper';

import type { Payment } from '@/api/payments';
import { fontFamilies, usePalette } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';

/** Payor names are cut to this many characters, then "...". */
const MAX_PAYOR_LENGTH = 15;

/**
 * Column widths, shared by the header (PaymentsHeader) and the rows so they line up.
 * Compact (phones / portrait): Payor (date above the name) | Amount (paid above available) | >
 * Wide: Payment Date | Payor | Paid Amt | Available | >
 */
const columns = StyleSheet.create({
  date: { flex: 1 },
  payor: { flex: 2 },
  amount: { flex: 1, paddingLeft: 12 }, // paddingLeft keeps the amount columns apart.
  combinedAmount: { flex: 1.3, paddingLeft: 12 },
  // Fixed narrow column for the chevron (details button) at the end of each row. It reaches into
  // the row's 16px right padding, so the chevron sits centred between the amounts and the card edge.
  chevron: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 52,
    marginRight: -16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export function PaymentsHeader({ compact }: { compact: boolean }) {
  const palette = usePalette();
  return (
    <DataTable.Header style={{ backgroundColor: palette.background, borderBottomColor: palette.border }}>
      {!compact && <DataTable.Title style={columns.date}>Payment Date</DataTable.Title>}
      <DataTable.Title style={columns.payor}>Payor</DataTable.Title>
      {compact ? (
        <DataTable.Title numeric style={columns.combinedAmount}>
          Amount
        </DataTable.Title>
      ) : (
        <>
          <DataTable.Title numeric numberOfLines={2} style={columns.amount}>
            Paid Amt
          </DataTable.Title>
          <DataTable.Title numeric numberOfLines={2} style={columns.amount}>
            Available
          </DataTable.Title>
        </>
      )}
      <DataTable.Title style={columns.chevron}>{''}</DataTable.Title>
    </DataTable.Header>
  );
}

type RowProps = {
  payment: Payment;
  compact: boolean;
  selected: boolean;
  onToggle: (payment: Payment) => void;
};

/**
 * One payment; pressing the row selects / unselects it, and the chevron at the end opens its
 * details. Selected rows are solid blue with white
 * text (the red "available" amount turns white too, so it stays readable on the blue).
 */
export const PaymentRow = memo(function PaymentRow({ payment, compact, selected, onToggle }: RowProps) {
  const palette = usePalette();
  const onPrimary = useTheme().colors.onPrimary;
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
      {!compact && (
        <DataTable.Cell style={columns.date} textStyle={text}>
          {payment.paymentDate}
        </DataTable.Cell>
      )}

      <DataTable.Cell style={columns.payor}>
        <View style={styles.stack}>
          {compact && (
            <Text variant="bodySmall" style={muted}>
              {payment.paymentDate}
            </Text>
          )}
          {/* Only MAX_PAYOR_LENGTH shortens names. Wide (full-width) names that don't fit the
              column wrap to a second line instead of being cut off early. */}
          <Text
            variant="bodyMedium"
            numberOfLines={2}
            style={[styles.payorName, text]}
            accessibilityLabel={payment.payor}
          >
            {truncate(payment.payor, MAX_PAYOR_LENGTH)}
          </Text>
        </View>
      </DataTable.Cell>

      {compact ? (
        // One column: paid amount on the date's line, the (bigger, red) available amount on the
        // payor name's line.
        <DataTable.Cell numeric style={columns.combinedAmount}>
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
      ) : (
        <>
          <DataTable.Cell numeric style={columns.amount} textStyle={text}>
            {formatMoney(payment.amount)}
          </DataTable.Cell>
          <DataTable.Cell numeric style={columns.amount} textStyle={red}>
            {formatMoney(payment.excess)}
          </DataTable.Cell>
        </>
      )}

      <DataTable.Cell style={columns.chevron}>
        {/* Its own button: opens the details without selecting the row. */}
        <Pressable
          onPress={() => router.push({ pathname: '/payments/[id]', params: { id: String(payment.id) } })}
          accessibilityRole="button"
          accessibilityLabel={`View details of ${payment.payor}`}
          hitSlop={10}
          style={({ pressed }) => [styles.chevronButton, pressed && { opacity: 0.5 }]}
        >
          <Icon source="chevron-right" size={22} color={selected ? onPrimary : palette.muted} />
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
  // A bit smaller than body text; the line height stays 20 so the lines still match.
  payorName: { fontSize: 13, lineHeight: 20 },
  available: { fontFamily: fontFamilies.semibold },
  chevronButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
