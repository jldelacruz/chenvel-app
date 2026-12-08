import { PickupFormScreen } from '@/features/pickups/PickupForm';

/** Schedule a new pickup (/pickups/new), from the button at the bottom of Pickups. */
export default function NewPickupScreen() {
  return <PickupFormScreen recordId={0} />;
}
