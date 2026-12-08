import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ActivityIndicator, Button, Divider, Icon, IconButton, Modal, Portal, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PackageDetails } from '@/api/packages';
import { errorMessage, useGetPackageDetailsQuery } from '@/store/api';
import { useAppSelector } from '@/store';
import { fontFamilies } from '@/theme';
import { formatMoney, join } from '@/utils/format';

type Props = {
  /** The package to show; the pop-up is hidden while this is null. */
  packageId: number | null;
  onDismiss: () => void;
};

/** From this window width up, the pop-up is a centred dialog; below it, it fills the screen. */
const DIALOG_MIN_WIDTH = 700;
const THREE_COLUMNS_MIN_WIDTH = 1100;

type SectionKey = 'sender' | 'receiver' | 'company' | 'box' | 'arrival' | 'delivery' | 'payment' | 'other';

// Which sections go in which column, chosen so the columns end up about the same height.
const LAYOUTS: Record<1 | 2 | 3, SectionKey[][]> = {
  1: [['sender', 'receiver', 'company', 'box', 'arrival', 'delivery', 'payment', 'other']],
  2: [
    ['sender', 'receiver', 'box', 'arrival'],
    ['delivery', 'payment', 'company', 'other'],
  ],
  3: [
    ['sender', 'receiver', 'box'],
    ['delivery', 'company', 'other'],
    ['payment', 'arrival'],
  ],
};

