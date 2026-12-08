import { skipToken } from '@reduxjs/toolkit/query';
import { Children, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { ActivityIndicator, Button, Divider, IconButton, Switch, Text, useTheme } from 'react-native-paper';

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
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateField } from '@/components/DateField';
import { FormModal } from '@/components/FormModal';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useAppSelector } from '@/store';
import {
  errorMessage,
  useAddOrderMutation,
  useGetAgentsQuery,
  useGetCitiesPhQuery,
  useGetCitiesQuery,
  useGetCompaniesQuery,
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
import { fontFamilies } from '@/theme';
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
  type OrderKeptFields,
  type OrderFormErrors,
  type OrderFormValues,
} from './orderFormModel';

const textOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));
const FROM_OPTIONS = textOptions(ORDER_TIMES_FROM);
const TO_OPTIONS = textOptions(ORDER_TIMES_TO);
const STATUS_OPTIONS = textOptions(ORDER_STATUSES);
const TYPE_OPTIONS = textOptions(ORDER_TYPES);
const EQUIVALENT_OPTIONS = textOptions(EQUIVALENTS);

/** From this window width up, the three sections sit side by side. */
const THREE_COLUMNS = 1000;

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

type Props = {
  /** The order to edit, or 0 for a new one. */
  recordId?: number;
  onClose: () => void;
};

/**
 * Order form in a pop-up: "New Order" (recordId 0) or "Edit Order". Mount it only while open:
 * closing it throws away what was typed.
 */
export function OrderForm({ recordId = 0, onClose }: Props) {
  const theme = useTheme();
  // Always load the latest copy of the record, not a cached one.
  const record = useGetOrderQuery(recordId || skipToken, { refetchOnMountOrArgChange: true });

  if (!recordId) {
    return <OrderFormContent recordId={0} initialValues={emptyOrderForm()} kept={newOrderKeptFields} onClose={onClose} />;
  }

  if (record.currentData) {
    const { values, kept } = fromOrderRecord(record.currentData);
    return <OrderFormContent recordId={recordId} initialValues={values} kept={kept} onClose={onClose} />;
  }

  // Loading the record, or it failed to load.
  return (
    <FormModal visible title="Edit Order" onDismiss={onClose} onSubmit={() => {}} submitDisabled>
      <View style={styles.loading}>
        {record.isError ? (
          <>
            <Text variant="bodyMedium" style={{ color: theme.colors.error }}>
              {errorMessage(record.error)}
            </Text>
            <Button mode="outlined" icon="refresh" onPress={record.refetch}>
              Try again
            </Button>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Loading order" />
        )}
      </View>
    </FormModal>
  );
}

type ContentProps = {
  recordId: number;
  initialValues: OrderFormValues;
  /** Fields the form doesn't show, sent back as they were. */
  kept: OrderKeptFields;
  onClose: () => void;
};

