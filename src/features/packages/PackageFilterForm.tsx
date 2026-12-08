import { Children, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Switch, Text, TextInput, TouchableRipple, useTheme } from 'react-native-paper';

import { toOptions } from '@/api/lookups';
import {
  PACKAGE_SEARCH_BY,
  PACKAGE_STATUSES,
  countPackageFilters,
  defaultPackageListFilter,
  type PackageListFilter,
} from '@/api/packages';
import { DateField } from '@/components/DateField';
import { FormModal } from '@/components/FormModal';
import { SelectField, type SelectOption } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useGetStatesPhQuery, useGetStatesQuery } from '@/store/api';

/** Puts an "All" choice (the "no filter" value) in front, so a filter can be taken off again. */
const withAll = <V extends string | number>(all: V, options: SelectOption<V>[]): SelectOption<V>[] => [
  { value: all, label: 'All' },
  ...options,
];

const SEARCH_BY_OPTIONS: SelectOption<string>[] = [{ value: '', label: 'Any' }, ...PACKAGE_SEARCH_BY];
const STATUS_OPTIONS = withAll(
  '',
  PACKAGE_STATUSES.map((s) => ({ value: s, label: s })),
);

/** From this window width up, fields sit two per row. */
const TWO_COLUMNS = 600;

type Props = {
  /** The filter currently applied to the table. */
  filter: PackageListFilter;
  /** Called with the new filter when "Apply" is pressed. */
  onApply: (filter: PackageListFilter) => void;
  onClose: () => void;
};

/**
 * "Filter Packages" pop-up. Changes only take effect on "Apply". Mount it only while open, so it
 * always starts from the filter that is applied.
 */
export function PackageFilterForm({ filter, onApply, onClose }: Props) {
  const theme = useTheme();
  const [values, setValues] = useState<PackageListFilter>(filter);
  const update = (changes: Partial<PackageListFilter>) => setValues((v) => ({ ...v, ...changes }));

  // The origin is always Japan, so these are Japan's prefectures.
  const prefectures = useGetStatesQuery(values.origin);
  const provinces = useGetStatesPhQuery();

  const searchByLabel = PACKAGE_SEARCH_BY.find((o) => o.value === values.searchBy)?.label;

  const apply = () => {
    const searchValue = values.searchValue.trim();
    // "Search by" without search text is not a filter.
    onApply({ ...values, searchValue, searchBy: searchValue ? values.searchBy : '' });
    onClose();
  };

  return (
    <FormModal
      visible
      title="Filter Packages"
      onDismiss={onClose}
      onSubmit={apply}
      submitLabel="Apply"
      submitIcon="check"
      maxWidth={720}
      footer={
        <View style={styles.footer}>
          <Button
            mode="text"
            icon="filter-remove-outline"
            onPress={() => setValues(defaultPackageListFilter)}
            disabled={countPackageFilters(values) === 0}
          >
            Clear all
          </Button>
        </View>
      }
    >
      <Section title="Search">
        <Row>
          <SelectField
            label="Search By"
            value={values.searchBy}
            options={SEARCH_BY_OPTIONS}
            onChange={(searchBy) => update({ searchBy })}
            searchable={false}
          />
          <TextField
            label="Search"
            placeholder={`Input ${searchByLabel ? searchByLabel.toLowerCase() : 'keyword'} ...`}
            value={values.searchValue}
            onChangeText={(searchValue) => update({ searchValue })}
            left={<TextInput.Icon icon="magnify" />}
            returnKeyType="search"
            onSubmitEditing={apply}
          />
        </Row>
      </Section>

      <Section title="Package">
        <Row>
          <SelectField
            label="Status"
            value={values.status}
            options={STATUS_OPTIONS}
            onChange={(status) => update({ status })}
          />
          {/* The whole row is the switch, so it is easy to tap. */}
          <TouchableRipple
            onPress={() => update({ isHold: !values.isHold })}
            accessibilityRole="switch"
            accessibilityState={{ checked: values.isHold }}
            accessibilityLabel="On hold only"
            style={[styles.switchRow, { borderColor: theme.colors.outline, borderRadius: theme.roundness }]}
          >
            <>
              <Text variant="bodyLarge">On hold only</Text>
              {/* pointerEvents none: the row gets the tap, so it isn't handled twice. */}
              <View pointerEvents="none">
                <Switch value={values.isHold} />
              </View>
            </>
          </TouchableRipple>
        </Row>
      </Section>

      <Section title="Dates">
        <Row>
          <DateField label="PL Date" value={values.pLDate} onChange={(pLDate) => update({ pLDate })} />
          <DateField
            label="Arrival Date"
            value={values.arrivalDate}
            onChange={(arrivalDate) => update({ arrivalDate })}
          />
        </Row>
      </Section>

      <Section title="Location">
        <Row>
          <SelectField
            label="Prefecture (from)"
            value={values.senderState}
            options={withAll(0, toOptions(prefectures.data))}
            loading={prefectures.isFetching}
            onChange={(senderState) => update({ senderState })}
            searchable
          />
          <SelectField
            label="Province (to)"
            value={values.statePH}
            options={withAll(0, toOptions(provinces.data))}
            loading={provinces.isFetching}
            onChange={(statePH) => update({ statePH })}
            searchable
          />
        </Row>
      </Section>
    </FormModal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

/** Two fields side by side (equal width); one under the other on phones. */
function Row({ children }: { children: ReactNode }) {
  const sideBySide = useWindowDimensions().width >= TWO_COLUMNS;
  return (
    <View style={sideBySide ? styles.row : styles.stack}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={sideBySide && styles.cell}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'flex-start' },
  section: { gap: 12, marginBottom: 8 },
  sectionTitle: { letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stack: { gap: 12 },
  cell: { flex: 1 },
  // Same height and outline as the fields next to it (Paper's outlined inputs are 56 high, 6 above for the label).
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    marginTop: 6,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
});
