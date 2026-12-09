import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';

import { EQUIVALENTS } from '@/api/emptyBoxes';
import { toOptions } from '@/api/lookups';
import {
  defaultPackagesFilter,
  PACKAGE_ISLANDS,
  PACKAGE_NO_APPROVED_ROLES,
  PACKAGE_ORIGINS,
  PACKAGE_PAYMENT_STATUSES,
  PACKAGE_SEARCH_BY,
  PACKAGE_YES_NO,
  PACKAGE_YES_NO_SMALL,
  type PackagesFilter,
} from '@/api/packages';
import { FORWARDERS } from '@/api/pickups';
import { DateField } from '@/components/DateField';
import { FilterDialog, FilterDialogBody, textOptions, withAll } from '@/components/FilterDialog';
import { FormRow } from '@/components/FormLayout';
import { SelectField } from '@/components/SelectField';
import { SwitchField } from '@/components/SwitchField';
import { TextField } from '@/components/TextField';
import { useAppSelector } from '@/store';
import {
  useGetAgentsQuery,
  useGetCompaniesQuery,
  useGetStatesPhQuery,
  useGetStatesQuery,
} from '@/store/api';

type Props = {
  visible: boolean;
  /** The filter the list is showing now. */
  filter: PackagesFilter;
  /** "Apply" or "Reset" pressed: the new filter. The dialog should close. */
  onApply: (filter: PackagesFilter) => void;
  onDismiss: () => void;
};

const SEARCH_BY_OPTIONS = withAll('', textOptions(PACKAGE_SEARCH_BY));
const ISLAND_OPTIONS = withAll(0, PACKAGE_ISLANDS);
const ORIGIN_OPTIONS = withAll(0, PACKAGE_ORIGINS);
const FORWARDER_OPTIONS = withAll(0, FORWARDERS);
const PAYMENT_STATUS_OPTIONS = withAll('', PACKAGE_PAYMENT_STATUSES);
const YES_NO_OPTIONS = withAll('', textOptions(PACKAGE_YES_NO));
const YES_NO_SMALL_OPTIONS = withAll('', textOptions(PACKAGE_YES_NO_SMALL));
const EQUIVALENT_OPTIONS = withAll('', textOptions(EQUIVALENTS));

/** Pop-up with the packages list's filters (the same fields as the web app's "Filter Packages"). */
export function PackageFilterDialog({ visible, filter, onApply, onDismiss }: Props) {
  return (
    <FilterDialog visible={visible} title="Filter Packages" onDismiss={onDismiss}>
      <FilterForm filter={filter} onApply={onApply} onDismiss={onDismiss} />
    </FilterDialog>
  );
}

function FilterForm({ filter, onApply, onDismiss }: Omit<Props, 'visible'>) {
  const [values, setValues] = useState<PackagesFilter>(filter);
  const update = (changes: Partial<PackagesFilter>) => setValues((v) => ({ ...v, ...changes }));
  // Like the web app: agents don't get the "Approved?" filter.
  const roles = useAppSelector((state) => state.auth.session?.user.roles) ?? [];
  const showApproved = !roles.some((role) => PACKAGE_NO_APPROVED_ROLES.includes(role));

  // Dropdown lists: prefectures load once an origin is chosen, agents once a company is.
  const states = useGetStatesQuery(values.origin || skipToken);
  const provinces = useGetStatesPhQuery();
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.companyId || skipToken);

  const apply = () => onApply({ ...values, searchValue: values.searchValue.trim() });

  return (
    <FilterDialogBody onReset={() => onApply(defaultPackagesFilter)} onApply={apply} onCancel={onDismiss}>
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
      <SwitchField
        label="Deleted Records Only"
        icon="delete-outline"
        value={values.isDeleted}
        onChange={(isDeleted) => update({ isDeleted })}
      />
      <SwitchField
        label="Is Hold?"
        icon="pause-circle-outline"
        value={values.isHold}
        onChange={(isHold) => update({ isHold })}
      />
      <DateField label="PL Date" value={values.pLDate} onChange={(pLDate) => update({ pLDate })} />
      <DateField label="Arrival Date" value={values.arrivalDate} onChange={(arrivalDate) => update({ arrivalDate })} />
      <SelectField
        label="Island Group"
        value={values.island}
        options={ISLAND_OPTIONS}
        onChange={(island) => update({ island })}
      />
      <SelectField
        label="Origin"
        value={values.origin}
        options={ORIGIN_OPTIONS}
        onChange={(origin) => update({ origin, senderState: 0 })}
      />
      <SelectField
        label="Prefecture"
        value={values.senderState}
        options={withAll(0, toOptions(states.currentData))}
        loading={states.isFetching}
        disabled={!values.origin}
        onChange={(senderState) => update({ senderState })}
      />
      <SelectField
        label="Forwarder"
        value={values.forwarder}
        options={FORWARDER_OPTIONS}
        onChange={(forwarder) => update({ forwarder })}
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
        label="Province"
        value={values.statePH}
        options={withAll(0, toOptions(provinces.data))}
        loading={provinces.isFetching}
        onChange={(statePH) => update({ statePH })}
      />
      {/* Short values: side by side even on phones. */}
      <FormRow>
        <SelectField
          label="Payment Status"
          value={values.paymentStatus}
          options={PAYMENT_STATUS_OPTIONS}
          onChange={(paymentStatus) => update({ paymentStatus })}
        />
        <SelectField
          label="Fragile?"
          value={values.isCommercial}
          options={YES_NO_OPTIONS}
          onChange={(isCommercial) => update({ isCommercial })}
        />
      </FormRow>
      <SelectField
        label="Equivalent"
        value={values.equivalent}
        options={EQUIVALENT_OPTIONS}
        onChange={(equivalent) => update({ equivalent })}
      />
      {showApproved && (
        <SelectField
          label="Approved?"
          value={values.approved}
          options={YES_NO_SMALL_OPTIONS}
          onChange={(approved) => update({ approved })}
        />
      )}
    </FilterDialogBody>
  );
}
