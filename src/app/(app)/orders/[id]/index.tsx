import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';

import { orderNumber, type EmptyBoxOrder } from '@/api/emptyBoxes';
import { BlockButton } from '@/components/BlockButton';
import { detailBadgeStyle, DetailSection, type DetailRow } from '@/components/DetailRows';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { StatusBadge } from '@/components/StatusBadge';
import { useAppSelector } from '@/store';
import { selectListedOrder } from '@/store/api';
import { formatDate, formatMoney, join } from '@/utils/format';

/**
 * Order details, opened from the chevron on Orders (/orders/123). The API has no endpoint
 * for one order, so this shows the order's row from the Orders list (which has all its fields).
 */
export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const validId = Number.isInteger(orderId) && orderId > 0;
  const order = useAppSelector((state) => (validId ? selectListedOrder(state, orderId) : undefined));

  let content: ReactNode;
  if (order) {
    content = <OrderDetails order={order} />;
  } else {
    // Bad link, or opened directly (e.g. a page reload on web) without the Orders list loaded.
    content = (
      <View style={styles.message}>
        <EmptyState
          icon="cart-off"
          message={validId ? 'Open this order from the Orders list to see its details.' : 'This order link isn’t valid.'}
        />
        <Button mode="outlined" icon="arrow-left" onPress={backToOrders}>
          Go to Orders
        </Button>
      </View>
    );
  }

  return (
    <Screen
      title="Order Details"
      icon="cart-outline"
      wide // Same width as the Orders list on web / landscape.
      subtitle={order?.name || (validId ? `Order #${orderId}` : undefined)}
      footer={
        validId ? (
          <BlockButton
            icon="pencil-outline"
            iconPosition="left"
            onPress={() => router.push({ pathname: '/orders/[id]/edit', params: { id: String(orderId) } })}
          >
            Edit Order
          </BlockButton>
        ) : undefined
      }
    >
      {content}
    </Screen>
  );
}

/** The order's details in four cards; every line is shown, with "-" for an empty value. */
function OrderDetails({ order }: { order: EmptyBoxOrder }) {
  const regular = Number(order.regQty) || 0;
  const half = Number(order.halfQty) || 0;
  const regularRate = order.regRate == null ? null : Number(order.regRate) || 0;
  const halfRate = order.halfRate == null ? null : Number(order.halfRate) || 0;
  // Total only when the rates are known.
  const total = regularRate != null || halfRate != null ? regular * (regularRate ?? 0) + half * (halfRate ?? 0) : null;

  const details: DetailRow[] = [
    ['Order #', orderNumber(order)],
    ['Tracking #', order.trackingNo || '-'], // Always shown; "-" when there is none yet.
    ['Status', order.status ? <StatusBadge status={order.status} style={detailBadgeStyle} /> : null],
    ['Posting Date', formatDate(order.postingDate)],
    ['Delivery Date', formatDate(order.deliveryDate)],
    ['Time', join(' - ', order.timeFrom, order.timeTo)],
  ];
  const client: DetailRow[] = [
    ['Name', order.name],
    ['Phone', order.phone],
    ['Address', join(', ', join(' ', order.streetAddress, order.apartment), order.town, order.city, order.prefecture)],
    ['Postal Code', order.postalCode],
  ];
  const boxes: DetailRow[] = [
    ['Regular', regular],
    ['Regular Rate', regularRate == null ? null : formatMoney(regularRate)],
    ['Half', half],
    ['Half Rate', halfRate == null ? null : formatMoney(halfRate)],
    ['Total', total == null ? null : formatMoney(total)],
  ];
  const other: DetailRow[] = [
    ['Company', order.company],
    ['Agent', order.agent],
  ];

  return (
    <>
      <DetailSection title="Order" rows={details} />
      <DetailSection title="Client" rows={client} />
      <DetailSection title="Boxes" rows={boxes} />
      <DetailSection title="Other" rows={other} />
    </>
  );
}

/** Back to the Orders list (it is underneath when this screen was opened from it). */
const backToOrders = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

const styles = StyleSheet.create({
  message: { alignItems: 'center', gap: 12, paddingVertical: 12 },
});
