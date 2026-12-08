import { skipToken } from '@reduxjs/toolkit/query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import { logAmount, logReference, logTitle, type PaymentLog, type PaymentLogKind } from '@/api/paymentLogs';
import { EmptyState } from '@/components/EmptyState';
import { ListCard } from '@/components/ListCard';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { StatusBadge } from '@/components/StatusBadge';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAppSelector } from '@/store';
import { errorMessage, selectListedPayment, useGetPaymentLogsQuery, useGetPaymentQuery } from '@/store/api';
import { spacing, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

/** Entries loaded at first, and added by each "Show more". */
const PAGE_SIZE = 20;

const SECTIONS: { kind: PaymentLogKind; title: string; icon: string; empty: string }[] = [
  { kind: 'package', title: 'Package', icon: 'package-variant-closed', empty: 'Not applied to any package yet.' },
  { kind: 'emptybox', title: 'Empty Box', icon: 'package-variant', empty: 'Not applied to any empty box yet.' },
];

/** What a payment was applied to: packages and empty boxes (/payments/123/history). */
export default function PaymentHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const paymentId = Number(id);
  const validId = Number.isInteger(paymentId) && paymentId > 0;

  // The payor's name for the subtitle (already loaded by the previous screens).
  const listed = useAppSelector((state) => (validId ? selectListedPayment(state, paymentId) : undefined));
  const { data: details } = useGetPaymentQuery(validId ? paymentId : skipToken);
  const payor = details?.payor || listed?.payor;

  // How many entries each section shows; "Show more" raises it.
  const [lengths, setLengths] = useState<Record<PaymentLogKind, number>>({ package: PAGE_SIZE, emptybox: PAGE_SIZE });
  const packages = useGetPaymentLogsQuery(validId ? { kind: 'package', paymentId, length: lengths.package } : skipToken);
  const emptyBoxes = useGetPaymentLogsQuery(
    validId ? { kind: 'emptybox', paymentId, length: lengths.emptybox } : skipToken,
  );
  const queries = { package: packages, emptybox: emptyBoxes };

  const pull = usePullToRefresh(() => Promise.all([packages.refetch(), emptyBoxes.refetch()]));

  return (
    // `wide`: same width as the Payments list on web / landscape.
    <Screen icon="history" title="Payment History" subtitle={payor || (validId ? `Payment #${paymentId}` : undefined)} wide {...pull}>
      {!validId ? (
        <EmptyState icon="credit-card-off-outline" message="This payment link isn’t valid." />
      ) : (
        SECTIONS.map((section) => {
          const query = queries[section.kind];
          return (
            <HistorySection
              key={section.kind}
              kind={section.kind}
              title={section.title}
              icon={section.icon}
              emptyText={section.empty}
              rows={query.data?.rows}
              hasMore={!!query.data?.hasMore}
              loading={query.isFetching}
              error={query.error && !query.isFetching ? errorMessage(query.error) : null}
              onRetry={query.refetch}
              onShowMore={() => setLengths((prev) => ({ ...prev, [section.kind]: prev[section.kind] + PAGE_SIZE }))}
            />
          );
        })
      )}
    </Screen>
  );
}

type SectionProps = {
  kind: PaymentLogKind;
  title: string;
  icon: string;
  emptyText: string;
  /** Undefined until the first load finishes. */
  rows: PaymentLog[] | undefined;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onShowMore: () => void;
};

function HistorySection({ kind, title, icon, emptyText, rows, hasMore, loading, error, onRetry, onShowMore }: SectionProps) {
  const palette = usePalette();

  let body;
  if (!rows && loading) {
    body = (
      <Panel style={styles.message}>
        <ActivityIndicator accessibilityLabel={`Loading ${title} history`} />
      </Panel>
    );
  } else if (error && !rows?.length) {
    body = (
      <Panel style={styles.message}>
        <EmptyState icon="alert-circle-outline" message={error} />
        <Button mode="outlined" icon="refresh" onPress={onRetry}>
          Try again
        </Button>
      </Panel>
    );
  } else if (!rows?.length) {
    body = (
      <Panel>
        <EmptyState icon={icon} message={emptyText} />
      </Panel>
    );
  } else {
    body = (
      <View style={styles.list}>
        {rows.map((log, i) => (
          <LogCard key={log.id ?? `${log.recordId}-${i}`} log={log} kind={kind} icon={icon} />
        ))}
        {hasMore && (
          <Button mode="text" icon="chevron-down" onPress={onShowMore} loading={loading} disabled={loading}>
            Show more
          </Button>
        )}
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
          {title}
        </Text>
        {rows?.length ? (
          <Text variant="bodySmall" style={{ color: palette.muted }}>
            {rows.length}
            {hasMore ? '+' : ''} {rows.length === 1 && !hasMore ? 'entry' : 'entries'}
          </Text>
        ) : null}
      </View>
      {body}
    </View>
  );
}

/**
 * One entry: the sender / name with the size and destination (package) or order number (empty box)
 * under it, and the amount (plus commission) on the right.
 */
function LogCard({ log, kind, icon }: { log: PaymentLog; kind: PaymentLogKind; icon: string }) {
  const palette = usePalette();
  const compact = useCompactLayout();
  const commission = Number(log.commission) || 0;
  const action = typeof log.action === 'string' ? log.action.trim() : '';

  return (
    <ListCard
      icon={icon}
      title={logTitle(log, kind)}
      subtitle={logReference(log, kind, compact)} // REG / HLF in portrait, REGULAR / HALF otherwise.
      // Package destinations can be long: let them wrap instead of being cut off.
      subtitleLines={kind === 'package' ? 2 : 1}
      // "apply" is the normal case; only call out anything else (e.g. a rollback).
      badge={action && action.toLowerCase() !== 'apply' ? <StatusBadge status={action} /> : undefined}
      trailing={
        <View style={styles.amounts}>
          <Text variant="titleSmall" style={[styles.amount, { color: palette.ink }]}>
            {formatMoney(logAmount(log))}
          </Text>
          {commission > 0 && (
            <Text variant="bodySmall" style={{ color: palette.muted }}>
              Commission {formatMoney(commission)}
            </Text>
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.compactCard, marginBottom: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  list: { gap: spacing.compactCard },
  message: { alignItems: 'center', gap: 12, paddingVertical: 20 },
  amounts: { alignItems: 'flex-end', gap: 2 },
  amount: { fontVariant: ['tabular-nums'] },
});
