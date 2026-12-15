import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Text } from 'react-native-paper';

import { toPayItemFromPackage, type Package, type ToPayItem } from '@/api/packages';
import { packageApplications } from '@/api/payments';
import { AmountDialog } from '@/components/AmountDialog';
import { AppDialog } from '@/components/AppDialog';
import { ListCard } from '@/components/ListCard';
import { PackageSearchField, usePackageSearch } from '@/features/payments/PackageSearch';
import { commissionPerPackage } from '@/features/payments/toPay';
import { useAppSelector } from '@/store';
import {
  errorMessage,
  useApplyPaymentMutation,
  useLazyGetPaymentQuery,
  useVerifyReceiptMutation,
} from '@/store/api';
import { spacing, usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

type Props = { visible: boolean; onDismiss: () => void };

/** The payment the package will be paid from. */
type MatchedPayment = {
  id: number;
  payor: string;
  amount: number;
  /** What is left to apply (the receipt check's `availableAmount`); null if the server sent none. */
  available: number | null;
  payorMatched: boolean;
};

/** The picked package, waiting for the amount to apply. */
type Pending = { item: ToPayItem & { recordId: number }; available: number };

/**
 * Auto apply via receipt:
 *   1. Upload a photo of the payment receipt; the server reads it and looks for the matching
 *      payment (POST /payment/verify-receipt).
 *   2. Only once a payment is found does the package search field show (same lookup as Auto Apply).
 *   3. Pick a found package and Apply: a pop-up asks how much of the payment's available amount
 *      (sent by the receipt check) to apply (at least the payable; the rest is commission), and it
 *      is applied (POST /payment/apply). The available amount is then reloaded for the next package.
 */
export function ReceiptApplyDialog({ visible, onDismiss }: Props) {
  const palette = usePalette();
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');
  const [verifyReceipt, { isLoading: verifying }] = useVerifyReceiptMutation();
  const [getPayment] = useLazyGetPaymentQuery();
  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();

  const [payment, setPayment] = useState<MatchedPayment | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(''); // Success line; empty = hidden.
  const search = usePackageSearch();
  const [found, setFound] = useState<Package[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected: Package | undefined = found[selectedIndex];
  const [loadingPayment, setLoadingPayment] = useState(false); // Loading the payment's available amount.
  const [pending, setPending] = useState<Pending | null>(null);

  const busy = verifying || loadingPayment || applying || !!pending;

  const reset = () => {
    setPayment(null);
    setError('');
    setNotice('');
    search.clear();
    setFound([]);
    setSelectedIndex(0);
  };

  const close = () => {
    if (busy) return; // Wait for the running request to finish.
    reset();
    onDismiss();
  };

  // Upload: pick an image, send it, and keep the payment the server matched to it.
  const upload = async () => {
    if (busy) return;
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    reset();
    try {
      const result = await verifyReceipt({
        uri: asset.uri,
        name: asset.fileName || 'receipt.jpg',
        type: asset.mimeType || 'image/jpeg',
      }).unwrap();
      const id = Number(result.payment?.id);
      if (!Number.isInteger(id) || id <= 0) {
        setError('The server found a payment but sent no id for it.');
        return;
      }
      setPayment({
        id,
        payor: result.payment.payor ?? '',
        amount: Number(result.payment.amount) || 0,
        available: result.payment.availableAmount == null ? null : Number(result.payment.availableAmount) || 0,
        payorMatched: result.payorMatched !== false,
      });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const check = async () => {
    if (!search.trimmed || search.searching || busy) return;
    setError('');
    setNotice('');
    const result = await search.search();
    setFound(result?.packages ?? []);
    setSelectedIndex(0);
  };

  // Apply: ask how much of the payment's available amount to apply.
  const startApply = async () => {
    if (!payment || !selected || busy) return;
    setError('');
    setNotice('');
    const item = toPayItemFromPackage(selected);
    if (item.recordId == null) {
      setError(`Can’t apply to ${item.fullName}: the server sent no id for this package.`);
      return;
    }
    setLoadingPayment(true);
    try {
      // The receipt check's figure; only if it sent none, the payment's own.
      const available = payment.available ?? (await getPayment(payment.id).unwrap()).excess;
      if (available < item.amount) {
        setError(
          `Payment #${payment.id} has ${formatMoney(available)} available, not enough to pay ${formatMoney(item.amount)}.`,
        );
        return;
      }
      setPending({ item: { ...item, recordId: item.recordId }, available });
    } catch (e) {
      setError(`Couldn’t load payment #${payment.id}. ${errorMessage(e)}`);
    } finally {
      setLoadingPayment(false);
    }
  };

  // The amount was entered: apply it. What is left after the payable is the commission.
  const applyAmount = async (amount: number) => {
    if (!pending || !payment) return;
    const { item } = pending;
    setPending(null);
    const commission = commissionPerPackage(amount, [item]);
    try {
      await applyPayment(
        packageApplications(payment.id, [{ recordId: item.recordId, amount: item.amount }], userName, commission),
      ).unwrap();
      // The package is paid: take it off the list (the field is cleared once none are left).
      const left = found.filter((pkg) => toPayItemFromPackage(pkg).id !== item.id);
      setFound(left);
      setSelectedIndex(0);
      if (left.length === 0) search.clear();
      setNotice(`Applied ${formatMoney(amount)} to ${item.fullName}.`);
    } catch (e) {
      setError(errorMessage(e));
      return;
    }
    // Less is available now. Take the applied amount off, then use the server's own figure
    // (if it can't be loaded, the next Apply loads it).
    const paymentId = payment.id;
    const setAvailable = (available: number | null) =>
      setPayment((current) => (current?.id === paymentId ? { ...current, available } : current));
    setAvailable(Math.max(0, pending.available - amount));
    try {
      setAvailable((await getPayment(paymentId).unwrap()).excess);
    } catch {
      setAvailable(null);
    }
  };

  return (
    <>
      <AppDialog visible={visible} onDismiss={close}>
        <Dialog.Title>Auto apply via receipt</Dialog.Title>
        <Dialog.Content style={styles.content}>
          <Button mode="contained" icon="upload" onPress={() => void upload()} loading={verifying} disabled={busy}>
            {verifying ? 'Checking receipt…' : payment ? 'Upload another receipt' : 'Upload receipt'}
          </Button>

          {!!error && (
            <Text variant="bodyMedium" style={{ color: palette.error }} accessibilityRole="alert">
              {error}
            </Text>
          )}
          {!!notice && (
            <Text variant="bodyMedium" style={{ color: palette.primary }} accessibilityLiveRegion="polite">
              {notice}
            </Text>
          )}

          {payment && (
            <>
              <ListCard
                icon="check-circle-outline"
                title={payment.payor || '-'}
                subtitle={
                  `Payment #${payment.id} · ${formatMoney(payment.amount)}` +
                  (payment.payorMatched ? '' : '\nName differs from the receipt')
                }
                subtitleLines={2}
                trailing={
                  <View style={styles.available}>
                    <Text variant="labelSmall" style={{ color: palette.muted }}>
                      Available
                    </Text>
                    <Text variant="titleSmall" style={[styles.amount, { color: palette.primary }]}>
                      {payment.available == null ? '-' : formatMoney(payment.available)}
                    </Text>
                  </View>
                }
              />
              <PackageSearchField
                search={search}
                onSubmit={() => void check()}
                buttonIcon="magnify"
                buttonLabel="Search"
              />
              {found.length > 0 && (
                <ScrollView style={styles.list} contentContainerStyle={styles.content}>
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
                </ScrollView>
              )}
            </>
          )}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={close} disabled={busy}>
            Close
          </Button>
          {/* Only once a receipt was matched to a payment. */}
          {payment && (
            <Button
              mode="contained"
              onPress={() => void startApply()}
              loading={applying || loadingPayment}
              disabled={!selected || busy}
              style={styles.apply}
            >
              Apply
            </Button>
          )}
        </Dialog.Actions>
      </AppDialog>

      {/* After the dialog above, so it opens on top of it. */}
      <AmountDialog
        visible={!!pending}
        title="How much do you want to apply?"
        message={
          pending && payment
            ? `Payment #${payment.id} of ${payment.payor || '-'}: ${formatMoney(pending.available)} available.\n` +
              `${pending.item.fullName}’s payable: ${formatMoney(pending.item.amount)}.`
            : undefined
        }
        min={pending?.item.amount} // Must at least pay the package, so the commission isn't negative.
        max={pending?.available ?? 0}
        onConfirm={(amount) => void applyAmount(amount)}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.compactCard },
  list: { maxHeight: 240 },
  amount: { fontVariant: ['tabular-nums'] },
  available: { alignItems: 'flex-end' },
  apply: { minWidth: 88 },
});
