import type { EmptyBoxCommission } from '@/api/commission';
import type { DataTableColumn } from '@/components/AppDataTable';
import { boxCountsLine, TitleCell } from '@/components/StackedCells';
import { commissionColumn, commissionMoney, CommissionDetailsScreen } from '@/features/commission/CommissionDetailsScreen';
import { useGetEmptyBoxCommissionsQuery } from '@/store/api';
import { join } from '@/utils/format';

/**
 * Columns that fill the width, laid out like the package list (and Orders):
 *   Order:       order number, with the client's name and box counts under it
 *                (REG / HLF when `compact`, i.e. phones / portrait; REGULAR / HALF otherwise)
 *   Payable, Paid: wide windows only
 *   Commission:  the order's commission
 */
const columns = (compact: boolean): DataTableColumn<EmptyBoxCommission>[] => [
  {
    key: 'order',
    title: 'Order',
    flex: 3,
    style: { paddingRight: 12 }, // Keeps long names off the next column.
    render: (r) => (
      <TitleCell title={r.orderNumber} lines={[{ text: r.clientName ?? '' }, boxCountsLine(r.regQty, r.halfQty, compact)]} />
    ),
  },
  { key: 'payable', title: 'Payable', flex: 2, numeric: true, hidden: compact, value: (r) => commissionMoney(r.payable) },
  { key: 'paid', title: 'Paid', flex: 2, numeric: true, hidden: compact, value: (r) => commissionMoney(r.paid) },
  commissionColumn<EmptyBoxCommission>(),
];

const rowLabel = (r: EmptyBoxCommission) =>
  join(', ', r.orderNumber, r.clientName, `regular ${r.regQty ?? 0}, half ${r.halfQty ?? 0}`);

/**
 * Empty Box Commission Details (opened from the Empty Boxes card on the Commission screen): the
 * empty-box orders the company earned commission on, from GET /commission/emptybox/details(/count).
 */
export default function EmptyBoxCommissionDetailsScreen() {
  return (
    <CommissionDetailsScreen
      kind="emptybox"
      useList={useGetEmptyBoxCommissionsQuery}
      columns={columns}
      rowLabel={rowLabel}
      icon="cart-outline"
      title="Empty Box Commission"
      subtitle="The empty box orders you earned commission on."
      emptyText="No empty box commission yet."
    />
  );
}
