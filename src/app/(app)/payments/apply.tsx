import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';

import { toPayItemFromPackage, type Package, type ToPayItem } from '@/api/packages';
import { packageApplications, splitAcrossPayments, type PaymentApplication } from '@/api/payments';
import { AmountDialog } from '@/components/AmountDialog';
import { BlockButton } from '@/components/BlockButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { InfoDialog } from '@/components/InfoDialog';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { PackageConfirmDialog } from '@/features/payments/PackageConfirmDialog';
import { PackageSearchField, usePackageSearch } from '@/features/payments/PackageSearch';
import { SummaryLine } from '@/features/payments/SummaryLine';
import { ToPayList, useDeleteButtons } from '@/features/payments/ToPayList';
import { addToPay, commissionPerPackage, ONE_PACKAGE_ONLY_MESSAGE, totalPayable } from '@/features/payments/toPay';
import { useAppDispatch, useAppSelector } from '@/store';
import { errorMessage, useApplyPaymentMutation } from '@/store/api';
import {
  clearSelectedPayments,
  selectSelectedAvailableTotal,
  selectSelectedPaymentIds,
  selectSelectedPayments,
} from '@/store/paymentsSlice';
import { spacing, usePalette } from '@/theme';

/**
 * Applies the payment(s) selected on the Payments screen to packages. (Applying without a selected
 * payment is Auto Apply: see auto-apply.tsx.)
 */
export default function ApplyPaymentScreen() {
  const palette = usePalette();
  const dispatch = useAppDispatch();
  const swipeToDelete = !useDeleteButtons();
  const search = usePackageSearch();
  const [items, setItems] = useState<ToPayItem[]>([]);
  // Packages found by the last search, waiting for Yes / No one at a time (first one is shown).
  const [toConfirm, setToConfirm] = useState<Package[]>([]);
  const [notice, setNotice] = useState(''); // Snackbar text; empty = hidden.
  const [info, setInfo] = useState(''); // Info pop-up text; empty = hidden.
  const [errorPopup, setErrorPopup] = useState(''); // Error pop-up text; empty = hidden.
  const [applied, setApplied] = useState(false); // "Payment applied." pop-up.
  // Applying one payment: "apply the whole amount?" question, then (on No) the amount input.
  const [askWholeAmount, setAskWholeAmount] = useState(false);
  const [askAmount, setAskAmount] = useState(false);

  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');
  const selectedPaymentIds = useAppSelector(selectSelectedPaymentIds);
  const totalSelected = useAppSelector(selectSelectedAvailableTotal);
  const selectedPayments = useAppSelector(selectSelectedPayments);

  const total = totalPayable(items);
  // Several selected payments can only go towards ONE package. One payment: any number of packages.
  const onePackageOnly = selectedPaymentIds.length > 1;
  const limitReached = onePackageOnly && items.length >= 1;

  // + / Enter: look up the number's unpaid packages, then ask about each one in the pop-up.
  const check = async () => {
    if (!search.trimmed) return;
    if (limitReached) {
      setInfo(ONE_PACKAGE_ONLY_MESSAGE);
      return;
    }
    const found = await search.search();
    if (!found) return;
    // Only ask about packages that aren't in the list yet.
    const known = new Set(items.map((i) => i.id));
    const fresh = found.packages.filter((pkg) => !known.has(toPayItemFromPackage(pkg).id));
    if (fresh.length === 0) {
      setNotice(`The package for ${found.searched} is already in the list.`);
      return;
    }
    setToConfirm(onePackageOnly ? fresh.slice(0, 1) : fresh);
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
    search.clear();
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

  /** Sends POST /payment/apply; on success says so, then goes back to Payments. */
  const submit = async (body: PaymentApplication[]) => {
    try {
      await applyPayment(body).unwrap();
      setItems([]);
      setApplied(true);
    } catch (error) {
      setErrorPopup(errorMessage(error));
    }
  };

  // After "Payment applied.": the selected payments' amounts have changed, so unselect them and go
  // back to the (refreshed) Payments list.
  const finish = () => {
    setApplied(false);
    dispatch(clearSelectedPayments());
    backToPayments();
  };

  const muted = { color: palette.muted };
  const noPayment = selectedPaymentIds.length === 0 && !applied;

  return (
    <View style={styles.fill}>
      <Screen
        title="Apply Payment"
        icon="cash-check"
        wide // Same width as the Payments list on web / landscape.
        subtitle={
          selectedPaymentIds.length > 1
            ? `Apply the ${selectedPaymentIds.length} selected payments to a package.`
            : 'Input box number, tracking number or phone number to apply the selected payment.'
        }
        footer={
          noPayment ? undefined : (
            <BlockButton onPress={apply} loading={applying} disabled={items.length === 0} icon="check">
              Apply Payment
            </BlockButton>
          )
        }
      >
        {noPayment ? (
          // Opened without a selection (e.g. the page was reloaded): nothing to apply.
          <Panel style={styles.noPayment}>
            <EmptyState icon="credit-card-off-outline" message="No payment selected. Select a payment on the Payments screen." />
            <Button mode="contained" icon="arrow-left" onPress={backToPayments}>
              Go to Payments
            </Button>
          </Panel>
        ) : (
          <>
            <PackageSearchField search={search} onSubmit={check} />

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
          </>
        )}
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
      <InfoDialog message={applied ? 'Payment applied.' : ''} onDismiss={finish} />
      <InfoDialog message={info} onDismiss={() => setInfo('')} />
      <InfoDialog message={errorPopup} onDismiss={() => setErrorPopup('')} tone="error" />
      <PackageConfirmDialog pkg={toConfirm[0] ?? null} onYes={confirmYes} onNo={confirmNo} />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </View>
  );
}

/** Back to the Payments list (it is underneath when this screen was opened from it). */
const backToPayments = () => (router.canGoBack() ? router.back() : router.replace('/payments'));

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { gap: spacing.compactCard, marginTop: 10 },
  summary: { paddingHorizontal: 16 },
  summaryDivider: { height: 1 },
  noPayment: { alignItems: 'center', paddingBottom: 20 },
});
