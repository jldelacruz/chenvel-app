import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';

import { toPayItemFromPackage, type Package, type ToPayItem } from '@/api/packages';
import { customerPaymentFrom, packageApplications } from '@/api/payments';
import { AmountDialog } from '@/components/AmountDialog';
import { EmptyState } from '@/components/EmptyState';
import { InfoDialog } from '@/components/InfoDialog';
import { ListCard } from '@/components/ListCard';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { PackageConfirmDialog } from '@/features/payments/PackageConfirmDialog';
import { PackageSearchField, usePackageSearch } from '@/features/payments/PackageSearch';
import { commissionPerPackage } from '@/features/payments/toPay';
import { useAppSelector } from '@/store';
import {
  errorMessage,
  useApplyPaymentMutation,
  useLazyGetPaymentQuery,
  useLazySearchPaymentsByCustomerQuery,
} from '@/store/api';
import { spacing, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

/** A confirmed package and the sender's payment found for it, waiting for the amount to apply. */
type Pending = {
  item: ToPayItem & { recordId: number };
  payment: { id: number; available: number; payor: string };
};

/** A package paid on this screen (listed under "Applied" until the screen is left). */
type Applied = { key: string; name: string; number: string; amount: number; paymentId: number };

/**
 * Auto Apply: pay a package without picking a payment first.
 *   1. Search the package by box, tracking or phone number and confirm it (Yes / No).
 *   2. Yes: the sender's payments are looked up (GET /payment/customerName with the package's
 *      `senderFullName2`) and the first one is used.
 *   3. Pop-up: how much of that payment to apply (at least the payable; the rest is commission).
 *   4. Applied right away (POST /payment/apply).
 */
export default function AutoApplyScreen() {
  const palette = usePalette();
  const search = usePackageSearch();
  // Packages found by the last search, waiting for Yes / No one at a time (first one is shown).
  const [toConfirm, setToConfirm] = useState<Package[]>([]);
  const [findingPaymentOf, setFindingPaymentOf] = useState(''); // Sender being looked up.
  const [pending, setPending] = useState<Pending | null>(null);
  const [applied, setApplied] = useState<Applied[]>([]);
  const [notice, setNotice] = useState(''); // Snackbar text; empty = hidden.
  const [info, setInfo] = useState(''); // Info pop-up text; empty = hidden.
  const [errorPopup, setErrorPopup] = useState(''); // Error pop-up text; empty = hidden.

  const [searchPaymentsByCustomer] = useLazySearchPaymentsByCustomerQuery();
  const [getPayment] = useLazyGetPaymentQuery();
  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');

  // Busy with a confirmed package: the next found package waits until it is done.
  const busy = !!findingPaymentOf || !!pending || applying;

  // + / Enter: look up the number's unpaid packages, then ask about each one in the pop-up.
  const check = async () => {
    if (!search.trimmed || busy) return;
    const found = await search.search();
    if (found) setToConfirm(found.packages);
  };

  const confirmNo = () => setToConfirm((prev) => prev.slice(1));

  // Yes: find the sender's payment, then ask how much of it to apply.
  const confirmYes = async () => {
    const [pkg, ...rest] = toConfirm;
    if (!pkg) return;
    setToConfirm(rest);

    const item = toPayItemFromPackage(pkg);
    if (item.recordId == null) {
      setErrorPopup(`Can’t apply to ${item.fullName}: the server sent no id for this package.`);
      return;
    }
    const name = (pkg.senderFullName2 || pkg.senderFullName || '').trim();
    if (!name) {
      setErrorPopup('Can’t look up a payment: the package has no sender name.');
      return;
    }

    setFindingPaymentOf(name);
    try {
      const found = customerPaymentFrom((await searchPaymentsByCustomer(name).unwrap())[0]);
      if (!found) {
        setInfo(`No payment found for ${name}.`);
        return;
      }
      // The available amount: the result's `balance` (else, if it has none, the payment's own).
      const available = found.available ?? (await getPayment(found.id).unwrap()).excess;
      const payor = found.payor || name;
      if (available < item.amount) {
        setErrorPopup(
          `Payment #${found.id} of ${payor} has ${formatMoney(available)} available, not enough to pay ${formatMoney(item.amount)}.`,
        );
        return;
      }
      setPending({ item: { ...item, recordId: item.recordId }, payment: { id: found.id, available, payor } });
    } catch (error) {
      setErrorPopup(`Couldn’t find a payment for ${name}. ${errorMessage(error)}`);
    } finally {
      setFindingPaymentOf('');
    }
  };

  // The amount was entered: apply it. What is left after the payable is the commission.
  const applyAmount = async (amount: number) => {
    if (!pending) return;
    const { item, payment } = pending;
    setPending(null);
    const commission = commissionPerPackage(amount, [item]);
    try {
      await applyPayment(
        packageApplications(payment.id, [{ recordId: item.recordId, amount: item.amount }], userName, commission),
      ).unwrap();
      setApplied((prev) => [
        { key: `${item.id}-${Date.now()}`, name: item.fullName, number: item.number, amount, paymentId: payment.id },
        ...prev,
      ]);
      search.clear();
      setNotice(`Applied ${formatMoney(amount)} to ${item.fullName}.`);
    } catch (error) {
      setErrorPopup(errorMessage(error));
    }
  };

  const cancelAmount = () => {
    setPending(null);
    setNotice('Not applied.');
  };

  return (
    <View style={styles.fill}>
      {/* `wide`: same width as the Payments list on web / landscape. */}
      <Screen wide icon="cash-plus" title="Auto Apply" subtitle="Input box number, tracking number or phone number. The sender’s payment is used.">
        <PackageSearchField search={search} onSubmit={check} />

        {(!!findingPaymentOf || applying) && (
          <Text variant="bodySmall" style={{ color: palette.primary }} accessibilityLiveRegion="polite">
            {findingPaymentOf ? `Finding ${findingPaymentOf}’s payment…` : 'Applying payment…'}
          </Text>
        )}

        <View style={styles.section}>
          <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
            Applied
          </Text>
          {applied.length === 0 ? (
            <Panel>
              <EmptyState icon="cash-check" message="Packages you pay here are listed here." />
            </Panel>
          ) : (
            applied.map((entry) => (
              <ListCard
                key={entry.key}
                icon="check-circle-outline"
                title={entry.name}
                subtitle={[entry.number, `Payment #${entry.paymentId}`].filter(Boolean).join(' · ')}
                trailing={
                  <Text variant="titleSmall" style={[styles.amount, { color: palette.ink }]}>
                    {formatMoney(entry.amount)}
                  </Text>
                }
              />
            ))
          )}
        </View>
      </Screen>

      <PackageConfirmDialog pkg={busy ? null : (toConfirm[0] ?? null)} onYes={confirmYes} onNo={confirmNo} />
      <AmountDialog
        visible={!!pending}
        title="How much do you want to apply?"
        message={
          pending
            ? `Payment #${pending.payment.id} of ${pending.payment.payor}: ${formatMoney(pending.payment.available)} available.\n` +
              `${pending.item.fullName}’s payable: ${formatMoney(pending.item.amount)}.`
            : undefined
        }
        min={pending?.item.amount} // Must at least pay the package, so the commission isn't negative.
        max={pending?.payment.available ?? 0}
        onConfirm={(amount) => void applyAmount(amount)}
        onCancel={cancelAmount}
      />
      <InfoDialog message={info} onDismiss={() => setInfo('')} />
      <InfoDialog message={errorPopup} onDismiss={() => setErrorPopup('')} tone="error" />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { gap: spacing.compactCard, marginTop: 10 },
  amount: { fontVariant: ['tabular-nums'] },
});
