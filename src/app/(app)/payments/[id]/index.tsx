import { skipToken } from '@reduxjs/toolkit/query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import type { Payment } from '@/api/payments';
import { BlockButton } from '@/components/BlockButton';
import { detailBadgeStyle, DetailRows, type DetailRow } from '@/components/DetailRows';
import { EmptyState } from '@/components/EmptyState';
import { Panel } from '@/components/Panel';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { Screen } from '@/components/Screen';
import { StatusBadge } from '@/components/StatusBadge';
import { useAppSelector } from '@/store';
import { errorMessage, selectListedPayment, useGetPaymentQuery } from '@/store/api';
import { usePalette } from '@/theme';
import { formatDate, formatMoney } from '@/utils/format';

/** Payment details, opened from the chevron on a Payments row (/payments/123). */
export default function PaymentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const paymentId = Number(id);
  const validId = Number.isInteger(paymentId) && paymentId > 0;
  const { data: details, error, isFetching, refetch } = useGetPaymentQuery(validId ? paymentId : skipToken);
  const pull = usePullToRefresh(refetch); // Pull down to reload.
  // The same payment as shown in the Payments table (when it was opened from there).
  const listed = useAppSelector((state) => (validId ? selectListedPayment(state, paymentId) : undefined));
  // Details from the server, but with the table's available amount so both screens match. While
  // the details load, show the table's row.
  const payment = details ? { ...details, excess: listed?.excess ?? details.excess } : listed;

  let content: ReactNode;
  if (!validId) {
    content = <EmptyState icon="credit-card-off-outline" message="This payment link isn’t valid." />;
  } else if (payment) {
    content = <PaymentDetails payment={payment} />;
  } else if (isFetching) {
    content = (
      <View style={styles.message}>
        <ActivityIndicator accessibilityLabel="Loading payment" />
      </View>
    );
  } else {
    content = (
      <View style={styles.message} accessibilityRole="alert">
        <EmptyState icon="alert-circle-outline" message={error ? errorMessage(error) : 'Payment not found.'} />
        <Button mode="outlined" icon="refresh" onPress={refetch}>
          Try again
        </Button>
      </View>
    );
  }

  return (
    <Screen
      title="Payment Details"
      icon="receipt-text-outline"
      wide // Same width as the Payments list on web / landscape.
      subtitle={payment?.payor || (validId ? `Payment #${paymentId}` : undefined)}
      {...pull}
      footer={
        validId ? (
          <BlockButton
            icon="history"
            iconPosition="left"
            onPress={() => router.push({ pathname: '/payments/[id]/history', params: { id: String(paymentId) } })}
          >
            Payment History
          </BlockButton>
        ) : undefined
      }
    >
      {content}
    </Screen>
  );
}

function PaymentDetails({ payment }: { payment: Payment }) {
  const palette = usePalette();

  // Label / value pairs; empty values are left out.
  const rows: DetailRow[] = [
    ['Payment Date', formatDate(payment.paymentDate)],
    ['Status', payment.status ? <StatusBadge status={payment.status} style={detailBadgeStyle} /> : null],
    ['Reference #', payment.referenceNo],
    ['Serial #', payment.serialNo],
    ['Method', payment.method],
    ['Type', payment.type],
    ['Paid Thru', payment.paidThru2],
    ['Agent', payment.agentName],
    ['Company', payment.companyName],
    ['Memo', payment.memo],
    ['Created By', payment.createdBy],
    ['Date Created', formatDate(payment.dateCreated)],
  ];

  return (
    <>
      {/* The two amounts side by side. */}
      <Panel style={styles.amounts}>
        <Amount label="Paid Amount" value={payment.amount} color={palette.ink} />
        <View style={[styles.divider, { backgroundColor: palette.border }]} />
        <Amount label="Available" value={payment.excess} color={palette.error} />
      </Panel>

      <DetailRows rows={rows} />
    </>
  );
}

function Amount({ label, value, color }: { label: string; value: number; color: string }) {
  const palette = usePalette();
  return (
    <View style={styles.amount}>
      <Text variant="bodySmall" style={{ color: palette.muted }}>
        {label}
      </Text>
      <Text variant="headlineSmall" style={[styles.amountValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {formatMoney(Number(value) || 0)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: 'center', gap: 12, paddingVertical: 12 },
  amounts: { flexDirection: 'row', alignItems: 'stretch' },
  amount: { flex: 1, padding: 16, gap: 4 },
  amountValue: { fontVariant: ['tabular-nums'] },
  divider: { width: 1 },
});
