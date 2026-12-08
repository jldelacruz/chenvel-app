import { orderNumber, type EmptyBoxOrder } from '@/api/emptyBoxes';
import type { DataTableColumn } from '@/components/AppDataTable';
import { chevronColumn } from '@/components/ChevronColumn';
import { boxCountsLine, DateStatusCell, TitleCell, topAlignedColumn } from '@/components/StackedCells';

/**
 * Columns that fill the width (no sideways scrolling), laid out like Pickups:
 *   Order:     order number, with the client's name and box counts under it
 *              (REG / HLF when `short`, i.e. phones / portrait; REGULAR / HALF otherwise)
 *   Delivery:  delivery date, with the status under it when the server sends one (right-aligned)
 *   >          chevron button that opens the order's details (`onOpen`)
 */
export const orderColumns = (
  onOpen: (order: EmptyBoxOrder) => void,
  short: boolean,
): DataTableColumn<EmptyBoxOrder>[] => [
  {
    key: 'order',
    title: 'Order',
    flex: 3,
    style: { paddingRight: 12 }, // Keeps long names off the date column.
    render: (r) => (
      <TitleCell title={orderNumber(r)} lines={[{ text: r.name ?? '' }, boxCountsLine(r.regQty, r.halfQty, short)]} />
    ),
  },
  {
    key: 'delivery',
    title: 'Delivery',
    flex: 2,
    style: topAlignedColumn,
    render: (r) => <DateStatusCell date={r.deliveryDate} status={r.status} />,
  },
  chevronColumn(onOpen, (r) => `View details of order ${orderNumber(r)}`),
];