/** Pop-up with everything about one package. Loads the package when opened. */
export function PackageDetailsModal({ packageId, onDismiss }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const dialog = width >= DIALOG_MIN_WIDTH;
  const columns = width >= THREE_COLUMNS_MIN_WIDTH ? 3 : dialog ? 2 : 1;

  // `currentData` (not `data`): never show the previous package while another one loads.
  const { currentData: details, error, isFetching, refetch } = useGetPackageDetailsQuery(packageId ?? 0, {
    skip: packageId == null,
  });

  // Same rule as the web app: Agent-Staff don't see the amounts.
  const roles = useAppSelector((state) => state.auth.session?.user.roles) ?? [];
  const showAmounts = !roles.includes('Agent-Staff');

  let body: ReactNode;
  if (details) {
    const sections = buildSections(details, showAmounts);
    body = (
      <>
        <Summary details={details} />
        <View style={styles.columns}>
          {LAYOUTS[columns].map((keys) => (
            <View key={keys[0]} style={styles.column}>
              {keys.map((key) => sections[key])}
            </View>
          ))}
        </View>
      </>
    );
  } else if (error && !isFetching) {
    body = (
      <View style={styles.message} accessibilityRole="alert">
        <Text variant="bodyMedium" style={[styles.center, { color: theme.colors.error }]}>
          {errorMessage(error)}
        </Text>
        <Button mode="outlined" icon="refresh" onPress={refetch}>
          Try again
        </Button>
      </View>
    );
  } else {
    body = (
      <View style={styles.message}>
        <ActivityIndicator accessibilityLabel="Loading" />
      </View>
    );
  }

  return (
    <Portal>
      <Modal
        visible={packageId != null}
        onDismiss={onDismiss}
        style={styles.modal}
        contentContainerStyle={[
          styles.sheet,
          { backgroundColor: theme.colors.background },
          dialog
            ? { width: '94%', maxWidth: 1200, maxHeight: height * 0.92, borderRadius: 16 }
            : { flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <View style={[styles.header, { backgroundColor: theme.colors.surface }]}>
          <Text variant="titleLarge" style={styles.title} accessibilityRole="header">
            Package Details
          </Text>
          <IconButton icon="close" onPress={onDismiss} accessibilityLabel="Close" />
        </View>
        <Divider />

        <ScrollView style={styles.body} contentContainerStyle={[styles.content, { padding: dialog ? 20 : 12 }]}>
          {body}
        </ScrollView>

        <Divider />
        <View style={[styles.actions, { backgroundColor: theme.colors.surface }]}>
          <Button mode="outlined" icon="close" onPress={onDismiss}>
            Close
          </Button>
        </View>
      </Modal>
    </Portal>
  );
}

/** Top strip: box number, status badges and who is sending to whom. */
function Summary({ details: d }: { details: PackageDetails }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, styles.summary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <View style={styles.summaryMain}>
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          BOX NUMBER
        </Text>
        <Text variant="headlineSmall" selectable>
          {text(d.boxno)}
        </Text>
        <View style={styles.route}>
          <Text variant="bodyMedium" style={styles.routeName} numberOfLines={1}>
            {text(d.senderFullName)}
          </Text>
          <Icon source="arrow-right" size={16} color={theme.colors.onSurfaceVariant} />
          <Text variant="bodyMedium" style={styles.routeName} numberOfLines={1}>
            {text(d.receiverFullName)}
          </Text>
        </View>
      </View>
      <View style={styles.badges}>
        {has(d.status) && <Badge label={String(d.status)} primary />}
        {has(d.equivalent) && <Badge label={String(d.equivalent)} />}
      </View>
    </View>
  );
}

function buildSections(d: PackageDetails, showAmounts: boolean): Record<SectionKey, ReactNode> {
  const basic = (d.basicRate ?? 0) + (d.islandCharge ?? 0);
  const provincial = d.provincialCharge ?? 0;

  return {
    sender: (
      <Section key="sender" icon="account-arrow-up-outline" title="Sender">
        <Row label="Name" value={d.senderFullName} />
        <Row label="Phone" value={d.senderContact} />
        <Row label="Area" value={join(', ', d.senderPostal, d.senderState, d.senderCity, d.senderTown)} />
        <Row label="Address" value={d.senderAddress} />
      </Section>
    ),
    receiver: (
      <Section key="receiver" icon="account-arrow-down-outline" title="Receiver">
        <Row label="Name" value={d.receiverFullName} />
        <Row label="Phone" value={d.receiverContact} />
        <Row label="Area" value={join(', ', d.receiverState, d.receiverCity, d.receiverPostal)} />
        <Row label="Address" value={d.receiverAddress} />
      </Section>
    ),
    company: (
      <Section key="company" icon="office-building-outline" title="Company">
        <Row label="Company" value={d.company} />
        <Row label="Agent" value={d.agent} />
      </Section>
    ),
    box: (
      <Section key="box" icon="package-variant-closed" title="Box">
        <Row label="Box #" value={d.boxno} />
        <Row label="Tracking #" value={d.trackNo} />
        <Row label="Size" value={d.equivalent} />
        <Row label="Status" value={d.status} />
        <Row label="PL date" value={d.datePL} />
        <Row label="Notes" value={d.memo} />
      </Section>
    ),
    arrival: (
      <Section key="arrival" icon="ferry" title="Arrival">
        <Row label="Shipment #" value={d.shipmentNumber} />
        <Row label="Status" value={d.shipmentStatus} />
        <Row label="Actual departure" value={d.departureDate} />
        <Row label="Estimated arrival" value={d.eta} />
        <Row label="Actual arrival" value={d.arrivalDate} />
        <Row label="Date sticker" value={d.dateSticker} />
        <Row label="Whse room" value={d.whseRoom} />
        <Row label="Whse room date" value={d.whseRoomDate} />
        <Row label="Memo" value={d.shipmentMemo} />
      </Section>
    ),
    delivery: (
      <Section key="delivery" icon="truck-delivery-outline" title="Delivery">
        <Row label="Status" value={d.deliveryStatus} />
        <Row label="Checker" value={d.checker} />
        <Row label="Driver" value={d.driver} />
        <Row label="Helper" value={d.helper} />
        <Row label="Phone" value={d.deliveryPhone} />
        <Row label="Dispatch #" value={d.dispatchNumber} />
        <Row label="Box load" value={d.dateTimeOut} />
        <Row label="Out" value={d.dateOut} />
        <Row label="Forwarded" value={d.dateForwarded} />
        <Row label="Delivered" value={d.dateDelivered} />
        <Row label="Delivery range" value={d.deliveryRange || d.expectedDeliveryDate} />
        <Row label="Date returned" value={d.dateReturned} />
        <Row label="Notes" value={d.deliveryNotes} />
      </Section>
    ),
    payment: (
      <Section key="payment" icon="cash-multiple" title="Payment">
        {showAmounts && (
          <>
            <Row label="Status" value={d.paymentStatus} />
            <Row label="Basic" value={formatMoney(basic)} />
            <Row label="Provincial" value={formatMoney(provincial)} />
            <Row label="Total payable" value={formatMoney(basic + provincial)} strong />
            <Row label="Unpaid empty box" value={formatMoney(d.totalUnpaidEmptyBox ?? 0)} />
            <Row label="Paid" value={formatMoney(d.totalPaid ?? 0)} strong />
            <Row label="Payment date" value={d.datePayment} />
            <Row label="Date report" value={d.dateReport} />
          </>
        )}
        <Row label="Release requested" value={d.dateRequest} flag={d.isRequest === 'YES'} />
        <Row label="Released" value={d.approvedReleaseDate} flag={d.release === 'YES'} />
        <Row label="Release reason" value={d.releaseReason} />
      </Section>
    ),
    other: (
      <Section key="other" icon="pause-circle-outline" title="Hold">
        <Row label="On hold" value={d.dateHold} flag={d.isHold === true} />
        <Row label="Un-hold" value={d.dateUnhold} flag={d.isUnhold === true} />
      </Section>
    ),
  };
}

function Section({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
      <View style={styles.sectionHeader}>
        <Icon source={icon} size={18} color={theme.colors.primary} />
        <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.primary }]} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
      </View>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

type RowProps = {
  label: string;
  value: string | number | null | undefined;
  /** Semibold value (totals). */
  strong?: boolean;
  /** Yes/no row: shows a check or a cross in front of the value (a date, or Yes / No without one). */
  flag?: boolean;
};

function Row({ label, value, strong, flag }: RowProps) {
  const theme = useTheme();
  const empty = !has(value);
  const shown = empty ? (flag == null ? '—' : flag ? 'Yes' : 'No') : String(value).trim();
  const muted = empty && !flag;

  return (
    <View style={styles.row}>
      <Text variant="bodySmall" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
        {label}
      </Text>
      <View style={styles.valueWrap}>
        {flag != null && (
          <Icon
            source={flag ? 'check-circle' : 'close-circle-outline'}
            size={16}
            color={flag ? theme.colors.primary : theme.colors.onSurfaceVariant}
          />
        )}
        <Text
          variant="bodyMedium"
          selectable
          style={[
            styles.value,
            strong && { fontFamily: fontFamilies.semibold },
            muted && { color: theme.colors.onSurfaceVariant },
          ]}
        >
          {shown}
        </Text>
      </View>
    </View>
  );
}

function Badge({ label, primary }: { label: string; primary?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: primary ? theme.colors.primaryContainer : theme.colors.surfaceVariant },
      ]}
    >
      <Text
        variant="labelMedium"
        style={{ color: primary ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}
      >
        {label}
      </Text>
    </View>
  );
}

const has = (value: unknown) => value != null && String(value).trim() !== '';
const text = (value: unknown) => (has(value) ? String(value).trim() : '—');

const styles = StyleSheet.create({
  modal: { justifyContent: 'center', alignItems: 'center', margin: 0 },
  sheet: { alignSelf: 'center', width: '100%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 8, paddingVertical: 4 },
  title: { flex: 1 },
  body: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12 },
  message: { padding: 48, alignItems: 'center', gap: 12 },
  center: { textAlign: 'center' },

  card: { borderRadius: 12, borderWidth: 1, padding: 16 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  summaryMain: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 },
  route: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  routeName: { flexShrink: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },

  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  column: { flex: 1, minWidth: 0, gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionTitle: { letterSpacing: 0.8 },
  rows: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  label: { width: 116, paddingTop: 2 },
  valueWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  value: { flex: 1 },
});
