import type { Pickup } from '@/api/pickups';
import type { DataTableColumn } from '@/components/AppDataTable';
import { chevronColumn } from '@/components/ChevronColumn';
import { boxCountsLine, DateStatusCell, TitleCell, topAlignedColumn } from '@/components/StackedCells';

/**
 * Columns that fill the width (no sideways scrolling):
 *   Pickup:   tracking number, with the client's full name and box counts under it
 *             (REG / HLF when `short`, i.e. phones / portrait; REGULAR / HALF otherwise)
 *   Pick-Up:  pickup date, with the status under it (right-aligned)
 *   >         chevron button that opens the pickup's details (`onOpen`)
 */
export const pickupColumns = (onOpen: (pickup: Pickup) => void, short: boolean): DataTableColumn<Pickup>[] => [
  {
    key: 'pickup',
    title: 'Pickup',
    flex: 3,
    style: { paddingRight: 12 }, // Keeps long names off the date column.
    render: (r) => (
      <TitleCell
        title={r.trackingNo}
        lines={[{ text: r.pickUpFullName ?? '' }, boxCountsLine(r.pickupBoxRegQty, r.pickupBoxHalfQty, short)]}
      />
    ),
  },
  { key: 'schedule', title: 'Pick-Up', flex: 2, style: topAlignedColumn, render: (r) => <DateStatusCell date={r.datePickup} status={r.status} /> },
  chevronColumn(onOpen, (r) => `View details of pickup ${r.trackingNo ?? ''}`.trim()),
];
