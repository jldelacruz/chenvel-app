import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, useTheme } from 'react-native-paper';

import { JAPAN_COUNTRY_ID, toOptions, type Town } from '@/api/lookups';
import {
  FORWARDERS,
  LOCKED_PICKUP_STATUSES,
  PICKUP_STATUSES,
  PICKUP_TIMES_FROM,
  PICKUP_TIMES_TO,
  PRIVATE_TIME_FROM,
  PRIVATE_TIME_TO,
  SAGAWA_FORWARDER_ID,
} from '@/api/pickups';
import { BlockButton } from '@/components/BlockButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateField } from '@/components/DateField';
import { EmptyState } from '@/components/EmptyState';
import { FormBanner, FormNotice, FormRow, FormSection } from '@/components/FormLayout';
import { Screen } from '@/components/Screen';
import { SelectField } from '@/components/SelectField';
import { SwitchField } from '@/components/SwitchField';
import { TextField } from '@/components/TextField';
import {
  errorMessage,
  useAddPickupMutation,
  useGetPickupQuery,
  useUpdatePickupMutation,
  useGetCitiesQuery,
  useGetCreditLimitQuery,
  useGetStatesQuery,
  useGetTownsQuery,
  useLazyGetLastPickupByPhoneQuery,
  useLazyGetTownByIdQuery,
  useLazyGetTownByPostalQuery,
} from '@/store/api';
import { useAppSelector } from '@/store';
import { formatMoney } from '@/utils/format';

import {
  checkPickupRules,
  emptyBoxTotal,
  emptyPickupForm,
  fromPickupRecord,
  toNewPickup,
  validatePickup,
  type PickupFormErrors,
  type PickupFormValues,
} from './pickupFormModel';

const timeOptions = (times: string[]) => times.map((t) => ({ value: t, label: t }));
const FROM_OPTIONS = timeOptions(PICKUP_TIMES_FROM);
const TO_OPTIONS = timeOptions(PICKUP_TIMES_TO);
const STATUS_OPTIONS = PICKUP_STATUSES.map((s) => ({ value: s, label: s }));

const digits = (s: string) => s.replace(/\D/g, '');

type Notice = { type: 'success' | 'error'; text: string } | null;

/**
 * The pickup form as its own screen: "Schedule a Pickup" (recordId 0, /pickups/new) or
 * "Edit Pickup" (/pickups/123/edit). Phone / portrait first: one column of fields with the save
 * button pinned at the bottom. On web / landscape it is as wide as the other screens (`wide`).
 */
export function PickupFormScreen({ recordId }: { recordId: number }) {
  const theme = useTheme();
  // Always load the latest copy of the record, not a cached one.
  const record = useGetPickupQuery(recordId || skipToken, { refetchOnMountOrArgChange: true });
  const newForm = useNewPickupForm();

  if (!recordId) return <PickupFormContent recordId={0} initialValues={newForm} />;

  if (record.currentData) {
    return <PickupFormContent recordId={recordId} initialValues={fromPickupRecord(record.currentData)} />;
  }

  // Loading the record, or it failed to load.
  return (
    <Screen title="Edit Pickup" icon="pencil-outline" subtitle={`Pickup #${recordId}`} wide>
      <View style={styles.loading}>
        {record.isError ? (
          <>
            <EmptyState icon="alert-circle-outline" message={errorMessage(record.error)} />
            <Button mode="outlined" icon="refresh" onPress={record.refetch}>
              Try again
            </Button>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading pickup" color={theme.colors.primary} />
        )}
      </View>
    </Screen>
  );
}

