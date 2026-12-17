import { skipToken } from '@reduxjs/toolkit/query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';

import { packageDestination, toPayItemFromPackage, type Package, type ToPayItem } from '@/api/packages';
import { customerPaymentFrom, packageApplications } from '@/api/payments';
import { AmountDialog } from '@/components/AmountDialog';
import { BlockButton } from '@/components/BlockButton';
import { DetailSection, type DetailRow } from '@/components/DetailRows';
import { InfoDialog } from '@/components/InfoDialog';
import { ListCard } from '@/components/ListCard';
import { Screen } from '@/components/Screen';
import { PackageSearchField, usePackageSearch } from '@/features/payments/PackageSearch';
import { ReceiptApplyDialog } from '@/features/payments/ReceiptApplyDialog';
import { commissionPerPackage } from '@/features/payments/toPay';
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber';
import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  api,
  errorMessage,
  type TotalExcessArgs,
  useApplyPaymentMutation,
  useGetTotalExcessQuery,
  useLazyGetPaymentQuery,
  useLazySearchPaymentsByCustomerQuery,
} from '@/store/api';
import { fontFamilies, radii, spacing, usePalette } from '@/theme';
import { boxSize, formatMoney } from '@/utils/format';

/** A confirmed package and the sender's payment found for it, waiting for the amount to apply. */
type Pending = {
  item: ToPayItem & { recordId: number };
  payment: { id: number; available: number; payor: string };
};

/**
 * Auto Apply: pay a package without picking a payment first.
 *   1. Search the package by box, tracking or phone number; what is found is shown under the field
 *      (when the number has several unpaid packages, tap one to pick it).
 *   2. Apply (bottom button): the sender's payments are looked up (GET /payment/customerName with
 *      the package's `senderFullName2`) and the first one is used.
 *   3. Pop-up: how much of that payment to apply (at least the payable; the rest is commission).
 *   4. Applied right away (POST /payment/apply).
 */
