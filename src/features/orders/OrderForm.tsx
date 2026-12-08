import { skipToken } from '@reduxjs/toolkit/query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, IconButton, Text } from 'react-native-paper';

import {
  EQUIVALENTS,
  ORDER_STATUSES,
  ORDER_TIMES_FROM,
  ORDER_TIMES_TO,
  ORDER_TYPES,
  PAID_THRU_COD,
  PAID_THRU_CONVINI,
  PAYMENT_ACCOUNTS,
} from '@/api/emptyBoxes';
import { JAPAN_COUNTRY_ID, toOptions, type Town } from '@/api/lookups';
import { BlockButton } from '@/components/BlockButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateField } from '@/components/DateField';
import { EmptyState } from '@/components/EmptyState';
import { FormBanner, FormNotice, FormRow, FormSection } from '@/components/FormLayout';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { SelectField } from '@/components/SelectField';
import { SwitchField } from '@/components/SwitchField';
import { TextField } from '@/components/TextField';
import { useAppSelector } from '@/store';
import {
  errorMessage,
  useAddOrderMutation,
  useGetAgentsQuery,
  useGetCitiesPhQuery,
  useGetCitiesQuery,
  useGetCreditLimitQuery,
  useGetOrderQuery,
  useGetOrderRateQuery,
  useGetStatesPhQuery,
  useGetStatesQuery,
  useGetTownsQuery,
  useLazyCheckPlainBoxQuery,
  useLazyGetLastOrderByPhoneQuery,
  useLazyGetOrderRateQuery,
  useLazyGetTownByIdQuery,
  useLazyGetTownByPostalQuery,
  useUpdateOrderMutation,
} from '@/store/api';
import { fontFamilies, radii, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

import {
  checkOrderRules,
  destinationRateArgs,
  emptyOrderForm,
  fromOrderRecord,
  newDestinationRow,
  newOrderKeptFields,
  orderAmounts,
  toNewOrder,
  toNewOrderChild,
  validateDestinations,
  validateOrder,
  withNoteTag,
  type DestinationErrors,
  type DestinationRow,
  type OrderFormErrors,
  type OrderFormValues,
  type OrderKeptFields,
} from './orderFormModel';

const textOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));
const FROM_OPTIONS = textOptions(ORDER_TIMES_FROM);
const TO_OPTIONS = textOptions(ORDER_TIMES_TO);
const STATUS_OPTIONS = textOptions(ORDER_STATUSES);
const TYPE_OPTIONS = textOptions(ORDER_TYPES);
const EQUIVALENT_OPTIONS = textOptions(EQUIVALENTS);

// Rules for particular users and agents, same as the web app.
/** Users who may type the dempio (tracking) number. */
const DEMPIO_EDITORS = ['admin', 'rey.lacson', 'csi.joshua', 'CARLO', 'chenvel.jhon'];
/** Users who see "For Replacement?". */
const REPLACEMENT_USERS = ['admin', 'carlo'];
/** User who may save an order without boxes. */
const NO_BOX_USER = 'CARLO';
/** Agents for clients who are not Chenvel's own. */
const NON_CHENVEL_AGENTS = [5375, 6188];
/** Company whose clients are checked for plain boxes. */
const PLAIN_BOX_COMPANY = 2390;
/** Roles that can't change the order's type. */
const AGENT_ROLES = ['Agent', 'Sub-Agent', 'Agent-Staff'];

const digits = (s: string) => s.replace(/\D/g, '');

type Notice = { type: 'success' | 'error'; text: string } | null;

/**
 * The order form as its own screen: "Order a Box" (recordId 0, /orders/new) or "Edit Order"
 * (/orders/123/edit). Phone / portrait first: one column of fields with the save button pinned at
 * the bottom; on web / landscape as wide as the other screens. Like the pickup form, company and
 * agent aren't on the form: a new order gets the signed-in user's, an edited one keeps its own.
 */
