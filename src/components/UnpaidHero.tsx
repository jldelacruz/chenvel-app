import { router } from 'expo-router';

import { useUnpaidTotal } from '@/features/packages/useUnpaidTotal';
import { formatMoney } from '@/utils/format';

import { HeroBanner } from './HeroBanner';

/** Orange to red: money still owed, set apart from the blue commission banner. */
const UNPAID_COLORS = ['#FB923C', '#DC2626'] as const;

/**
 * Home's unpaid banner, beside the commission one: the user's unpaid total (see useUnpaidTotal).
 * Pressing it opens the Unpaid screen with the total of each status.
 */
export function UnpaidHero() {
  const { total, loading } = useUnpaidTotal();
  // "…" while loading, "—" when it couldn't be loaded.
  const shown = loading ? '…' : total == null ? '—' : formatMoney(total);

  return (
    <HeroBanner
      icon="cash-clock"
      label="Unpaid"
      value={shown}
      accessibilityLabel={loading ? 'Unpaid loading. View details' : `Unpaid ${shown}. View details`}
      onPress={() => router.push('/unpaid')}
      colors={UNPAID_COLORS}
    />
  );
}
