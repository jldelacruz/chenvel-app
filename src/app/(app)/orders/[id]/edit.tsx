import { useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { OrderFormScreen } from '@/features/orders/OrderForm';

/** Edit an order (/orders/123/edit), from Order Details or a row on Orders. */
export default function EditOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return (
      <Screen title="Edit Order" icon="pencil-outline" wide>
        <EmptyState icon="cart-off" message="This order link isn’t valid." />
      </Screen>
    );
  }
  return <OrderFormScreen recordId={orderId} />;
}
