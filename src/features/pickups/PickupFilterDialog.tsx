import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';

import { JAPAN_COUNTRY_ID, toOptions } from '@/api/lookups';
import {
  defaultPickupFilter,
  FORWARDERS,
  PICKUP_PAYMENT_STATUSES,
  PICKUP_PRIVATE_OPTIONS,
  PICKUP_SEARCH_BY,
  PICKUP_STATUSES,
  type PickupFilter,
} from '@/api/pickups';
import { DateField } from '@/components/DateField';
import { FilterDialog, FilterDialogBody, textOptions, withAll } from '@/components/FilterDialog';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useGetAgentsQuery, useGetCitiesQuery, useGetCompaniesQuery, useGetStatesQuery } from '@/store/api';

type Props = {
  visible: boolean;
  /** The filter the list is showing now. */
  filter: PickupFilter;
  /** "Apply" or "Reset" pressed: the new filter. The dialog should close. */
  onApply: (filter: PickupFilter) => void;
  onDismiss: () => void;
};

const FORWARDER_OPTIONS = withAll(0, FORWARDERS);
const SEARCH_BY_OPTIONS = withAll('', PICKUP_SEARCH_BY);
const STATUS_OPTIONS = withAll('', textOptions(PICKUP_STATUSES));
const PAYMENT_STATUS_OPTIONS = withAll('', textOptions(PICKUP_PAYMENT_STATUSES));
const PRIVATE_OPTIONS = withAll('', PICKUP_PRIVATE_OPTIONS);

/** Pop-up with the pickup list's filters (the same fields as the web app's "Filter Pick-Up"). */
export function PickupFilterDialog({ visible, filter, onApply, onDismiss }: Props) {
  return (
    <FilterDialog visible={visible} title="Filter Pickups" onDismiss={onDismiss}>
      <FilterForm filter={filter} onApply={onApply} onDismiss={onDismiss} />
    </FilterDialog>
  );
}

function FilterForm({ filter, onApply, onDismiss }: Omit<Props, 'visible'>) {
  const [values, setValues] = useState<PickupFilter>(filter);
  const update = (changes: Partial<PickupFilter>) => setValues((v) => ({ ...v, ...changes }));

  // Dropdown lists: cities load once a prefecture is chosen, agents once a company is.
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);
  const cities = useGetCitiesQuery(values.prefecture || skipToken);
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.companyId || skipToken);

  const apply = () => onApply({ ...values, searchValue: values.searchValue.trim() });

  return (
    <FilterDialogBody onReset={() => onApply(defaultPickupFilter)} onApply={apply} onCancel={onDismiss}>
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
      <DateField label="Pick-Up Date Start" value={values.datePickup} onChange={(datePickup) => update({ datePickup })} />
      <DateField
        label="Pick-Up Date End"
        value={values.datePickupEnd}
        onChange={(datePickupEnd) => update({ datePickupEnd })}
      />
      <SelectField
        label="Forwarder"
        value={values.forwarder}
        options={FORWARDER_OPTIONS}
        onChange={(forwarder) => update({ forwarder })}
      />
      <SelectField
        label="Prefecture"
        value={values.prefecture}
        options={withAll(0, toOptions(states.data))}
        loading={states.isFetching}
        onChange={(prefecture) => update({ prefecture, city: 0 })}
      />
      <SelectField
        label="City"
        value={values.city}
        options={withAll(0, toOptions(cities.currentData))}
        loading={cities.isFetching}
        disabled={!values.prefecture}
        onChange={(city) => update({ city })}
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
      <SelectField label="Status" value={values.status} options={STATUS_OPTIONS} onChange={(status) => update({ status })} />
      <SelectField
        label="Empty Box Payment Status"
        value={values.paymentStatus}
        options={PAYMENT_STATUS_OPTIONS}
        onChange={(paymentStatus) => update({ paymentStatus })}
      />
      <SelectField
        label="Is Private?"
        value={values.isPrivate}
        options={PRIVATE_OPTIONS}
        onChange={(isPrivate) => update({ isPrivate })}
      />
    </FilterDialogBody>
  );
}
