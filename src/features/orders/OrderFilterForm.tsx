import { skipToken } from '@reduxjs/toolkit/query';
import { Children, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Text, TextInput, useTheme } from 'react-native-paper';

import {
  ORDER_PAYMENT_STATUSES,
  ORDER_SEARCH_BY,
  ORDER_STATUSES,
  YES_NO,
  countEmptyBoxFilters,
  defaultEmptyBoxFilter,
  type EmptyBoxFilter,
} from '@/api/emptyBoxes';
import { JAPAN_COUNTRY_ID, toOptions } from '@/api/lookups';
import { DateField } from '@/components/DateField';
import { FormModal } from '@/components/FormModal';
import { SelectField, type SelectOption } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useGetAgentsQuery, useGetCompaniesQuery, useGetStatesQuery } from '@/store/api';

/** Puts an "All" choice (the "no filter" value) in front, so a filter can be taken off again. */
const withAll = <V extends string | number>(all: V, options: SelectOption<V>[]): SelectOption<V>[] => [
  { value: all, label: 'All' },
  ...options,
];
const textOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));

const SEARCH_BY_OPTIONS: SelectOption<string>[] = [{ value: '', label: 'Any' }, ...ORDER_SEARCH_BY];
const STATUS_OPTIONS = withAll('', textOptions(ORDER_STATUSES));
const PAYMENT_OPTIONS = withAll('', textOptions(ORDER_PAYMENT_STATUSES));
const YES_NO_OPTIONS = withAll('', textOptions(YES_NO));

/** From this window width up, fields sit two per row. */
const TWO_COLUMNS = 600;

type Props = {
  /** The filter currently applied to the table. */
  filter: EmptyBoxFilter;
  /** Called with the new filter when "Apply" is pressed. */
  onApply: (filter: EmptyBoxFilter) => void;
  onClose: () => void;
};

/**
 * "Filter Orders" pop-up. Changes only take effect on "Apply". Mount it only while open, so it
 * always starts from the filter that is applied.
 */
export function OrderFilterForm({ filter, onApply, onClose }: Props) {
  const [values, setValues] = useState<EmptyBoxFilter>(filter);
  const update = (changes: Partial<EmptyBoxFilter>) => setValues((v) => ({ ...v, ...changes }));

  // Agents load once a company is chosen.
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.companyId || skipToken);
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);

  const searchByLabel = ORDER_SEARCH_BY.find((o) => o.value === values.searchBy)?.label;

  const apply = () => {
    const searchValue = values.searchValue.trim();
    // "Search by" without search text is not a filter.
    onApply({ ...values, searchValue, searchBy: searchValue ? values.searchBy : '' });
    onClose();
  };

  return (
    <FormModal
      visible
      title="Filter Orders"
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
            onPress={() => setValues(defaultEmptyBoxFilter)}
            disabled={countEmptyBoxFilters(values) === 0}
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

      <Section title="Dates">
        <Row>
          <DateField
            label="Posting Date Start"
            value={values.postingDate}
            onChange={(postingDate) => update({ postingDate })}
          />
          <DateField
            label="Posting Date End"
            value={values.postingDateEnd}
            onChange={(postingDateEnd) => update({ postingDateEnd })}
          />
        </Row>
        <Row>
          <DateField
            label="Delivery Date"
            value={values.deliveryDate}
            onChange={(deliveryDate) => update({ deliveryDate })}
          />
          <SelectField
            label="Prefecture"
            value={values.prefecture}
            options={withAll(0, toOptions(states.data))}
            loading={states.isFetching}
            onChange={(prefecture) => update({ prefecture })}
            searchable
          />
        </Row>
      </Section>

      <Section title="Status">
        <Row>
          <SelectField
            label="Status"
            value={values.status}
            options={STATUS_OPTIONS}
            onChange={(status) => update({ status })}
          />
          <SelectField
            label="Payment Status"
            value={values.paymentStatus}
            options={PAYMENT_OPTIONS}
            onChange={(paymentStatus) => update({ paymentStatus })}
          />
        </Row>
        <Row>
          <SelectField label="COD?" value={values.cod} options={YES_NO_OPTIONS} onChange={(cod) => update({ cod })} />
          <SelectField
            label="With Ecollect?"
            value={values.isEcollect}
            options={YES_NO_OPTIONS}
            onChange={(isEcollect) => update({ isEcollect })}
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
