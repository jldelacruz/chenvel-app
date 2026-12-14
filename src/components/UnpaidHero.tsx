import { router } from 'expo-router';

import { useUnpaidTotal } from '@/features/packages/useUnpaidTotal';
import { formatMoney } from '@/utils/format';

import { HeroBanner } from './HeroBanner';

/** Orange to red: money still owed, set apart from the blue commission banner. */
const UNPAID_COLORS = ['#FB923C', '#DC2626'] as const;

/**
 * Home's unpaid banner, under the commission one: the user's unpaid total (see useUnpaidTotal).
 * Pressing it opens Packages showing the unpaid ones.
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
      accessibilityLabel={loading ? 'Unpaid loading. View packages' : `Unpaid ${shown}. View packages`}
      onPress={() => router.navigate({ pathname: '/packages', params: { paymentStatus: 'UNPAID' } })}
      colors={UNPAID_COLORS}
    />
  );
}