export function OrderFormScreen({ recordId }: { recordId: number }) {
  const palette = usePalette();
  // Always load the latest copy of the record, not a cached one.
  const record = useGetOrderQuery(recordId || skipToken, { refetchOnMountOrArgChange: true });
  const newForm = useNewOrderForm();

  if (!recordId) return <OrderFormContent recordId={0} initialValues={newForm} kept={newOrderKeptFields} />;

  if (record.currentData) {
    const { values, kept } = fromOrderRecord(record.currentData);
    return <OrderFormContent recordId={recordId} initialValues={values} kept={kept} />;
  }

  // Loading the record, or it failed to load.
  return (
    <Screen title="Edit Order" icon="pencil-outline" subtitle={`Order #${recordId}`} wide>
      <View style={styles.loading}>
        {record.isError ? (
          <>
            <EmptyState icon="alert-circle-outline" message={errorMessage(record.error)} />
            <Button mode="outlined" icon="refresh" onPress={record.refetch}>
              Try again
            </Button>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading order" color={palette.primary} />
        )}
      </View>
    </Screen>
  );
}

type ContentProps = {
  recordId: number;
  initialValues: OrderFormValues;
  /** Fields the form doesn't show, sent back as they were. */
  kept: OrderKeptFields;
};

function OrderFormContent({ recordId, initialValues, kept }: ContentProps) {
  const palette = usePalette();
  const newForm = useNewOrderForm();
  const userName = useAppSelector((state) => state.auth.session?.user.userName) ?? '';
  const roles = useAppSelector((state) => state.auth.session?.user.roles) ?? [];
  const editing = recordId > 0;

  const [values, setValues] = useState<OrderFormValues>(initialValues);
  const [errors, setErrors] = useState<OrderFormErrors>({});
  /** Errors of the COD destinations, by row key. */
  const [rowErrors, setRowErrors] = useState<Record<number, DestinationErrors>>({});
  const [notice, setNotice] = useState<Notice>(null);
  /** The chosen town's details: its island charge, and whether it has a definite delivery time. */
  const [town, setTown] = useState<Town | null>(null);
  /** The agent of this client's last order (0 = unknown). */
  const [lastAgent, setLastAgent] = useState(0);
  const [askNoDefiniteTime, setAskNoDefiniteTime] = useState(false);
  const [checking, setChecking] = useState(false);

  // The agent's details (may its clients deposit less?). Not shown: company / agent aren't on the form.
  const agents = useGetAgentsQuery(values.company || skipToken);
  // Dropdown lists: each loads once its parent is chosen (prefecture -> city -> town).
  const states = useGetStatesQuery(JAPAN_COUNTRY_ID);
  const cities = useGetCitiesQuery(values.prefecture || skipToken);
  const towns = useGetTownsQuery(values.city || skipToken);
  const credit = useGetCreditLimitQuery(values.agent || skipToken);
  const [getTownById] = useLazyGetTownByIdQuery();
  const [getTownByPostal] = useLazyGetTownByPostalQuery();
  const [getLastOrder] = useLazyGetLastOrderByPhoneQuery();
  const [checkPlainBox] = useLazyCheckPlainBoxQuery();
  const [getOrderRate] = useLazyGetOrderRateQuery();
  const [addOrder, { isLoading: adding }] = useAddOrderMutation();
  const [updateOrder, { isLoading: updating }] = useUpdateOrderMutation();
  const saving = adding || updating || checking;

  // Editing: load the saved town's details (island charge, definite time) once.
  const savedTown = initialValues.town;
  useEffect(() => {
    if (!savedTown) return;
    let cancelled = false;
    getTownById(savedTown, true)
      .unwrap()
      .then((details) => !cancelled && setTown((current) => current ?? details))
      .catch(() => {}); // Without it the island charge shows as 0; picking the town again reloads it.
    return () => {
      cancelled = true;
    };
  }, [savedTown, getTownById]);

  // --- Amounts (worked out from the fields, never typed) ---

  const deliveryCharge = Number(states.data?.find((s) => Number(s.id) === values.prefecture)?.deliveryCharge) || 0;
  const islandCharge = values.town ? Number(town?.islandCharge) || 0 : 0;
  const amounts = orderAmounts(values, deliveryCharge, islandCharge);
  const deposit = Number(values.deposit) || 0;

  // Credit limit (same as the web app): only matters without a deposit.
  // Near the limit: a warning. At or over it: an error, and saving is blocked.
  const { payable = 0, credit: limit = 0 } = credit.currentData ?? {};
  const creditLevel = deposit === 0 && payable !== 0 && limit !== 0 ? (payable < limit ? 'warning' : 'error') : null;

  /** Changes some fields, clearing their errors and any old save message. */
  const update = (changes: Partial<OrderFormValues>) => {
    setValues((v) => ({ ...v, ...changes }));
    setErrors((e) => {
      const next = { ...e };
      for (const key of Object.keys(changes)) delete next[key as keyof OrderFormValues];
      return next;
    });
    setNotice(null);
  };

  // --- Field rules (same as the web app) ---

  const changeTown = async (townId: number) => {
    update({ town: townId });
    setTown(null);
    try {
      const details = await getTownById(townId, true).unwrap();
      setTown(details);
      if (details.postalCode) update({ postalCode: details.postalCode });
    } catch {
      // The postal code just isn't filled in; the user can type it.
    }
  };

  /** Postal code typed: fill in prefecture, city and town. */
  const lookUpPostal = async () => {
    const postal = values.postalCode.trim();
    if (!postal) return;
    try {
      const found = await getTownByPostal(postal, true).unwrap();
      if (found) {
        update({ prefecture: found.state, city: found.city, town: found.id });
        setTown(found);
      }
    } catch {
      // Unknown postal code: the user picks the location by hand.
    }
  };

  /** Phone typed: fill in the client from their last order (only while no location is chosen). */
  const lookUpPhone = async () => {
    const phone = values.phone.trim();
    if (!phone || values.prefecture) return;
    try {
      const last = await getLastOrder(phone, true).unwrap();
      if (!last) return;
      setValues((v) => ({
        ...v,
        name: v.name || last.name || '',
        postalCode: v.postalCode || last.postalCode || '',
        prefecture: last.prefecture ?? 0,
        city: last.city ?? 0,
        town: last.town ?? 0,
        streetAddress: last.streetAddress ?? '',
        apartment: last.apartment ?? '',
      }));
      if (last.agent && !NON_CHENVEL_AGENTS.includes(last.agent)) setLastAgent(last.agent);
      if (last.town) setTown(await getTownById(last.town, true).unwrap());
    } catch {
      // New client: nothing to fill in.
    }
  };

  const changePaidThru = (paidThru: number) =>
    update({
      paidThru,
      // Sagawa e-collect means cash on delivery.
      cod: paidThru === PAID_THRU_COD,
      // Paying at a convenience store is written in the note.
      addnlNote: withNoteTag(values.addnlNote, 'CONVINI', paidThru === PAID_THRU_CONVINI),
    });

  /** COD and the Sagawa e-collect mode of payment go together. */
  const changeCod = (cod: boolean) =>
    update({
      cod,
      paidThru: cod ? PAID_THRU_COD : 0,
      addnlNote: withNoteTag(values.addnlNote, 'CONVINI', false),
      // A COD order starts with one destination to fill in.
      orderChild: cod && values.orderChild.length === 0 ? [newDestinationRow()] : values.orderChild,
    });

  const changeRow = (key: number, changes: Partial<DestinationRow>) => {
    update({ orderChild: values.orderChild.map((row) => (row.key === key ? { ...row, ...changes } : row)) });
    setRowErrors((all) => {
      if (!all[key]) return all;
      const row = { ...all[key] };
      for (const field of Object.keys(changes)) delete row[field as keyof DestinationErrors];
      return { ...all, [key]: row };
    });
  };

  const changeGenkan = (isGenkan: boolean) =>
    update({ isGenkan, addnlNote: withNoteTag(values.addnlNote, 'GENKAN', isGenkan) });

  // --- Saving ---

  const submit = () => {
    const { company, agent, ...found } = validateOrder(values);
    const foundInRows = validateDestinations(values);
    setRowErrors(foundInRows);
    // No field to fix these on: the account itself has no company / agent.
    if (company || agent) {
      setErrors(found);
      setNotice({ type: 'error', text: 'Your account has no company or agent, so orders can’t be saved. Please contact the office.' });
      return;
    }
    if (Object.keys(found).length || Object.keys(foundInRows).length) {
      setErrors(found);
      setNotice({ type: 'error', text: 'Please check the fields marked in red.' });
      return;
    }
    // The web app asks for a password here; the app sends these orders to the website instead.
    if (!editing && lastAgent > 0 && values.agent !== lastAgent && NON_CHENVEL_AGENTS.includes(values.agent)) {
      setNotice({
        type: 'error',
        text: 'This client already orders through another agent, so this agent cannot be used in the app. Please create this order on the website.',
      });
      return;
    }
    const problem = checkOrderRules(values, {
      totalPayable: amounts.totalPayable,
      lowDepositAllowed: agents.currentData?.find((a) => Number(a.id) === values.agent)?.isLowDeposit !== false,
      mayOrderNoBoxes: userName === NO_BOX_USER,
    });
    if (problem) {
      setNotice({ type: 'error', text: problem });
      return;
    }
    const noDefiniteTime = (town ?? towns.currentData?.find((t) => t.id === values.town))?.noDefiniteTime;
    if (noDefiniteTime) {
      setAskNoDefiniteTime(true); // Saves on "Continue".
      return;
    }
    save(false);
  };

  const save = async (noDefiniteTime: boolean) => {
    setAskNoDefiniteTime(false);
    setChecking(true);
    try {
      let addnlNote = values.addnlNote;
      // New orders for an area without a definite time are marked with a star.
      if (noDefiniteTime && !editing) addnlNote += ' *';
      if (!editing && values.company === PLAIN_BOX_COMPANY && !addnlNote.includes('Plain Box')) {
        try {
          const check = await checkPlainBox({ name: values.name, townId: values.town, phone: values.phone }).unwrap();
          if (check?.message === 'Plain Box Detected') addnlNote += ' Plain Box';
        } catch {
          // Not a plain-box client (the server answers 404), or the check failed: save without the mark.
        }
      }

      // COD: price every destination now, so the saved amounts match the client details as they are.
      const orderChild = values.cod
        ? await Promise.all(
            values.orderChild.map(async (row) =>
              toNewOrderChild(row, await getOrderRate(destinationRateArgs(values, row)!, true).unwrap()),
            ),
          )
        : [];

      const order = toNewOrder({ ...values, addnlNote }, amounts, orderChild, kept);
      const { message, message1 } = editing
        ? await updateOrder({ id: recordId, order }).unwrap()
        : await addOrder(order).unwrap();
      if (!/success/i.test(message)) {
        setNotice({ type: 'error', text: message || 'The order was not saved.' });
      } else if (editing) {
        goBack(); // The details and the list reload with the change.
      } else {
        // Like the web app: stay with an empty form, ready for the next order.
        setValues(newForm);
        setErrors({});
        setTown(null);
        setLastAgent(0);
        setRowErrors({});
        setNotice({ type: 'success', text: [message, message1].filter(Boolean).join(' ') });
      }
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
    } finally {
      setChecking(false);
    }
  };

  // --- Layout ---

  const footer = (
    <View style={styles.footer}>
      <FormNotice notice={notice} />
      <BlockButton
        icon={editing ? 'content-save-outline' : 'check'}
        iconPosition="left"
        onPress={submit}
        loading={saving}
        disabled={creditLevel === 'error'}
      >
        {editing ? 'Save Changes' : 'Save'}
      </BlockButton>
    </View>
  );

  return (
    <>
      <Screen
        title={editing ? 'Edit Order' : 'Order a Box'}
        icon={editing ? 'pencil-outline' : 'cart-plus'}
        wide // Same width as the other screens on web / landscape.
        subtitle={editing ? values.trackingNo || `Order #${recordId}` : 'Fill in the client and order details.'}
        footer={footer}
      >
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

        <FormSection title="Client">
          <TextField
            label="Contact # *"
            icon="phone-outline"
            value={values.phone}
            onChangeText={(t) => update({ phone: digits(t) })}
            onBlur={lookUpPhone}
            keyboardType="phone-pad"
            error={errors.phone}
          />
          <TextField
            label="Full Name *"
            icon="account-outline"
            placeholder="First name, then last name"
            value={values.name}
            onChangeText={(t) => update({ name: t.toUpperCase() })}
            autoCapitalize="characters"
            error={errors.name}
          />
          <TextField
            label="Postal Code *"
            icon="mailbox-outline"
            value={values.postalCode}
            onChangeText={(t) => update({ postalCode: digits(t) })}
            onBlur={lookUpPostal}
            keyboardType="number-pad"
            maxLength={7}
            error={errors.postalCode}
          />
          <SelectField
            label="Prefecture *"
            value={values.prefecture}
            options={toOptions(states.data)}
            loading={states.isFetching}
            onChange={(prefecture) => {
              update({ prefecture, city: 0, town: 0 });
              setTown(null);
            }}
            error={errors.prefecture}
          />
          <SelectField
            label="City *"
            value={values.city}
            options={toOptions(cities.currentData)}
            loading={cities.isFetching}
            disabled={!values.prefecture}
            onChange={(city) => {
              update({ city, town: 0 });
              setTown(null);
            }}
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
          {!!values.town && town?.isIsland && (
            <FormBanner tone="warning">
              This area has an Island Charge of {formatMoney(islandCharge)} per box. Please contact our office.
            </FormBanner>
          )}
          <TextField
            label="Street Address *"
            icon="home-outline"
            value={values.streetAddress}
            onChangeText={(t) => update({ streetAddress: t.toUpperCase() })}
            autoCapitalize="characters"
            error={errors.streetAddress}
          />
          <TextField
            label="Apartment (optional)"
            icon="office-building-outline"
            value={values.apartment}
            onChangeText={(t) => update({ apartment: t.toUpperCase() })}
            autoCapitalize="characters"
            error={errors.apartment}
          />
        </FormSection>

        <FormSection title="Schedule">
          <DateField
            label="Posting Date *"
            value={values.postingDate}
            onChange={(postingDate) => update({ postingDate })}
            error={errors.postingDate}
          />
          <DateField
            label="Delivery Date *"
            value={values.deliveryDate}
            onChange={(deliveryDate) => update({ deliveryDate })}
            error={errors.deliveryDate}
            disablePast={!editing}
          />
          {/* Short values: side by side even on phones. */}
          <FormRow>
            <SelectField
              label="From *"
              value={values.timeFrom}
              options={FROM_OPTIONS}
              onChange={(timeFrom) => update({ timeFrom })}
              error={errors.timeFrom}
            />
            <SelectField
              label="To *"
              value={values.timeTo}
              options={TO_OPTIONS}
              onChange={(timeTo) => update({ timeTo })}
              error={errors.timeTo}
            />
          </FormRow>
          <TextField
            label="Dempio Number"
            icon="barcode"
            value={values.trackingNo}
            onChangeText={(trackingNo) => update({ trackingNo })}
            disabled={!DEMPIO_EDITORS.includes(userName)}
          />
        </FormSection>

        <FormSection title="Payment">
          <SelectField
            label="Mode of Payment *"
            value={values.paidThru}
            options={PAYMENT_ACCOUNTS}
            disabled={!values.agent}
            onChange={changePaidThru}
            error={errors.paidThru}
            searchable={false}
          />
          <TextField
            label="Account Name (optional)"
            icon="card-account-details-outline"
            value={values.accountName}
            onChangeText={(t) => update({ accountName: t.toUpperCase() })}
            autoCapitalize="characters"
          />
          <SelectField
            label="Type"
            value={values.type}
            options={TYPE_OPTIONS}
            onChange={(type) => update({ type })}
            disabled={roles.some((role) => AGENT_ROLES.includes(role))}
          />
          <TextField
            label="Deposit"
            icon="cash"
            value={values.deposit}
            onChangeText={(t) => update({ deposit: digits(t) })}
            keyboardType="number-pad"
            error={errors.deposit}
          />
          <SwitchField label="E-Collect" icon="cash-check" value={values.isEcollect} onChange={(isEcollect) => update({ isEcollect })} />
          <SwitchField label="COD (cash on delivery)" icon="truck-delivery-outline" value={values.cod} onChange={changeCod} />
        </FormSection>

        <FormSection title="Boxes">
          {/* Short numbers: two per line even on phones. */}
          <FormRow>
            <TextField
              label="Regular"
              value={values.regQty}
              onChangeText={(t) => update({ regQty: digits(t) })}
              keyboardType="number-pad"
              error={errors.regQty}
            />
            <TextField
              label="Half"
              value={values.halfQty}
              onChangeText={(t) => update({ halfQty: digits(t) })}
              keyboardType="number-pad"
              error={errors.halfQty}
            />
          </FormRow>
          <FormRow>
            <TextField
              label="Packing Lists"
              value={values.pl}
              onChangeText={(t) => update({ pl: digits(t) })}
              keyboardType="number-pad"
              error={errors.pl}
            />
            <TextField
              label="Stickers"
              value={values.sticker}
              onChangeText={(t) => update({ sticker: digits(t) })}
              keyboardType="number-pad"
              error={errors.sticker}
            />
          </FormRow>
          <SwitchField label="Genkan" icon="door" value={values.isGenkan} onChange={changeGenkan} />
          {REPLACEMENT_USERS.includes(userName) && (
            <SwitchField
              label="For Replacement"
              icon="swap-horizontal"
              value={values.isReplacement}
              onChange={(isReplacement) => update({ isReplacement })}
            />
          )}
        </FormSection>

        {values.cod && (
          <FormSection title="Destinations (COD)">
            {values.orderChild.map((row, index) => (
              <Destination
                key={row.key}
                number={index + 1}
                row={row}
                order={values}
                errors={rowErrors[row.key]}
                showAmounts={!roles.includes('Agent-Staff')}
                onChange={(changes) => changeRow(row.key, changes)}
                onRemove={() => update({ orderChild: values.orderChild.filter((r) => r.key !== row.key) })}
              />
            ))}
            {!!errors.orderChild && (
              <Text variant="bodySmall" style={{ color: palette.error }} accessibilityRole="alert">
                {errors.orderChild}
              </Text>
            )}
            <Button
              mode="outlined"
              icon="plus"
              onPress={() => update({ orderChild: [...values.orderChild, newDestinationRow()] })}
            >
              Add Destination
            </Button>
          </FormSection>
        )}

        {/* What the client pays: worked out from the fields above, so a summary, not inputs. */}
        <FormSection title="Amounts">
          <Panel style={styles.summary}>
            <Amount label="Delivery charge" value={amounts.deliveryCharge} />
            <Amount label="Regular boxes" value={amounts.regAmount} />
            <Amount label="Half boxes" value={amounts.halfAmount} />
            <Amount label="Packing lists" value={amounts.plAmount} />
            <Amount label="Stickers" value={amounts.stickerAmount} />
            <Amount label="E-collect fee" value={amounts.eCollectRate} />
            <Amount label="Island charge" value={amounts.islandCharge} />
            <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
            <Amount label="Total payable" value={amounts.totalPayable} strong />
          </Panel>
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
            label="Additional Note"
            value={values.addnlNote}
            onChangeText={(t) => update({ addnlNote: t.toUpperCase() })}
            autoCapitalize="characters"
          />
          <SelectField
            label="Status *"
            value={values.status}
            options={STATUS_OPTIONS}
            onChange={(status) => update({ status })}
            error={errors.status}
          />
          <TextField
            label="Operator (optional)"
            icon="headset"
            value={values.operator}
            onChangeText={(t) => update({ operator: t.toUpperCase() })}
            autoCapitalize="characters"
          />
        </FormSection>
      </Screen>

      <ConfirmDialog
        visible={askNoDefiniteTime}
        title="No definite time"
        message="This area has no definite delivery time. Do you want to continue?"
        onConfirm={() => save(true)}
        onCancel={() => setAskNoDefiniteTime(false)}
      />
    </>
  );
}

