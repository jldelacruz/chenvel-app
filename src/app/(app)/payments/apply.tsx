import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Snackbar, Text, TextInput } from 'react-native-paper';

import {
  packagesFromResponse,
  toPayItemFromPackage,
  unpaidPackages,
  type Package,
  type ToPayItem,
} from '@/api/packages';
import { packageApplications, splitAcrossPayments, type PaymentApplication } from '@/api/payments';
import { AmountDialog } from '@/components/AmountDialog';
import { BlockButton } from '@/components/BlockButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { InfoDialog } from '@/components/InfoDialog';
import { Panel } from '@/components/Panel';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { Screen } from '@/components/Screen';
import { fieldStyles } from '@/components/TextField';
import { PackageConfirmDialog } from '@/features/payments/PackageConfirmDialog';
import { ToPayList, useDeleteButtons } from '@/features/payments/ToPayList';
import {
  addToPay,
  commissionPerPackage,
  ONE_PACKAGE_ONLY_MESSAGE,
  PACKAGE_SEARCH,
  totalPayable,
} from '@/features/payments/toPay';
import { useAppDispatch, useAppSelector } from '@/store';
import { errorMessage, useApplyPaymentMutation, useLazySearchPackagesQuery } from '@/store/api';
import {
  clearSelectedPayments,
  selectSelectedAvailableTotal,
  selectSelectedPaymentIds,
  selectSelectedPayments,
} from '@/store/paymentsSlice';
import { fontFamilies, spacing, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';
import { MIN_PARCEL_NUMBER_LENGTH, parcelNumberKind, parcelNumberLabel } from '@/utils/parcelNumber';

/** Result of the last press of +: an error, or which kind of number was entered. */
type Result = { type: 'error' | 'info'; message: string } | null;

export default function ApplyPaymentScreen() {
  const palette = usePalette();
  const dispatch = useAppDispatch();
  const swipeToDelete = !useDeleteButtons();
  const [number, setNumber] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [items, setItems] = useState<ToPayItem[]>([]);
  // Packages found by the last search, waiting for Yes / No one at a time (first one is shown).
  const [toConfirm, setToConfirm] = useState<Package[]>([]);
  const [notice, setNotice] = useState(''); // Snackbar text; empty = hidden.
  const [info, setInfo] = useState(''); // Info pop-up text; empty = hidden.
  const [errorPopup, setErrorPopup] = useState(''); // Error pop-up text; empty = hidden.
  // Applying one payment: "apply the whole amount?" question, then (on No) the amount input.
  const [askWholeAmount, setAskWholeAmount] = useState(false);
  const [askAmount, setAskAmount] = useState(false);

  const [searchPackages, { isFetching: searching }] = useLazySearchPackagesQuery();
  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');
  const selectedPaymentIds = useAppSelector(selectSelectedPaymentIds);
  const totalSelected = useAppSelector(selectSelectedAvailableTotal);
  const selectedPayments = useAppSelector(selectSelectedPayments);

  const trimmed = number.trim();
  const isError = result?.type === 'error';
  const total = totalPayable(items);
  // Several payments selected on the Payments screen can only go towards ONE package.
  // One payment (or none): any number of packages.
  const onePackageOnly = selectedPaymentIds.length > 1;
  const limitReached = onePackageOnly && items.length >= 1;

  // + / Enter: work out what kind of number was typed, look up its unpaid packages, then ask
  // about each one in the pop-up.
  const check = async () => {
    if (!trimmed) return;
    if (limitReached) {
      setInfo(ONE_PACKAGE_ONLY_MESSAGE);
      return;
    }
    if (trimmed.length < MIN_PARCEL_NUMBER_LENGTH) {
      setResult({ type: 'error', message: 'Invalid box number or tracking number' });
      return;
    }
    const kind = parcelNumberKind(trimmed);
    setResult({ type: 'info', message: parcelNumberLabel(kind) });

    const { searchBy, what } = PACKAGE_SEARCH[kind];
    const searched = `${what} ${trimmed}`;
    try {
      const found = packagesFromResponse(await searchPackages(unpaidPackages(searchBy, trimmed)).unwrap());
      if (found.length === 0) {
        setResult({ type: 'error', message: `No unpaid packages for ${searched}` });
        return;
      }
      // Only ask about packages that aren't in the list yet.
      const known = new Set(items.map((i) => i.id));
      const fresh = found.filter((pkg) => !known.has(toPayItemFromPackage(pkg).id));
      if (fresh.length === 0) {
        setNotice(`The package for ${searched} is already in the list.`);
        return;
      }
      setToConfirm(onePackageOnly ? fresh.slice(0, 1) : fresh);
    } catch (error) {
      setResult({ type: 'error', message: errorMessage(error) });
    }
  };

  // Yes: add the package to the list and clear the text box. No: just close the pop-up.
  // Either way, move on to the next found package, if any.
  const confirmYes = () => {
    const [pkg, ...rest] = toConfirm;
    if (!pkg) return;
    if (limitReached) {
      setToConfirm([]);
      setInfo(ONE_PACKAGE_ONLY_MESSAGE);
      return;
    }
    const item = toPayItemFromPackage(pkg);
    setItems((prev) => addToPay(prev, item));
    setNumber('');
    setResult(null);
    setNotice(`Added ${item.fullName}.`);
    setToConfirm(onePackageOnly ? [] : rest);
  };
  const confirmNo = () => setToConfirm((prev) => prev.slice(1));

  const remove = (item: ToPayItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setNotice(`Removed ${item.fullName}.`);
  };

  // Apply Payment (POST /payment/apply). The payables can't be more than the selected payments'
  // available amounts.
  // - One payment: ask how much of it to apply, then apply it to every package in the list. Each
  //   package's commission is what is left after paying the packages, shared equally:
  //   (amount - total payable) / number of packages (see commissionPerPackage).
  // - Several payments (one package): pay the package from the payment with the smallest available
  //   amount first, then the next, until it is paid (see splitAcrossPayments). No commission.
  const apply = () => {
    if (selectedPaymentIds.length === 0) {
      setInfo('Select a payment on the Payments screen first.');
      return;
    }
    if (total > totalSelected) {
      setErrorPopup('Selected payable exceeds the amount of the selected payment.');
      return;
    }
    const missing = items.find((item) => item.recordId == null);
    if (missing) {
      setErrorPopup(`Can’t apply to ${missing.fullName}: the server sent no id for this package.`);
      return;
    }
    if (selectedPaymentIds.length > 1) {
      const [item] = items; // Only one package is allowed with several payments.
      const body = splitAcrossPayments(selectedPayments, { recordId: item.recordId as number, amount: item.amount }, userName);
      if (!body) {
        setErrorPopup('Selected payable exceeds the amount of the selected payment.');
        return;
      }
      void submit(body);
      return;
    }
    // One payment selected: ask how much of it to apply before sending.
    setAskWholeAmount(true);
  };

  // "Do you want to apply the whole amount?" Yes: the payment's whole available amount.
  // No: ask for the amount.
  const applyWholeAmount = () => {
    setAskWholeAmount(false);
    submitOnePayment(commissionPerPackage(totalSelected, items));
  };
  const chooseAmount = () => {
    setAskWholeAmount(false);
    setAskAmount(true);
  };
  const applyAmount = (amount: number) => {
    setAskAmount(false);
    submitOnePayment(commissionPerPackage(amount, items));
  };

  /** The one selected payment, applied to every package in the list with `commission` on each entry. */
  const submitOnePayment = (commission: number) => {
    const packages = items.flatMap((item) => (item.recordId == null ? [] : [{ recordId: item.recordId, amount: item.amount }]));
    void submit(packageApplications(selectedPaymentIds[0], packages, userName, commission));
  };

  /** Sends POST /payment/apply; on success empties the list and the payment selection. */
  const submit = async (body: PaymentApplication[]) => {
    try {
      await applyPayment(body).unwrap();
      setItems([]);
      dispatch(clearSelectedPayments()); // Their available amounts have changed.
      setNotice('Payment applied.');
    } catch (error) {
      setErrorPopup(errorMessage(error));
    }
  };

  const muted = { color: palette.muted };

  return (
    <View style={styles.fill}>
      <Screen
        title="Apply Payment"
        subtitle="Input box number, tracking number or phone number to apply a payment."
        footer={
          <BlockButton onPress={apply} loading={applying} disabled={items.length === 0} icon="check">
            Apply Payment
          </BlockButton>
        }
      >
        <View>
          <View style={styles.formRow}>
            <TextInput
              style={[styles.input, { backgroundColor: palette.surface }]}
              contentStyle={fieldStyles.content}
              mode="outlined"
              outlineColor={palette.border}
              label="Box, tracking or phone number *"
              left={<TextInput.Icon icon="package-variant-closed" color={palette.muted} size={20} />}
              value={number}
              onChangeText={(text) => {
                setNumber(text);
                if (result) setResult(null); // The message describes the old text; hide it while typing.
              }}
              onSubmitEditing={check}
              returnKeyType="done"
              autoCapitalize="characters"
              autoCorrect={false}
              error={isError}
            />
            <PrimaryIconButton icon="plus" accessibilityLabel="Add" disabled={!trimmed} loading={searching} onPress={check} />
          </View>
          <HelperText
            type={isError ? 'error' : 'info'}
            visible={!!result}
            style={!isError && { color: palette.primary, fontFamily: fontFamilies.medium }}
          >
            {result?.message}
          </HelperText>
        </View>

        <View style={styles.section}>
          <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
            To Pay
          </Text>
          {items.length > 0 && swipeToDelete && (
            <Text variant="bodySmall" style={muted}>
              Swipe left on a row to delete it
            </Text>
          )}
          {onePackageOnly && (
            <Text variant="bodySmall" style={muted}>
              {selectedPaymentIds.length} payments selected: only one package can be added.
            </Text>
          )}
          <ToPayList items={items} onRemove={remove} />
        </View>

        {/* What the list costs, and what is left of the selected payments after paying it
            (negative when the list costs more than the payments cover). */}
        <Panel style={styles.summary}>
          <SummaryLine label="Total Payable" amount={total} color={palette.ink} />
          <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
          <SummaryLine label="Available Amount" amount={totalSelected - total} color={palette.error} />
        </Panel>
      </Screen>

      <ConfirmDialog
        visible={askWholeAmount}
        title="Apply Payment"
        message="Do you want to apply the whole amount?"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={applyWholeAmount}
        onCancel={chooseAmount}
        onDismiss={() => setAskWholeAmount(false)} // Tapping outside cancels; it isn't "No".
      />
      <AmountDialog
        visible={askAmount}
        title="How much do you want to apply?"
        min={total} // Must at least pay the packages, so the commission isn't negative.
        max={totalSelected}
        onConfirm={applyAmount}
        onCancel={() => setAskAmount(false)}
      />
      <InfoDialog message={info} onDismiss={() => setInfo('')} />
      <InfoDialog message={errorPopup} onDismiss={() => setErrorPopup('')} tone="error" />
      <PackageConfirmDialog pkg={toConfirm[0] ?? null} onYes={confirmYes} onNo={confirmNo} />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  formRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  input: { flex: 1 },
  section: { gap: spacing.compactCard, marginTop: 10 },
  summary: { paddingHorizontal: 16 },
  summaryLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  summaryDivider: { height: 1 },
  summaryAmount: { fontVariant: ['tabular-nums'] },
});

/** "Label ........ ¥1,234" line of the summary card. Screen readers announce changes. */
function SummaryLine({ label, amount, color }: { label: string; amount: number; color: string }) {
  const palette = usePalette();
  return (
    <View style={styles.summaryLine} accessibilityLiveRegion="polite">
      <Text variant="bodyLarge" style={{ color: palette.muted }}>
        {label}
      </Text>
      <Text variant="titleMedium" style={[styles.summaryAmount, { color }]}>
        {formatMoney(amount)}
      </Text>
    </View>
  );
}
