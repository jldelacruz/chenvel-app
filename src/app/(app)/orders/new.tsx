import { OrderFormScreen } from '@/features/orders/OrderForm';

/** Order a box (/orders/new), from the button at the bottom of Orders. */
export default function NewOrderScreen() {
  return <OrderFormScreen recordId={0} />;
}
