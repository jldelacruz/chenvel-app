import { skipToken } from '@reduxjs/toolkit/query';
import { Children, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Text, TextInput, useTheme } from 'react-native-paper';

import { JAPAN_COUNTRY_ID, toOptions } from '@/api/lookups';
import {
  FORWARDERS,
  PICKUP_PAYMENT_STATUSES,
  PICKUP_PRIVATE_OPTIONS,
  PICKUP_SEARCH_BY,
  PICKUP_STATUSES,
  countPickupFilters,
  defaultPickupFilter,
  type PickupFilter,
} from '@/api/pickups';
import { DateField } from '@/components/DateField';
import { FormModal } from '@/components/FormModal';
import { SelectField, type SelectOption } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useGetAgentsQuery, useGetCitiesQuery, useGetCompaniesQuery, useGetStatesQuery } from '@/store/api';

/** Puts an "All" choice (the "no filter" value) in front, so a filter can be taken off again. */
const withAll = <V extends string | number>(all: V, options: SelectOption<V>[]): SelectOption<V>[] => [
  { value: all, label: 'All' },
  ...options,
];
const textOptions = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));

const FORWARDER_OPTIONS = withAll(0, FORWARDERS);
const STATUS_OPTIONS = withAll('', textOptions(PICKUP_STATUSES));
const PAYMENT_OPTIONS = withAll('', textOptions(PICKUP_PAYMENT_STATUSES));
const PRIVATE_OPTIONS = withAll('', PICKUP_PRIVATE_OPTIONS);
const SEARCH_BY_OPTIONS = withAll('', textOptions(PICKUP_SEARCH_BY)).map((o) =>
  o.value === '' ? { ...o, label: 'Any' } : o,
);

/** From this window width up, fields sit two per row. */
const TWO_COLUMNS = 600;

type Props = {
  /** The filter currently applied to the table. */
  filter: PickupFilter;
  /** Called with the new filter when "Apply" is pressed. */
  onApply: (filter: PickupFilter) => void;
  onClose: () => void;
};

/**
 * "Filter Pick-Ups" pop-up. Changes only take effect on "Apply". Mount it only while open, so it
 * always starts from the filter that is applied.
 */
export function PickupFilterForm({ filter, onApply, onClose }: Props) {
  const [values, setValues] = useState<PickupFilter>(filter);
  const update = (changes: Partial<PickupFilter>) => setValues((v) => ({ ...v, ...changes }));

  // Dropdown lists: agents load once a company is chosen, cities once a prefecture is chosen.
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.companyId || skipToken);
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);
  const cities = useGetCitiesQuery(values.prefecture || skipToken);

  const active = countPickupFilters(values);

  const apply = () => {
    const searchValue = values.searchValue.trim();
    // "Search by" without search text is not a filter.
    onApply({ ...values, searchValue, searchBy: searchValue ? values.searchBy : '' });
    onClose();
  };

  return (
    <FormModal
      visible
      title="Filter Pick-Ups"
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
            onPress={() => setValues(defaultPickupFilter)}
            disabled={active === 0}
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
          />
          <TextField
            label="Search"
            placeholder={`Input ${values.searchBy ? values.searchBy.toLowerCase() : 'keyword'} ...`}
            value={values.searchValue}
            onChangeText={(searchValue) => update({ searchValue })}
            left={<TextInput.Icon icon="magnify" />}
            returnKeyType="search"
            onSubmitEditing={apply}
          />
        </Row>
      </Section>

      <Section title="Schedule">
        <Row>
          <DateField
            label="Pick-Up Date Start"
            value={values.datePickup}
            onChange={(datePickup) => update({ datePickup })}
          />
          <DateField
            label="Pick-Up Date End"
            value={values.datePickupEnd}
            onChange={(datePickupEnd) => update({ datePickupEnd })}
          />
        </Row>
        <Row>
          <SelectField
            label="Status"
            value={values.status}
            options={STATUS_OPTIONS}
            onChange={(status) => update({ status })}
          />
          <SelectField
            label="Is Private?"
            value={values.isPrivate}
            options={PRIVATE_OPTIONS}
            onChange={(isPrivate) => update({ isPrivate })}
          />
        </Row>
        <Row>
          <SelectField
            label="Forwarder"
            value={values.forwarder}
            options={FORWARDER_OPTIONS}
            onChange={(forwarder) => update({ forwarder })}
            searchable
          />
          <SelectField
            label="Empty Box Payment Status"
            value={values.paymentStatus}
            options={PAYMENT_OPTIONS}
            onChange={(paymentStatus) => update({ paymentStatus })}
          />
        </Row>
      </Section>

      <Section title="Location">
        <Row>
          <SelectField
            label="Prefecture"
            value={values.prefecture}
            options={withAll(0, toOptions(states.data))}
            loading={states.isFetching}
            onChange={(prefecture) => update({ prefecture, city: 0 })}
            searchable
          />
          <SelectField
            label="City"
            value={values.city}
            options={withAll(0, toOptions(cities.currentData))}
            loading={cities.isFetching}
            disabled={!values.prefecture}
            onChange={(city) => update({ city })}
            searchable
          />
        </Row>
      </Section>

      <Section title="Company">
        <Row>
          <SelectField
            label="Company"
            value={values.companyId}
            options={withAll(0, toOptions(companies.data))}
            loading={companies.isFetching}
            onChange={(companyId) => update({ companyId, agentId: 0 })}
            searchable
          />
          <SelectField
            label="Agent"
            value={values.agentId}
            options={withAll(0, toOptions(agents.currentData))}
            loading={agents.isFetching}
            disabled={!values.companyId}
            onChange={(agentId) => update({ agentId })}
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
});