function OrderFormContent({ recordId, initialValues, kept, onClose }: ContentProps) {
  const theme = useTheme();
  const wide = useWindowDimensions().width >= THREE_COLUMNS;
  const userName = useAppSelector((state) => state.auth.session?.user.userName) ?? '';
  const roles = useAppSelector((state) => state.auth.session?.user.roles) ?? [];
  const editing = recordId > 0;

  // Only the first render's values are used; the form is mounted once per record.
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

  // Dropdown lists: each loads once its parent is chosen (company -> agent, prefecture -> city -> town).
  const companies = useGetCompaniesQuery();
  const agents = useGetAgentsQuery(values.company || skipToken);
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
    const found = validateOrder(values);
    const foundInRows = validateDestinations(values);
    setRowErrors(foundInRows);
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
        onClose(); // The table reloads with the change.
      } else {
        // Like the web app: stay open with an empty form, ready for the next order.
        setValues(emptyOrderForm());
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

  const footer = notice && (
    <Text
      variant="bodyMedium"
      accessibilityRole="alert"
      style={{ color: notice.type === 'error' ? theme.colors.error : theme.colors.primary }}
    >
      {notice.text}
    </Text>
  );

  return (
    <>
      <FormModal
        visible
        title={editing ? 'Edit Order' : 'New Order'}
        onDismiss={onClose}
        onSubmit={submit}
        loading={saving}
        submitDisabled={creditLevel === 'error'}
        maxWidth={1200}
        footer={footer}
      >
        {creditLevel === 'warning' && (
          <Banner color="#B26A00">
            Please settle your balance before reaching your credit limit. Balance: {formatMoney(payable)}
          </Banner>
        )}
        {creditLevel === 'error' && (
          <Banner color={theme.colors.error}>
            You have reached your credit limit. Your current balance is {formatMoney(payable)}. To continue, bring
            your balance within your credit limit or make a deposit first.
          </Banner>
        )}

        <View style={[styles.sections, wide && styles.sectionsWide]}>
          <Section title="Client Details">
            <Row>
              <TextField
                label="Contact #"
                value={values.phone}
                onChangeText={(t) => update({ phone: digits(t) })}
                onBlur={lookUpPhone}
                keyboardType="phone-pad"
                error={errors.phone}
              />
              <TextField
                label="Postal Code"
                value={values.postalCode}
                onChangeText={(t) => update({ postalCode: digits(t) })}
                onBlur={lookUpPostal}
                keyboardType="number-pad"
                maxLength={7}
                error={errors.postalCode}
              />
            </Row>
            <TextField
              label="Full Name (first name, then last name)"
              value={values.name}
              onChangeText={(t) => update({ name: t.toUpperCase() })}
              autoCapitalize="characters"
              error={errors.name}
            />
            <SelectField
              label="Prefecture"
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
              label="City"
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
              label="Town"
              value={values.town}
              options={toOptions(towns.currentData)}
              loading={towns.isFetching}
              disabled={!values.city}
              onChange={changeTown}
              error={errors.town}
            />
            {!!values.town && town?.isIsland && (
              <Banner color="#B26A00">
                This area has an Island Charge of {formatMoney(islandCharge)} per box. Please contact our office.
              </Banner>
            )}
            <TextField
              label="Street Address"
              value={values.streetAddress}
              onChangeText={(t) => update({ streetAddress: t.toUpperCase() })}
              autoCapitalize="characters"
              multiline
              numberOfLines={3}
              error={errors.streetAddress}
            />
            <TextField
              label="Apartment"
              value={values.apartment}
              onChangeText={(t) => update({ apartment: t.toUpperCase() })}
              autoCapitalize="characters"
              multiline
              numberOfLines={2}
              error={errors.apartment}
            />
          </Section>

          <Section title="Schedule">
            <Row>
              <DateField
                label="Posting Date"
                value={values.postingDate}
                onChange={(postingDate) => update({ postingDate })}
                error={errors.postingDate}
              />
              <DateField
                label="Delivery Date"
                value={values.deliveryDate}
                onChange={(deliveryDate) => update({ deliveryDate })}
                error={errors.deliveryDate}
                disablePast={!editing}
              />
            </Row>
            <Row>
              <SelectField
                label="From"
                value={values.timeFrom}
                options={FROM_OPTIONS}
                onChange={(timeFrom) => update({ timeFrom })}
                error={errors.timeFrom}
              />
              <SelectField
                label="To"
                value={values.timeTo}
                options={TO_OPTIONS}
                onChange={(timeTo) => update({ timeTo })}
                error={errors.timeTo}
              />
            </Row>
            <TextField
              label="Dempio Number"
              value={values.trackingNo}
              onChangeText={(trackingNo) => update({ trackingNo })}
              disabled={!DEMPIO_EDITORS.includes(userName)}
            />
            <SelectField
              label="Company"
              value={values.company}
              options={toOptions(companies.data)}
              loading={companies.isFetching}
              onChange={(company) => update({ company, agent: 0 })}
              error={errors.company}
              searchable
            />
            <SelectField
              label="Agent"
              value={values.agent}
              options={toOptions(agents.currentData)}
              loading={agents.isFetching}
              disabled={!values.company}
              onChange={(agent) => update({ agent })}
              error={errors.agent}
              searchable
            />
            <SelectField
              label="Mode of Payment"
              value={values.paidThru}
              options={PAYMENT_ACCOUNTS}
              disabled={!values.agent}
              onChange={changePaidThru}
              error={errors.paidThru}
              searchable={false}
            />
            <TextField
              label="Account Name"
              value={values.accountName}
              onChangeText={(t) => update({ accountName: t.toUpperCase() })}
              autoCapitalize="characters"
              multiline
              numberOfLines={2}
            />
            <SelectField
              label="Type"
              value={values.type}
              options={TYPE_OPTIONS}
              onChange={(type) => update({ type })}
              disabled={roles.some((role) => AGENT_ROLES.includes(role))}
            />
          </Section>

          <Section title="Order Details">
            <Row>
              <TextField
                label="Reg (Qty)"
                value={values.regQty}
                onChangeText={(t) => update({ regQty: digits(t) })}
                keyboardType="number-pad"
                error={errors.regQty}
              />
              <TextField
                label="Half (Qty)"
                value={values.halfQty}
                onChangeText={(t) => update({ halfQty: digits(t) })}
                keyboardType="number-pad"
                error={errors.halfQty}
              />
            </Row>
            <Row>
              <TextField
                label="PL (Qty)"
                value={values.pl}
                onChangeText={(t) => update({ pl: digits(t) })}
                keyboardType="number-pad"
                error={errors.pl}
              />
              <TextField
                label="Sticker (Qty)"
                value={values.sticker}
                onChangeText={(t) => update({ sticker: digits(t) })}
                keyboardType="number-pad"
                error={errors.sticker}
              />
            </Row>
            <TextField
              label="Deposit"
              value={values.deposit}
              onChangeText={(t) => update({ deposit: digits(t) })}
              keyboardType="number-pad"
              error={errors.deposit}
            />
            <SwitchRow label="COD?" value={values.cod} onChange={changeCod} />
            <SwitchRow label="E-Collect?" value={values.isEcollect} onChange={(isEcollect) => update({ isEcollect })} />
            <SwitchRow label="Genkan?" value={values.isGenkan} onChange={changeGenkan} />
            {REPLACEMENT_USERS.includes(userName) && (
              <SwitchRow
                label="For Replacement?"
                value={values.isReplacement}
                onChange={(isReplacement) => update({ isReplacement })}
              />
            )}

            {/* What the client pays: worked out from the fields above, so shown as a summary, not as inputs. */}
            <View
              style={[styles.summary, { backgroundColor: theme.colors.surfaceVariant, borderRadius: theme.roundness }]}
            >
              <Amount label="Delivery charge" value={amounts.deliveryCharge} />
              <Amount label="Regular boxes" value={amounts.regAmount} />
              <Amount label="Half boxes" value={amounts.halfAmount} />
              <Amount label="Packing lists" value={amounts.plAmount} />
              <Amount label="Stickers" value={amounts.stickerAmount} />
              <Amount label="E-collect fee" value={amounts.eCollectRate} />
              <Amount label="Island charge" value={amounts.islandCharge} />
              <Divider style={styles.summaryDivider} />
              <Amount label="Total payable" value={amounts.totalPayable} strong />
            </View>

            <TextField
              label="Memo"
              value={values.memo}
              onChangeText={(t) => update({ memo: t.toUpperCase() })}
              autoCapitalize="characters"
              multiline
              numberOfLines={3}
            />
            <Row>
              <TextField
                label="Add'l Note"
                value={values.addnlNote}
                onChangeText={(t) => update({ addnlNote: t.toUpperCase() })}
                autoCapitalize="characters"
              />
              <SelectField
                label="Status"
                value={values.status}
                options={STATUS_OPTIONS}
                onChange={(status) => update({ status })}
                error={errors.status}
              />
            </Row>
            <TextField
              label="Operator"
              value={values.operator}
              onChangeText={(t) => update({ operator: t.toUpperCase() })}
              autoCapitalize="characters"
            />
          </Section>
        </View>

        {values.cod && (
          <View style={styles.destinations}>
            <Divider />
            <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
              DESTINATIONS (COD ONLY)
            </Text>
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
              <Text variant="bodySmall" style={{ color: theme.colors.error }}>
                {errors.orderChild}
              </Text>
            )}
            <View style={styles.addRow}>
              <Button
                mode="outlined"
                icon="plus"
                onPress={() => update({ orderChild: [...values.orderChild, newDestinationRow()] })}
              >
                Add destination
              </Button>
            </View>
          </View>
        )}
      </FormModal>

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

