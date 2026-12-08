import type { PackageListItem } from '@/api/packages';
import type { DataTableColumn } from '@/components/AppDataTable';
import { chevronColumn } from '@/components/ChevronColumn';
import { DateStatusCell, TitleCell, topAlignedColumn } from '@/components/StackedCells';
import { boxSize, join } from '@/utils/format';

/** The package's box number, or its id when it has none. */
export const packageNumber = (pkg: PackageListItem) => pkg.boxno || `#${pkg.id}`;

/**
 * Columns that fill the width (no sideways scrolling), laid out like Pickups and Orders:
 *   Package:  box number, with the sender's name and "size · destination" under it
 *             (e.g. "REG · Manila" when `short`, i.e. phones / portrait; "REGULAR · Manila" otherwise)
 *   Created:  date created, with the status badge under it (right-aligned)
 *   >         chevron button that opens the package's details (`onOpen`)
 */
export const packageColumns = (
  onOpen: (pkg: PackageListItem) => void,
  short: boolean,
): DataTableColumn<PackageListItem>[] => [
  {
    key: 'package',
    title: 'Package',
    flex: 3,
    style: { paddingRight: 12 }, // Keeps long names off the status column.
    render: (r) => (
      <TitleCell
        title={packageNumber(r)}
        lines={[{ text: r.senderFullName ?? '' }, { text: join(' · ', boxSize(r.equivalent, short), r.destination) }]}
      />
    ),
  },
  {
    key: 'status',
    title: 'Created',
    flex: 2,
    style: topAlignedColumn,
    render: (r) => <DateStatusCell date={r.dateCreated} status={r.status} />,
  },
  chevronColumn(onOpen, (r) => `View details of package ${packageNumber(r)}`),
];