export default function AutoApplyScreen() {
  const palette = usePalette();
  const compact = useCompactLayout(); // REG/HLF on phones, REGULAR/HALF on wide screens.
  const search = usePackageSearch();
  // Packages found by the last search, and the one picked to apply to.
  const [found, setFound] = useState<Package[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected: Package | undefined = found[selectedIndex];
  const [findingPaymentOf, setFindingPaymentOf] = useState(''); // Sender being looked up.
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState(''); // Snackbar text; empty = hidden.
  const [info, setInfo] = useState(''); // Info pop-up text; empty = hidden.
  const [errorPopup, setErrorPopup] = useState(''); // Error pop-up text; empty = hidden.
  const [uploadOpen, setUploadOpen] = useState(false); // The Auto Apply via Receipt pop-up.

  const [searchPaymentsByCustomer] = useLazySearchPaymentsByCustomerQuery();
  const [getPayment] = useLazyGetPaymentQuery();
  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');
  const user = useAppSelector((state) => state.auth.session?.user);

  // The user's total available amount (confirmed, not on hold, verified payments).
  const totalExcessArgs: TotalExcessArgs | null = user
    ? { companyId: user.companyId, agentId: user.agentId, isConfirmed: true, isHold: false, status: 'VERIFIED' }
    : null;
  const totalExcess = useGetTotalExcessQuery(totalExcessArgs ?? skipToken);
  const dispatch = useAppDispatch();

  // Applying a package: no new search or apply until it is done.
  const busy = !!findingPaymentOf || !!pending || applying;

  // Search / Enter: look up the number's unpaid packages and show them under the field.
  const check = async () => {
    if (!search.trimmed || busy) return;
    const result = await search.search();
    setFound(result?.packages ?? []);
    setSelectedIndex(0);
  };

  // Apply: find the sender's payment, then ask how much of it to apply.
  const startApply = async () => {
    const pkg = selected;
    if (!pkg || busy) return;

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
      // Take the applied amount off the total right away; the total is then reloaded from the
      // server (applying refreshes payment data), which replaces this with its own figure.
      if (totalExcessArgs) {
        dispatch(
          api.util.updateQueryData('getTotalExcess', totalExcessArgs, (total) =>
            total == null ? total : Math.max(0, total - amount),
          ),
        );
      }
      // The package is paid: take it off the found list (the field is cleared once none are left).
      const left = found.filter((pkg) => toPayItemFromPackage(pkg).id !== item.id);
      setFound(left);
      setSelectedIndex(0);
      if (left.length === 0) search.clear();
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
      <Screen
        wide
        icon="cash-plus"
        title="Auto Apply"
        subtitle="Input box number, tracking number or phone number. The sender’s payment is used."
        footer={
          <BlockButton
            icon="check"
            onPress={() => void startApply()}
            loading={!!findingPaymentOf || applying}
            disabled={!selected || busy}
          >
            Apply
          </BlockButton>
        }
      >
        {totalExcess.isError ? (
          <Text variant="bodyMedium" style={{ color: palette.error }}>
            Couldn’t load the total available amount. {errorMessage(totalExcess.error)}
          </Text>
        ) : (
          // Label on top, the amount big under it, both on the left. Screen readers announce changes.
          <View style={styles.total} accessibilityLiveRegion="polite">
            <Text variant="bodyLarge" style={{ color: palette.muted }}>
              {totalExcess.isFetching && totalExcess.data == null ? 'Total Available (loading…)' : 'Total Available'}
            </Text>
            {/* Mounted once the total has loaded, so it counts only on later changes (not from 0). */}
            {totalExcess.data == null ? (
              <Text variant="displaySmall" style={[styles.totalAmount, { color: palette.primary }]}>
                {formatMoney(0)}
              </Text>
            ) : (
              <AnimatedTotal amount={totalExcess.data} />
            )}
          </View>
        )}

        <PackageSearchField search={search} onSubmit={check} buttonIcon="magnify" buttonLabel="Search" />

        {/* The other way to apply: upload a receipt instead of searching a package. */}
        <View style={styles.orRow}>
          <View style={[styles.orLine, { backgroundColor: palette.border }]} />
          <Text variant="labelLarge" style={{ color: palette.muted }}>
            or
          </Text>
          <View style={[styles.orLine, { backgroundColor: palette.border }]} />
        </View>
        {/* Same box as the search field above: white, grey border, 14px corners, 50 tall. */}
        <Button
          mode="outlined"
          icon="upload"
          onPress={() => setUploadOpen(true)}
          style={[styles.receiptButton, { backgroundColor: palette.surface, borderColor: palette.border }]}
          contentStyle={styles.receiptButtonContent}
        >
          Auto apply via receipt
        </Button>

        {found.length > 1 && (
          <View style={styles.section}>
            <Text variant="titleMedium" accessibilityRole="header" style={{ color: palette.ink }}>
              Found {found.length} packages
            </Text>
            {found.map((pkg, i) => (
              <ListCard
                key={toPayItemFromPackage(pkg).id}
                icon={i === selectedIndex ? 'radiobox-marked' : 'radiobox-blank'}
                title={pkg.senderFullName || '-'}
                subtitle={pkg.boxno || pkg.trackNo}
                onPress={busy ? undefined : () => setSelectedIndex(i)}
                trailing={
                  <Text variant="titleSmall" style={[styles.amount, { color: palette.ink }]}>
                    {formatMoney(Number(pkg.payable) || 0)}
                  </Text>
                }
                accessibilityLabel={`Pick ${pkg.senderFullName}, ${pkg.boxno || pkg.trackNo}`}
              />
            ))}
          </View>
        )}

        {selected && <DetailSection title="Package" rows={packageRows(selected, compact)} />}

        {(!!findingPaymentOf || applying) && (
          <Text variant="bodySmall" style={{ color: palette.primary }} accessibilityLiveRegion="polite">
            {findingPaymentOf ? `Finding ${findingPaymentOf}’s payment…` : 'Applying payment…'}
          </Text>
        )}
      </Screen>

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
      <ReceiptApplyDialog visible={uploadOpen} onDismiss={() => setUploadOpen(false)} />
      <InfoDialog message={info} onDismiss={() => setInfo('')} />
      <InfoDialog message={errorPopup} onDismiss={() => setErrorPopup('')} tone="error" />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </View>
  );
}

/** The total in big type; it counts down to the new figure (in red) when it drops. */
function AnimatedTotal({ amount }: { amount: number }) {
  const palette = usePalette();
  const { value, decreasing } = useAnimatedNumber(amount);
  return (
    <Text
      variant="displaySmall"
      style={[styles.totalAmount, { color: decreasing ? palette.error : palette.primary }]}
      accessibilityLabel={formatMoney(amount)} // Screen readers get the final figure, not each step.
    >
      {formatMoney(Math.round(value))}
    </Text>
  );
}

/** The found package's details (empty values show as "-"). */
const packageRows = (pkg: Package, short: boolean): DetailRow[] => [
  ['Box #', pkg.boxno],
  ['Tracking #', pkg.trackNo || '-'],
  ['Sender', pkg.senderFullName],
  ['Receiver', pkg.receiverFullName],
  ['Size', boxSize(pkg.equivalent, short)],
  ['Destination', packageDestination(pkg)],
  ['Payable', formatMoney(Number(pkg.payable) || 0)],
];

const styles = StyleSheet.create({
  fill: { flex: 1 },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orLine: { flex: 1, height: 1 },
  receiptButton: { borderRadius: radii.sm },
  receiptButtonContent: { height: 50 },
  section: { gap: spacing.compactCard, marginTop: 10 },
  amount: { fontVariant: ['tabular-nums'] },
  total: { gap: 4, paddingVertical: 8 },
  totalAmount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