/**
 * An empty form for a new order, with the company and agent of the signed-in user (not shown on the
 * form, but sent when saving). 0 when the account has none; saving then says so.
 */
function useNewOrderForm(): OrderFormValues {
  const user = useAppSelector((state) => state.auth.session?.user);
  return { ...emptyOrderForm(), company: user?.companyId || 0, agent: user?.agentId || 0 };
}

/** Back to where the form was opened from (the order's details or the list). */
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/orders'));

type DestinationProps = {
  number: number;
  row: DestinationRow;
  /** The order the destination belongs to: its agent and client address set the price. */
  order: OrderFormValues;
  errors?: DestinationErrors;
  /** Agent-Staff don't see the amounts. */
  showAmounts: boolean;
  onChange: (changes: Partial<DestinationRow>) => void;
  onRemove: () => void;
};

/** One destination of a COD order (a card): where in the Philippines, which box size, how many. */
function Destination({ number, row, order, errors, showAmounts, onChange, onRemove }: DestinationProps) {
  const palette = usePalette();
  const provinces = useGetStatesPhQuery();
  const cities = useGetCitiesPhQuery(row.stateId || skipToken);
  // The price loads once the row is complete, and again when what it depends on changes.
  const rate = useGetOrderRateQuery(destinationRateArgs(order, row) ?? skipToken);
  const quantity = Number(row.quantity) || 0;

  let amounts = 'Choose the city, equivalent and quantity to see the amounts.';
  if (rate.currentData) {
    const sagawa = (Number(rate.currentData.sagawa) || 0) * quantity;
    const privateAmount = (Number(rate.currentData.privateP) || 0) * quantity;
    amounts = `Sagawa: ${formatMoney(sagawa)}  ·  Private: ${formatMoney(privateAmount)}`;
  } else if (rate.isFetching) amounts = 'Getting the amounts…';
  else if (rate.isError) amounts = 'Could not get the amounts. They are checked again when you save.';

  return (
    <Panel style={styles.destination}>
      <View style={styles.destinationHeader}>
        <Text variant="titleSmall" style={{ color: palette.ink }}>
          Destination {number}
        </Text>
        <IconButton
          icon="delete-outline"
          size={20}
          iconColor={palette.error}
          onPress={onRemove}
          accessibilityLabel={`Remove destination ${number}`}
          style={styles.removeButton}
        />
      </View>
      <SelectField
        label="State *"
        value={row.stateId}
        options={toOptions(provinces.data)}
        loading={provinces.isFetching}
        onChange={(stateId) => onChange({ stateId, cityId: 0 })}
        error={errors?.stateId}
        searchable
      />
      <SelectField
        label="City *"
        value={row.cityId}
        options={toOptions(cities.currentData)}
        loading={cities.isFetching}
        disabled={!row.stateId}
        onChange={(cityId) => onChange({ cityId })}
        error={errors?.cityId}
        searchable
      />
      <FormRow>
        <SelectField
          label="Equivalent *"
          value={row.equivalent}
          options={EQUIVALENT_OPTIONS}
          onChange={(equivalent) => onChange({ equivalent })}
          error={errors?.equivalent}
          searchable={false}
        />
        <TextField
          label="Quantity *"
          value={row.quantity}
          onChangeText={(t) => onChange({ quantity: digits(t) })}
          keyboardType="number-pad"
          disabled={!row.equivalent}
          error={errors?.quantity}
        />
      </FormRow>
      {showAmounts && (
        <Text variant="bodySmall" style={{ color: palette.muted }}>
          {amounts}
        </Text>
      )}
    </Panel>
  );
}

/** One line of the amounts summary. */
function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  const palette = usePalette();
  return (
    <View style={styles.amount}>
      <Text variant={strong ? 'titleMedium' : 'bodyMedium'} style={{ color: strong ? palette.ink : palette.muted }}>
        {label}
      </Text>
      <Text
        variant={strong ? 'titleMedium' : 'bodyMedium'}
        style={[styles.amountValue, { color: palette.ink }, strong && styles.strong]}
      >
        {formatMoney(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 32, alignItems: 'center', gap: 12 },
  footer: { gap: 10 },
  summary: { padding: 16, gap: 8 },
  summaryDivider: { height: 1, marginVertical: 4 },
  amount: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  amountValue: { fontVariant: ['tabular-nums'] },
  strong: { fontFamily: fontFamilies.semibold },
  destination: { padding: 12, gap: 12, borderRadius: radii.sm },
  destinationHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  removeButton: { margin: 0 },
});
