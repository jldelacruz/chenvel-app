import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';

import {
  defaultOrderFilter,
  ORDER_PAYMENT_STATUSES,
  ORDER_SEARCH_BY,
  ORDER_STATUSES,
  ORDER_YES_NO,
  type OrderFilter,
} from '@/api/emptyBoxes';
import { JAPAN_COUNTRY_ID, toOptions } from '@/api/lookups';
import { DateField } from '@/components/DateField';
import { FilterDialog, FilterDialogBody, textOptions, withAll } from '@/components/FilterDialog';
import { FormRow } from '@/components/FormLayout';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useGetAgentsQuery, useGetCompaniesQuery, useGetStatesQuery } from '@/store/api';

type Props = {
  visible: boolean;
  /** The filter the list is showing now. */
  filter: OrderFilter;
  /** "Apply" or "Reset" pressed: the new filter. The dialog should close. */
  onApply: (filter: OrderFilter) => void;
  onDismiss: () => void;
};

const SEARCH_BY_OPTIONS = withAll('', ORDER_SEARCH_BY);
const STATUS_OPTIONS = withAll('', textOptions(ORDER_STATUSES));
const PAYMENT_STATUS_OPTIONS = withAll('', textOptions(ORDER_PAYMENT_STATUSES));
const YES_NO_OPTIONS = withAll('', ORDER_YES_NO);

/** Pop-up with the orders list's filters (the same fields as the web app's "Filter Orders"). */
export function OrderFilterDialog({ visible, filter, onApply, onDismiss }: Props) {
  return (
    <FilterDialog visible={visible} title="Filter Orders" onDismiss={onDismiss}>
      <FilterForm filter={filter} onApply={onApply} onDismiss={onDismiss} />
    </FilterDialog>
  );
}

function FilterForm({ filter, onApply, onDismiss }: Omit<Props, 'visible'>) {
  const [values, setValues] = useState<OrderFilter>(filter);
  const update = (changes: Partial<OrderFilter>) => setValues((v) => ({ ...v, ...changes }));

  // Dropdown lists: agents load once a company is chosen.
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.companyId || skipToken);

  const apply = () => onApply({ ...values, searchValue: values.searchValue.trim() });

  return (
    <FilterDialogBody onReset={() => onApply(defaultOrderFilter)} onApply={apply} onCancel={onDismiss}>
      <SelectField
        label="Search By"
        value={values.searchBy}
        options={SEARCH_BY_OPTIONS}
        onChange={(searchBy) => update({ searchBy })}
      />
      <TextField
        label="Search"
        icon="magnify"
        placeholder={`Input ${values.searchBy ? values.searchBy.toLowerCase() : 'keyword'} ...`}
        value={values.searchValue}
        onChangeText={(searchValue) => update({ searchValue })}
        onSubmitEditing={apply}
        returnKeyType="search"
        autoCapitalize="characters"
      />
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
      <DateField
        label="Delivery Date"
        value={values.deliveryDate}
        onChange={(deliveryDate) => update({ deliveryDate })}
      />
      <SelectField
        label="Company"
        value={values.companyId}
        options={withAll(0, toOptions(companies.data))}
        loading={companies.isFetching}
        onChange={(companyId) => update({ companyId, agentId: 0 })}
      />
      <SelectField
        label="Agent"
        value={values.agentId}
        options={withAll(0, toOptions(agents.currentData))}
        loading={agents.isFetching}
        disabled={!values.companyId}
        onChange={(agentId) => update({ agentId })}
      />
      <SelectField
        label="Prefecture"
        value={values.prefecture}
        options={withAll(0, toOptions(states.data))}
        loading={states.isFetching}
        onChange={(prefecture) => update({ prefecture })}
      />
      <SelectField label="Status" value={values.status} options={STATUS_OPTIONS} onChange={(status) => update({ status })} />
      <SelectField
        label="Payment Status"
        value={values.paymentStatus}
        options={PAYMENT_STATUS_OPTIONS}
        onChange={(paymentStatus) => update({ paymentStatus })}
      />
      {/* Short values: side by side even on phones. */}
      <FormRow>
        <SelectField label="COD?" value={values.cod} options={YES_NO_OPTIONS} onChange={(cod) => update({ cod })} />
        <SelectField
          label="With Ecollect?"
          value={values.isEcollect}
          options={YES_NO_OPTIONS}
          onChange={(isEcollect) => update({ isEcollect })}
        />
      </FormRow>
    </FilterDialogBody>
  );
}
