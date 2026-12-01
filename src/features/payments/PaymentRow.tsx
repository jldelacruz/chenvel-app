import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, DataTable, Text, useTheme } from 'react-native-paper';

import type { Payment } from '@/api/payments';
import { fontFamilies } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';

/** Payor names are cut to this many characters, then "...". */
const MAX_PAYOR_LENGTH = 11;

/**
 * Column widths, shared by the header (PaymentsHeader) and the rows so they line up.
 * Compact (phones / portrait): Payor (date above the name) | Amount (paid above available) | ☐
 * Wide: Payment Date | Payor | Paid Amt | Available | ☐
 */
const columns = StyleSheet.create({
  date: { flex: 1 },
  payor: { flex: 2 },
  amount: { flex: 1, paddingLeft: 12 }, // paddingLeft keeps the amount columns apart.
  combinedAmount: { flex: 1.3, paddingLeft: 12 },
  // Fixed narrow column, just wide enough for the checkbox.
  check: { flexGrow: 0, flexShrink: 0, flexBasis: 44, justifyContent: 'center', alignItems: 'center' },
});

export function PaymentsHeader({ compact }: { compact: boolean }) {
  const theme = useTheme();
  return (
    <DataTable.Header style={{ backgroundColor: theme.colors.elevation.level2 }}>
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
      <DataTable.Title style={columns.check} accessibilityLabel="Selected">
        {''}
      </DataTable.Title>
    </DataTable.Header>
  );
}

type RowProps = {
  payment: Payment;
  compact: boolean;
  selected: boolean;
  onToggle: (payment: Payment) => void;
};

/** One payment; pressing the row or its checkbox selects / unselects it. */
export const PaymentRow = memo(function PaymentRow({ payment, compact, selected, onToggle }: RowProps) {
  const theme = useTheme();
  const muted = { color: theme.colors.onSurfaceVariant };
  const red = { color: theme.colors.error };
  const toggle = () => onToggle(payment);

  return (
    <DataTable.Row
      onPress={toggle}
      accessibilityLabel={`${payment.payor}, ${payment.paymentDate}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
    >
      {!compact && <DataTable.Cell style={columns.date}>{payment.paymentDate}</DataTable.Cell>}

      <DataTable.Cell style={columns.payor}>
        <View style={styles.stack}>
          {compact && (
            <Text variant="bodySmall" style={muted}>
              {payment.paymentDate}
            </Text>
          )}
          {/* Only MAX_PAYOR_LENGTH shortens names. Wide (full-width) names that don't fit the
              column wrap to a second line instead of being cut off early. */}
          <Text variant="bodyMedium" numberOfLines={2} style={styles.payorName} accessibilityLabel={payment.payor}>
            {truncate(payment.payor, MAX_PAYOR_LENGTH)}
          </Text>
        </View>
      </DataTable.Cell>

      {compact ? (
        // One column: paid amount on the date's line, the (bigger, red) available amount on the
        // payor name's line.
        <DataTable.Cell numeric style={columns.combinedAmount}>
          <View style={[styles.stack, styles.right]}>
            <Text variant="bodySmall" numberOfLines={1} accessibilityLabel={`Paid ${formatMoney(payment.amount)}`}>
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
          <DataTable.Cell numeric style={columns.amount}>
            {formatMoney(payment.amount)}
          </DataTable.Cell>
          <DataTable.Cell numeric style={columns.amount} textStyle={red}>
            {formatMoney(payment.excess)}
          </DataTable.Cell>
        </>
      )}

      <DataTable.Cell style={columns.check}>
        <OnNameLine enabled={compact}>
          {/* Checkbox.Android: a real box on every platform (the iOS style is a bare tick). */}
          <Checkbox.Android
            status={selected ? 'checked' : 'unchecked'}
            onPress={toggle}
            accessibilityLabel={`Select ${payment.payor}`}
          />
        </OnNameLine>
      </DataTable.Cell>
    </DataTable.Row>
  );
});

/**
 * Compact rows have the date above the payor name. This puts an empty line the height of the
 * date above `children` and centres them on the name's line, so they line up with the name.
 */
function OnNameLine({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  if (!enabled) return <>{children}</>;
  return (
    <View style={[styles.stack, styles.centered]}>
      <Text variant="bodySmall" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {' '}
      </Text>
      <View style={styles.nameLine}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Two lines (small date-sized line + 20px name line) with the same padding in every column,
  // so the lines of all columns match up.
  stack: { flex: 1, paddingVertical: 8 },
  right: { alignItems: 'flex-end' },
  centered: { flex: 0, alignItems: 'center' },
  // A bit smaller than body text; the line height stays 20 so the lines still match.
  payorName: { fontSize: 13, lineHeight: 20 },
  available: { fontFamily: fontFamilies.semibold },
  // One bodyMedium line (20px). The 36px checkbox is centred on it and overflows it, so it
  // doesn't make the row taller.
  nameLine: { height: 20, justifyContent: 'center', alignItems: 'center', overflow: 'visible' },
});