function PickupFormContent({ recordId, initialValues }: { recordId: number; initialValues: PickupFormValues }) {
  const newForm = useNewPickupForm();
  const editing = recordId > 0;
  // Like the web app: picked-up or scheduled pickups can't be changed any more.
  const locked = editing && LOCKED_PICKUP_STATUSES.includes(initialValues.status);

  const [values, setValues] = useState<PickupFormValues>(initialValues);
  const [errors, setErrors] = useState<PickupFormErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [islandCharge, setIslandCharge] = useState<number | null>(null);
  const [askNoDefiniteTime, setAskNoDefiniteTime] = useState(false);

  // Company and agent aren't on the form: a new pickup gets the signed-in user's (useNewPickupForm),
  // an edited one keeps its own. Both are still sent when saving (toNewPickup).
  // Dropdown lists: each loads once its parent is chosen (prefecture -> city -> town).
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);
  const cities = useGetCitiesQuery(values.prefecture || skipToken);
  const towns = useGetTownsQuery(values.city || skipToken);
  const credit = useGetCreditLimitQuery(values.agent || skipToken);
  const [getTownById] = useLazyGetTownByIdQuery();
  const [getTownByPostal] = useLazyGetTownByPostalQuery();
  const [getLastPickup] = useLazyGetLastPickupByPhoneQuery();
  const [addPickup, { isLoading: adding }] = useAddPickupMutation();
  const [updatePickup, { isLoading: updating }] = useUpdatePickupMutation();
  const saving = adding || updating;

  const sagawa = values.forwarder === SAGAWA_FORWARDER_ID;
  const emptyBoxPayable = emptyBoxTotal(values);

  // Credit limit (same as the web app): only matters when pasabay empty boxes are ordered.
  // Near the limit: a warning. At or over it: an error, and saving is blocked.
  const { payable = 0, credit: limit = 0 } = credit.currentData ?? {};
  const creditLevel =
    emptyBoxPayable > 0 && payable !== 0 && limit !== 0 ? (payable < limit ? 'warning' : 'error') : null;

  /** Changes some fields, clearing their errors and any old save message. */
  const update = (changes: Partial<PickupFormValues>) => {
    setValues((v) => ({ ...v, ...changes }));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(changes)) delete next[key as keyof PickupFormValues];
      return next;
    });
    setNotice(null);
  };

  /** Island towns cost extra per box: tell the user. */
  const checkIsland = (town: Town | null | undefined) =>
    setIslandCharge(town?.isIsland ? (town.islandCharge ?? 0) : null);

  // --- Field rules (same as the web app) ---

  const changeForwarder = (forwarder: number) =>
    // SAGAWA EXPRESS: never private, and no pasabay empty boxes.
    update(forwarder === SAGAWA_FORWARDER_ID ? { forwarder, isPrivate: false, emptyBoxRegQty: '0' } : { forwarder });

  const changePrivate = (isPrivate: boolean) =>
    // Private pickups are the whole day.
    update(isPrivate ? { isPrivate, timeFrom: PRIVATE_TIME_FROM, timeTo: PRIVATE_TIME_TO } : { isPrivate });

  const changeTown = async (town: number) => {
    update({ town });
    try {
      const details = await getTownById(town, true).unwrap();
      if (details.postalCode) update({ pickupPostal: details.postalCode });
      checkIsland(details);
    } catch {
      // The postal code just isn't filled in; the user can type it.
    }
  };

  /** Postal code typed: fill in prefecture, city and town. */
  const lookUpPostal = async () => {
    const postal = values.pickupPostal.trim();
    if (!postal) return;
    try {
      const town = await getTownByPostal(postal, true).unwrap();
      if (town) {
        update({ prefecture: town.state, city: town.city, town: town.id });
        checkIsland(town);
      }
    } catch {
      // Unknown postal code: the user picks the location by hand.
    }
  };

  /** Phone typed: fill in the empty fields from this client's last pickup. */
  const lookUpPhone = async () => {
    const phone = values.pickupPhone.trim();
    if (!phone) return;
    try {
      const last = await getLastPickup(phone, true).unwrap();
      if (!last) return;
      setValues((v) => ({
        ...v,
        pickupLname: v.pickupLname || last.pickupLname || '',
        pickupFname: v.pickupFname || last.pickupFname || '',
        pickupPostal: v.pickupPostal || last.pickupPostal || '',
        pickupAddress: v.pickupAddress || last.pickupAddress || '',
        ...(v.town === 0 && last.town ? { prefecture: last.prefecture ?? 0, city: last.city ?? 0, town: last.town } : {}),
      }));
    } catch {
      // New client: nothing to fill in.
    }
  };

  // --- Saving ---

  const submit = () => {
    const { company, agent, ...found } = validatePickup(values);
    // No field to fix these on: the account itself has no company / agent.
    if (company || agent) {
      setErrors(found);
      setNotice({ type: 'error', text: 'Your account has no company or agent, so pickups can’t be saved. Please contact the office.' });
      return;
    }
    if (Object.keys(found).length) {
      setErrors(found);
      setNotice({ type: 'error', text: 'Please check the fields marked in red.' });
      return;
    }
    const problem = checkPickupRules(values);
    if (problem) {
      setNotice({ type: 'error', text: problem });
      return;
    }
    const town = towns.currentData?.find((t) => t.id === values.town);
    if (town?.noDefiniteTime) {
      setAskNoDefiniteTime(true); // Saves on "Continue".
      return;
    }
    save();
  };

  const save = async () => {
    setAskNoDefiniteTime(false);
    try {
      const pickup = toNewPickup(values);
      const { message } = editing
        ? await updatePickup({ id: recordId, pickup }).unwrap()
        : await addPickup(pickup).unwrap();
      if (!/success/i.test(message)) {
        setNotice({ type: 'error', text: message || 'The pickup was not saved.' });
      } else if (editing) {
        goBack(); // The details and the list reload with the change.
      } else {
        // Like the web app: stay with an empty form, ready for the next pickup.
        setValues(newForm);
        setErrors({});
        setIslandCharge(null);
        setNotice({ type: 'success', text: message });
      }
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    }
  };

  // --- Layout ---

  const footer = (
    <View style={styles.footer}>
      <FormNotice notice={notice} />
      <BlockButton
        icon={editing ? 'content-save-outline' : 'calendar-check'}
        iconPosition="left"
        onPress={submit}
        loading={saving}
        disabled={locked || creditLevel === 'error'}
      >
        {editing ? 'Save Changes' : 'Save'}
      </BlockButton>
    </View>
  );

  return (
    <>
      <Screen
        title={editing ? 'Edit Pickup' : 'Schedule a Pickup'}
        wide // Same width as the other screens on web / landscape.
        icon={editing ? 'pencil-outline' : 'calendar-plus'}
        subtitle={editing ? values.trackingNo || `Pickup #${recordId}` : 'Fill in the pickup and client details.'}
        footer={footer}
      >
        {locked && (
          <FormBanner tone="error">This pickup is already {initialValues.status} and can no longer be edited.</FormBanner>
        )}
        {creditLevel === 'warning' && (
          <FormBanner tone="warning">
            Please settle your balance before reaching your credit limit. Balance: {formatMoney(payable)}
          </FormBanner>
        )}
        {creditLevel === 'error' && (
          <FormBanner tone="error">
            You have reached your credit limit. Your current balance is {formatMoney(payable)}. To continue, bring
            your balance within your credit limit or make a deposit first.
          </FormBanner>
        )}

        <FormSection title="Schedule">
          {editing && <TextField label="Tracking #" icon="barcode" value={values.trackingNo || '-'} disabled />}
          <DateField
            label="Pick-up Date *"
            value={values.datePickup}
            onChange={(datePickup) => update({ datePickup })}
            error={errors.datePickup}
            disablePast={!editing}
          />
          <SwitchField
            label="Private pickup"
            icon="lock-outline"
            value={values.isPrivate}
            onChange={changePrivate}
            disabled={sagawa}
          />
          <SelectField
            label="Forwarder"
            value={values.forwarder}
            options={FORWARDERS}
            onChange={changeForwarder}
            error={errors.forwarder}
          />
          {/* Short values: side by side even on phones. */}
          <FormRow>
            <SelectField
              label="From *"
              value={values.timeFrom}
              options={FROM_OPTIONS}
              onChange={(timeFrom) => update({ timeFrom })}
              disabled={values.isPrivate}
              error={errors.timeFrom}
            />
            <SelectField
              label="To *"
              value={values.timeTo}
              options={TO_OPTIONS}
              onChange={(timeTo) => update({ timeTo })}
              disabled={values.isPrivate}
              error={errors.timeTo}
            />
          </FormRow>
          <TextField
            label="Operator (optional)"
            icon="headset"
            value={values.operator}
            onChangeText={(t) => update({ operator: t.toUpperCase() })}
            autoCapitalize="characters"
          />
        </FormSection>

        <FormSection title="Client">
          <TextField
            label="Phone # *"
            icon="phone-outline"
            value={values.pickupPhone}
            onChangeText={(t) => update({ pickupPhone: digits(t) })}
            onBlur={lookUpPhone}
            keyboardType="phone-pad"
            error={errors.pickupPhone}
          />
          <TextField
            label="Last Name *"
            icon="account-outline"
            value={values.pickupLname}
            onChangeText={(t) => update({ pickupLname: t.toUpperCase() })}
            autoCapitalize="characters"
            error={errors.pickupLname}
          />
          <TextField
            label="First Name *"
            icon="account-outline"
            value={values.pickupFname}
            onChangeText={(t) => update({ pickupFname: t.toUpperCase() })}
            autoCapitalize="characters"
            error={errors.pickupFname}
          />
          <TextField
            label="Postal Code *"
            icon="mailbox-outline"
            value={values.pickupPostal}
            onChangeText={(pickupPostal) => update({ pickupPostal })}
            onBlur={lookUpPostal}
            keyboardType="numbers-and-punctuation"
            error={errors.pickupPostal}
          />
          <SelectField
            label="Prefecture *"
            value={values.prefecture}
            options={toOptions(states.data)}
            loading={states.isFetching}
            onChange={(prefecture) => update({ prefecture, city: 0, town: 0 })}
            error={errors.prefecture}
          />
          <SelectField
            label="City *"
            value={values.city}
            options={toOptions(cities.currentData)}
            loading={cities.isFetching}
            disabled={!values.prefecture}
            onChange={(city) => update({ city, town: 0 })}
            error={errors.city}
          />
          <SelectField
            label="Town *"
            value={values.town}
            options={toOptions(towns.currentData)}
            loading={towns.isFetching}
            disabled={!values.city}
            onChange={changeTown}
            error={errors.town}
          />
          {islandCharge !== null && (
            <FormBanner tone="warning">
              This area has an Island Charge of {formatMoney(islandCharge)} per box. Please contact our office.
            </FormBanner>
          )}
          <TextField
            label="Street Address *"
            icon="home-outline"
            value={values.pickupAddress}
            onChangeText={(t) => update({ pickupAddress: t.toUpperCase() })}
            autoCapitalize="characters"
            multiline
            numberOfLines={3}
            error={errors.pickupAddress}
          />
        </FormSection>

        <FormSection title="Boxes">
          {/* Short numbers: side by side even on phones. */}
          <FormRow>
            <TextField
              label="Regular"
              value={values.pickupBoxRegQty}
              onChangeText={(t) => update({ pickupBoxRegQty: digits(t) })}
              keyboardType="number-pad"
              error={errors.pickupBoxRegQty}
            />
            <TextField
              label="Half"
              value={values.pickupBoxHalfQty}
              onChangeText={(t) => update({ pickupBoxHalfQty: digits(t) })}
              keyboardType="number-pad"
              error={errors.pickupBoxHalfQty}
            />
          </FormRow>
          <TextField
            label="Pasabay Empty Boxes"
            icon="package-variant"
            value={values.emptyBoxRegQty}
            onChangeText={(t) => update({ emptyBoxRegQty: digits(t) })}
            keyboardType="number-pad"
            disabled={sagawa}
            error={errors.emptyBoxRegQty}
          />
          <TextField
            label="Total Payable (Empty Boxes)"
            icon="cash"
            value={formatMoney(emptyBoxPayable)}
            disabled
          />
        </FormSection>

        <FormSection title="Notes">
          <TextField
            label="Memo (optional)"
            value={values.memo}
            onChangeText={(t) => update({ memo: t.toUpperCase() })}
            autoCapitalize="characters"
            multiline
            numberOfLines={3}
          />
          <TextField
            label="Japanese (optional)"
            value={values.japanese}
            onChangeText={(japanese) => update({ japanese })}
            multiline
            numberOfLines={3}
          />
          <SelectField label="Status" value={values.status} options={STATUS_OPTIONS} onChange={(status) => update({ status })} />
        </FormSection>
      </Screen>

      <ConfirmDialog
        visible={askNoDefiniteTime}
        title="No definite time"
        message="This area has no definite pickup time. Do you want to continue?"
        onConfirm={save}
        onCancel={() => setAskNoDefiniteTime(false)}
      />
    </>
  );
}

/**
 * An empty form for a new pickup, with the company and agent of the signed-in user (not shown on the
 * form, but sent when saving). 0 when the account has none; saving then says so.
 */
function useNewPickupForm(): PickupFormValues {
  const user = useAppSelector((state) => state.auth.session?.user);
  return { ...emptyPickupForm, company: user?.companyId || 0, agent: user?.agentId || 0 };
}

/** Back to where the form was opened from (the pickup's details or the list). */
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/pickups'));

const styles = StyleSheet.create({
  loading: { paddingVertical: 32, alignItems: 'center', gap: 12 },
  footer: { gap: 10 },
});
