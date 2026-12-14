import { router } from 'expo-router';

import { commissionText, useCommission } from '@/features/commission/useCommission';
import { formatMoney } from '@/utils/format';

import { HeroBanner } from './HeroBanner';

/**
 * Home's commission banner: the company's commission (package + empty-box parts, see
 * useCommission) on the brand gradient. Pressing it opens the Commission screen with the parts.
 */
export function CommissionHero() {
  const commission = useCommission();
  const shown = commissionText(commission.total, commission.loading, formatMoney);

  return (
    <HeroBanner
      icon="hand-coin-outline"
      label="Commission"
      value={shown}
      accessibilityLabel={commission.loading ? 'Commission loading. View details' : `Commission ${shown}. View details`}
      onPress={() => router.push('/commission')}
    />
  );
}
