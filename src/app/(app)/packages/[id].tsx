import { skipToken } from '@reduxjs/toolkit/query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import { packagePaymentStatusLabel, packageText, type Package, type PackageListItem } from '@/api/packages';
import { detailBadgeStyle, DetailSection, type DetailRow } from '@/components/DetailRows';
import { EmptyState } from '@/components/EmptyState';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { StatusBadge } from '@/components/StatusBadge';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAppSelector } from '@/store';
import { errorMessage, selectListedPackage, useGetPackageDetailsQuery } from '@/store/api';
import { usePalette } from '@/theme';
import { boxSize, formatDate, formatMoney, join } from '@/utils/format';

/**
 * Package details, opened from the chevron or a row on Packages (/packages/123): the package's row
 * from the Packages list, plus its sender and receiver details, looked up by box number (the list
 * only has the sender's name).
 */
export default function PackageDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const packageId = Number(id);
  const validId = Number.isInteger(packageId) && packageId > 0;
  const pkg = useAppSelector((state) => (validId ? selectListedPackage(state, packageId) : undefined));
  const full = useGetPackageDetailsQuery(pkg?.boxno ? { id: packageId, boxno: pkg.boxno } : skipToken);
  const pull = usePullToRefresh(full.refetch); // Pull down to reload the sender / receiver details.

  let content: ReactNode;
  if (pkg) {
    content = (
      <PackageDetails
        pkg={pkg}
        full={full.data ?? undefined}
        loading={full.isFetching && !full.data}
        // No box number to look up, nothing found, or the lookup failed.
        note={
          !pkg.boxno
            ? 'Sender and receiver details need a box number.'
            : full.error && !full.isFetching
              ? `Couldn’t load the sender and receiver details. ${errorMessage(full.error)}`
              : full.data === null
                ? 'No sender and receiver details found for this package.'
                : ''
        }
        onRetry={full.error ? full.refetch : undefined}
      />
    );
  } else {
    // Bad link, or opened directly (e.g. a page reload on web) without the Packages list loaded.
    content = (
      <View style={styles.message}>
        <EmptyState
          icon="package-variant-remove"
          message={validId ? 'Open this package from the Packages list to see its details.' : 'This package link isn’t valid.'}
        />
        <Button mode="outlined" icon="arrow-left" onPress={backToPackages}>
          Go to Packages
        </Button>
      </View>
    );
  }

  return (
    <Screen
      title="Package Details"
      icon="package-variant-closed"
      wide // Same width as the Packages list on web / landscape.
      subtitle={pkg?.senderFullName || (validId ? `Package #${packageId}` : undefined)}
      {...(pkg?.boxno ? pull : {})}
    >
      {content}
    </Screen>
  );
}

type DetailsProps = {
  pkg: PackageListItem;
  /** The full record from the box number lookup, once loaded. */
  full?: Package;
  loading: boolean;
  /** Why the sender / receiver details are missing ('' when they aren't). */
  note: string;
  onRetry?: () => void;
};

/** Package, Shipment, Sender, Receiver and Other cards; empty values show as "-". */
function PackageDetails({ pkg, full, loading, note, onRetry }: DetailsProps) {
  const palette = usePalette();
  const compact = useCompactLayout();
  // Field names of the lookup's sender / receiver extras aren't known yet: try the likely ones.
  const text = (fields: string[]) => packageText(full, fields);

  const details: DetailRow[] = [
    ['Box #', pkg.boxno || '-'], // Always shown; "-" when there is none yet.
    ['Tracking #', full?.trackNo],
    ['Status', pkg.status ? <StatusBadge status={pkg.status} style={detailBadgeStyle} /> : null],
    ['Size', boxSize(pkg.equivalent || full?.equivalent, compact)], // REG / HLF in portrait.
    ['Destination', pkg.destination],
  ];
  const sender: DetailRow[] = [
    ['Name', pkg.senderFullName || full?.senderFullName],
    ['Phone', text(['senderPhone', 'senderPhoneNumber', 'senderContactNo', 'senderContact', 'senderMobile'])],
    [
      'Address',
      text(['senderAddress', 'senderFullAddress']) ||
        join(', ', text(['senderTown']), text(['senderCity']), text(['senderState', 'senderPrefecture'])),
    ],
    ['Postal Code', text(['senderPostal', 'senderPostalCode', 'senderZip'])],
  ];
  // Where the package's shipment is: when it left, when it is expected and when it arrived.
  // TODO: field names assumed; check them against a real /package/filter response.
  const date = (fields: string[]) => formatDate(text(fields) || packageText(pkg, fields));
  const shipment: DetailRow[] = [
    ['Departure Date', date(['departureDate', 'dateDeparture', 'departure', 'dateDeparted', 'etd'])],
    ['ETA', date(['eta', 'etaDate', 'dateEta', 'estimatedArrival', 'estimatedArrivalDate'])],
    ['Arrival Date', date(['arrivalDate', 'dateArrival', 'arrival', 'dateArrived', 'arrivedDate'])],
  ];
  const receiver: DetailRow[] = [
    ['Name', full?.receiverFullName],
    ['Phone', text(['receiverPhone', 'receiverPhoneNumber', 'receiverContactNo', 'receiverContact', 'receiverMobile'])],
    ['Address', full ? join(' ', full.receiverAddress, full.receiverTown, full.receiverCity, full.receiverState) : null],
    ['Postal Code', full?.receiverPostal],
  ];
  const paymentStatus = packagePaymentStatusLabel(full?.paymentStatus);
  const other: DetailRow[] = [
    ['Payable', full?.payable == null ? null : formatMoney(Number(full.payable) || 0)],
    ['Payment Status', paymentStatus ? <StatusBadge status={paymentStatus} style={detailBadgeStyle} /> : null],
    ['Date Created', formatDate(pkg.dateCreated)],
  ];

  return (
    <>
      <DetailSection title="Package" rows={details} />
      <DetailSection title="Shipment" rows={shipment} />
      <DetailSection title="Sender" rows={sender} />
      <DetailSection title="Receiver" rows={receiver} />
      <DetailSection title="Other" rows={other} />
      {loading ? (
        <View style={styles.message}>
          <ActivityIndicator accessibilityLabel="Loading sender and receiver details" />
        </View>
      ) : note ? (
        <Panel style={styles.note}>
          <Text variant="bodyMedium" style={{ color: palette.muted }} accessibilityRole="alert">
            {note}
          </Text>
          {onRetry && (
            <Button mode="outlined" icon="refresh" onPress={onRetry}>
              Try again
            </Button>
          )}
        </Panel>
      ) : null}
    </>
  );
}

/** Back to the Packages list (it is underneath when this screen was opened from it). */
const backToPackages = () => (router.canGoBack() ? router.back() : router.replace('/packages'));

const styles = StyleSheet.create({
  message: { alignItems: 'center', gap: 12, paddingVertical: 12 },
  note: { alignItems: 'center', gap: 12, padding: 16 },
});