/** One destination of a COD order: where in the Philippines, which box size, and how many. */
function Destination({ number, row, order, errors, showAmounts, onChange, onRemove }: DestinationProps) {
  const theme = useTheme();
  const provinces = useGetStatesPhQuery();
  const cities = useGetCitiesPhQuery(row.stateId || skipToken);
  // The price loads once the row is complete, and again when what it depends on changes.
  const rate = useGetOrderRateQuery(destinationRateArgs(order, row) ?? skipToken);
  const quantity = Number(row.quantity) || 0;

  let amounts = 'Choose the city, equivalent and quantity to see the amounts.';
  if (rate.currentData) {
    const sagawa = (Number(rate.currentData.sagawa) || 0) * quantity;
    const privateAmount = (Number(rate.currentData.privateP) || 0) * quantity;
    amounts = `Sagawa: ${formatMoney(sagawa)}   ·   Private: ${formatMoney(privateAmount)}`;
  } else if (rate.isFetching) amounts = 'Getting the amounts…';
  else if (rate.isError) amounts = 'Could not get the amounts. They are checked again when you save.';

  return (
    <View style={[styles.destination, { borderColor: theme.colors.outline, borderRadius: theme.roundness }]}>
      <View style={styles.destinationHeader}>
        <Text variant="titleSmall">Destination {number}</Text>
        <IconButton
          icon="delete-outline"
          size={20}
          onPress={onRemove}
          accessibilityLabel={`Remove destination ${number}`}
          style={styles.removeButton}
        />
      </View>
      <View style={styles.destinationFields}>
        <View style={styles.destinationField}>
          <SelectField
            label="State"
            value={row.stateId}
            options={toOptions(provinces.data)}
            loading={provinces.isFetching}
            onChange={(stateId) => onChange({ stateId, cityId: 0 })}
            error={errors?.stateId}
            searchable
          />
        </View>
        <View style={styles.destinationField}>
          <SelectField
            label="City PH"
            value={row.cityId}
            options={toOptions(cities.currentData)}
            loading={cities.isFetching}
            disabled={!row.stateId}
            onChange={(cityId) => onChange({ cityId })}
            error={errors?.cityId}
            searchable
          />
        </View>
        <View style={styles.destinationField}>
          <SelectField
            label="Equivalent"
            value={row.equivalent}
            options={EQUIVALENT_OPTIONS}
            onChange={(equivalent) => onChange({ equivalent })}
            error={errors?.equivalent}
            searchable={false}
          />
        </View>
        <View style={styles.destinationField}>
          <TextField
            label="Quantity"
            value={row.quantity}
            onChangeText={(t) => onChange({ quantity: digits(t) })}
            keyboardType="number-pad"
            disabled={!row.equivalent}
            error={errors?.quantity}
          />
        </View>
      </View>
      {showAmounts && (
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {amounts}
        </Text>
      )}
    </View>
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

/** Two fields side by side, equal width. */
function Row({ children }: { children: ReactNode }) {
  return (
    <View style={styles.row}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={styles.cell}>
          {child}
        </View>
      ))}
    </View>
  );
}

