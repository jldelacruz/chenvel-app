import { useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { PickupFormScreen } from '@/features/pickups/PickupForm';

/** Edit a pickup (/pickups/123/edit), from Pickup Details or a row on Pickups. */
export default function EditPickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pickupId = Number(id);
  if (!Number.isInteger(pickupId) || pickupId <= 0) {
    return (
      <Screen title="Edit Pickup" icon="pencil-outline" wide>
        <EmptyState icon="truck-remove-outline" message="This pickup link isn’t valid." />
      </Screen>
    );
  }
  return <PickupFormScreen recordId={pickupId} />;
}
