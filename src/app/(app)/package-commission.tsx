import type { PackageCommission } from '@/api/commission';
import type { DataTableColumn } from '@/components/AppDataTable';
import { TitleCell } from '@/components/StackedCells';
import { commissionColumn, commissionMoney, CommissionDetailsScreen } from '@/features/commission/CommissionDetailsScreen';
import { useGetPackageCommissionsQuery } from '@/store/api';
import { join } from '@/utils/format';

/**
 * Columns that fill the width, laid out like Pickups / Orders:
 *   Package:     box number, with the sender and destination under it
 *   Payor, Payable, Applied: wide windows only
 *   Commission:  the package's commission
 */
const columns = (compact: boolean): DataTableColumn<PackageCommission>[] => [
  {
    key: 'package',
    title: 'Package',
    flex: 3,
    style: { paddingRight: 12 }, // Keeps long names off the next column.
    render: (r) => <TitleCell title={r.boxno} lines={[{ text: r.sender ?? '' }, { text: r.destination ?? '' }]} />,
  },
  { key: 'payor', title: 'Payor', flex: 2, hidden: compact, value: (r) => r.payor || '-' },
  { key: 'payable', title: 'Payable', flex: 2, numeric: true, hidden: compact, value: (r) => commissionMoney(r.totalPayable) },
  { key: 'applied', title: 'Applied', flex: 2, numeric: true, hidden: compact, value: (r) => commissionMoney(r.totalApplied) },
  commissionColumn<PackageCommission>(),
];

const rowLabel = (r: PackageCommission) => join(', ', r.boxno, r.sender, r.destination);

/**
 * Package Commission Details (opened from the Packages card on the Commission screen): the packages
 * the company earned commission on, from GET /commission/package/details(/count).
 */
export default function PackageCommissionDetailsScreen() {
  return (
    <CommissionDetailsScreen
      kind="package"
      useList={useGetPackageCommissionsQuery}
      columns={columns}
      rowLabel={rowLabel}
      icon="package-variant-closed"
      title="Package Commission"
      subtitle="The packages you earned commission on."
      emptyText="No package commission yet."
    />
  );
}