function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <Text variant="bodyLarge">{label}</Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

/** One line of the payable summary. */
function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  const theme = useTheme();
  const style = strong ? { fontFamily: fontFamilies.semibold } : { color: theme.colors.onSurfaceVariant };
  return (
    <View style={styles.amount}>
      <Text variant={strong ? 'titleMedium' : 'bodyMedium'} style={style}>
        {label}
      </Text>
      <Text variant={strong ? 'titleMedium' : 'bodyMedium'} style={strong && style}>
        {formatMoney(value)}
      </Text>
    </View>
  );
}

/** Coloured message box (Paper's Banner can't be coloured per message). */
function Banner({ color, children }: { color: string; children: ReactNode }) {
  return (
    <View style={[styles.banner, { backgroundColor: color }]} accessibilityRole="alert">
      <Text variant="bodyMedium" style={styles.bannerText}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { padding: 48, alignItems: 'center', gap: 12 },
  sections: { gap: 24 },
  sectionsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  section: { flex: 1, gap: 12 },
  sectionTitle: { letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  cell: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  destinations: { gap: 12 },
  destination: { borderWidth: 1, padding: 12, gap: 8 },
  destinationHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  removeButton: { margin: 0 },
  destinationFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' },
  // Four in a row on wide screens, wrapping to two or one per row as the window narrows.
  destinationField: { flexGrow: 1, flexBasis: 200 },
  addRow: { flexDirection: 'row' },
  summary: { padding: 16, gap: 6 },
  summaryDivider: { marginVertical: 6 },
  amount: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  banner: { borderRadius: 8, padding: 12 },
  bannerText: { color: '#FFFFFF' },
});
