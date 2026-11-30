import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Button, Divider, HelperText, IconButton, Snackbar, Text, TextInput, useTheme } from 'react-native-paper';

import { InfoDialog } from '@/components/InfoDialog';
import { PackageConfirmDialog } from '@/components/PackageConfirmDialog';
import { Panel } from '@/components/Panel';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { Screen } from '@/components/Screen';
import { SwipeToDeleteRow } from '@/components/SwipeToDeleteRow';
import {
  packagesFromResponse,
  toPayItemFromPackage,
  unpaidPackages,
  type PackageSearchBy,
  type Package,
  type ToPayItem,
} from '@/api/packages';
import { useAppDispatch, useAppSelector } from '@/store';
import { packageApplications } from '@/api/payments';
import { errorMessage, useApplyPaymentMutation, useLazySearchPackagesQuery } from '@/store/api';
import { clearSelectedPayments } from '@/store/paymentsSlice';
import { fontFamilies, shadows } from '@/theme';
import { formatMoney, truncate } from '@/utils/format';
import {
  MIN_PARCEL_NUMBER_LENGTH,
  type ParcelNumberKind,
  parcelNumberKind,
  parcelNumberLabel,
} from '@/utils/parcelNumber';

/** The To Pay list shows this many rows; any more scroll inside the list. */
const VISIBLE_ROWS = 5;

/** Newest package (highest id) first. Ids are package ids as text; non-numeric ones go last. */
const sortToPay = (items: ToPayItem[]) =>
  [...items].sort((a, b) => (Number(b.id) || -Infinity) - (Number(a.id) || -Infinity));

/** Payor names in the To Pay list are cut to this many characters, then "...". */
const MAX_NAME_LENGTH = 18;

/** From this window width up (desktop / tablet), rows get a visible Delete button instead of swipe. */
const WIDE_LAYOUT = 768;

/** For each kind of number: how the server searches it, and how messages name it. */
const SEARCH: Record<ParcelNumberKind, { searchBy: PackageSearchBy; what: string }> = {
  box: { searchBy: 'Box Number', what: 'box' },
  tracking: { searchBy: 'Tracking Number', what: 'tracking number' },
  phone: { searchBy: 'Sender Phone', what: 'phone number' },
};

/** Result of the last press of +: an error, or which kind of number was entered. */
type Result = { type: 'error' | 'info'; message: string } | null;

export default function ApplyPaymentScreen() {
  const theme = useTheme();
  const isWide = useWindowDimensions().width >= WIDE_LAYOUT;
  const [number, setNumber] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [items, setItems] = useState<ToPayItem[]>([]);
  const [notice, setNotice] = useState('');
  // Packages found by the last search, waiting for Yes / No one at a time (first one is shown).
  const [toConfirm, setToConfirm] = useState<Package[]>([]);
  // Measured row heights (by id), used to size the list to exactly VISIBLE_ROWS rows.
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({});
  const [searchPackages, { isFetching: searching }] = useLazySearchPackagesQuery();

  const trimmed = number.trim();
  const isError = result?.type === 'error';

  // Several payments selected on the Payments screen: they can only go towards ONE package.
  // One payment (or none): any number of packages.
  const selectedPaymentIds = useAppSelector((state) => state.payments.selectedPaymentIds);
  const selectedAvailable = useAppSelector((state) => state.payments.selectedAvailable);
  const userName = useAppSelector((state) => state.auth.session?.user.userName ?? '');
  const selectedPaymentCount = selectedPaymentIds.length;
  const dispatch = useAppDispatch();
  const [applyPayment, { isLoading: applying }] = useApplyPaymentMutation();
  const onePackageOnly = selectedPaymentCount > 1;
  const limitReached = onePackageOnly && items.length >= 1;
  const limitMessage = 'You can only add one payable if you selected multiple payments.';
  const [info, setInfo] = useState(''); // Message for the info pop-up; empty = hidden.
  const [errorPopup, setErrorPopup] = useState(''); // Message for the error pop-up.

  const check = () => {
    if (!trimmed) return;
    if (limitReached) {
      setInfo(limitMessage);
      return;
    }
    if (trimmed.length < MIN_PARCEL_NUMBER_LENGTH) {
      setResult({ type: 'error', message: 'Invalid box number or tracking number' });
      return;
    }
    const kind = parcelNumberKind(trimmed);
    setResult({ type: 'info', message: parcelNumberLabel(kind) });

    // Look up unpaid packages by box number, tracking number or sender's phone, then confirm
    // each one in the pop-up.
    const value = trimmed;
    const what = `${SEARCH[kind].what} ${value}`;
    searchPackages(unpaidPackages(SEARCH[kind].searchBy, value))
      .unwrap()
      .then((response) => {
        const found = packagesFromResponse(response);
        if (found.length === 0) {
          // Development builds only: show what the server sent, to tell "nothing found" apart
          // from a response shape the app doesn't read.
          if (__DEV__) console.log('[package/filter] no packages read from response:', response);
          setResult({ type: 'error', message: `No unpaid packages for ${what}` });
          return;
        }
        // Only ask about packages that aren't in the list yet.
        const known = new Set(items.map((i) => i.id));
        const fresh = found.filter((pkg) => !known.has(toPayItemFromPackage(pkg).id));
        if (fresh.length === 0) {
          setNotice(`The package for ${what} is already in the list.`);
          return;
        }
        // Only one package allowed: ask about the first one only.
        setToConfirm(onePackageOnly ? fresh.slice(0, 1) : fresh);
      })
      .catch((error) => setResult({ type: 'error', message: errorMessage(error) }));
  };

  // Yes: add the package to the list and clear the text box. No: just close the pop-up.
  // Either way, move on to the next found package, if any.
  const confirmYes = () => {
    const [pkg, ...rest] = toConfirm;
    if (!pkg) return;
    if (limitReached) {
      setToConfirm([]);
      setInfo(limitMessage);
      return;
    }
    const item = toPayItemFromPackage(pkg);
    setItems((prev) => (prev.some((i) => i.id === item.id) ? prev : sortToPay([...prev, item])));
    setNumber('');
    setResult(null);
    setNotice(`Added ${item.fullName}.`);
    setToConfirm(onePackageOnly ? [] : rest);
  };
  const confirmNo = () => setToConfirm((prev) => prev.slice(1));

  // Apply Payment: the payables can't be more than the selected payments' available amounts.
  // One payment selected: apply it to every package in the list (POST /payment/apply).
  const apply = async () => {
    const totalSelected = selectedPaymentIds.reduce((sum, id) => sum + (Number(selectedAvailable[id]) || 0), 0);
    if (selectedPaymentCount === 0) {
      setInfo('Select a payment on the Payments screen first.');
      return;
    }
    if (totalPayable > totalSelected) {
      setErrorPopup('Selected payable exceeds the amount of the selected payment.');
      return;
    }
    if (selectedPaymentCount > 1) {
      // TODO: several payments -> one package (the API also has POST /payment/apply/multiple).
      setInfo('Applying several payments isn’t set up yet.');
      return;
    }
    const missingId = items.find((item) => item.recordId == null);
    if (missingId) {
      setErrorPopup(`Can’t apply to ${missingId.fullName}: the server sent no id for this package.`);
      return;
    }
    const body = packageApplications(
      selectedPaymentIds[0],
      items.map((item) => ({ recordId: item.recordId as number, amount: item.amount })),
      userName,
    );
    try {
      await applyPayment(body).unwrap();
      setItems([]);
      dispatch(clearSelectedPayments()); // Their available amounts have changed.
      setNotice('Payment applied.');
    } catch (error) {
      setErrorPopup(errorMessage(error));
    }
  };

  const remove = (item: ToPayItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setNotice(`Removed ${item.fullName}.`);
  };

  // Height of the first VISIBLE_ROWS rows once they have been measured; until then, no limit.
  const firstRows = items.slice(0, VISIBLE_ROWS);
  const listMaxHeight =
    items.length > VISIBLE_ROWS && firstRows.every((item) => rowHeights[item.id])
      ? firstRows.reduce((sum, item) => sum + rowHeights[item.id], 0)
      : undefined;

  const muted = { color: theme.colors.onSurfaceVariant };
  // Sum of the payables of every package in the To Pay list.
  const totalPayable = items.reduce((sum, item) => sum + item.amount, 0);

  return (
    <View style={styles.fill}>
      <Screen title="Apply Payment" subtitle="Input box number, tracking number or phone number to apply a payment.">
        <View>
          <View style={styles.formRow}>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.surface }]}
              mode="outlined"
              dense
              placeholder="Enter box number or tracking number"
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
            style={!isError && { color: theme.colors.primary, fontFamily: fontFamilies.medium }}
          >
            {result?.message}
          </HelperText>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text variant="titleMedium" accessibilityRole="header" style={styles.sectionTitle}>
              To Pay
            </Text>
            <View style={styles.total} accessibilityLiveRegion="polite">
              <Text variant="titleSmall" style={muted}>
                Total Payable:
              </Text>
              <Text variant="titleMedium" style={[styles.totalValue, { color: theme.colors.error }]}>
                {formatMoney(totalPayable)}
              </Text>
            </View>
          </View>
          {items.length > 0 && !isWide && (
            <Text variant="bodySmall" style={muted}>
              Swipe left on a row to delete it
            </Text>
          )}
          {onePackageOnly && (
            <Text variant="bodySmall" style={muted}>
              {selectedPaymentCount} payments selected: only one package can be added.
            </Text>
          )}
          <Panel>
            {items.length === 0 ? (
              <Text variant="bodyMedium" style={[styles.empty, muted]}>
                Nothing to pay.
              </Text>
            ) : (
              // Its own scroll area, so a long list scrolls inside the card instead of pushing the
              // Apply Payment button down. nestedScrollEnabled lets it scroll inside the page on Android.
              <ScrollView style={{ maxHeight: listMaxHeight }} nestedScrollEnabled>
                {items.map((item, i) => (
                  <View
                    key={item.id}
                    onLayout={(e) => {
                      const height = e.nativeEvent.layout.height;
                      setRowHeights((prev) => (prev[item.id] === height ? prev : { ...prev, [item.id]: height }));
                    }}
                  >
                    {i > 0 && <Divider />}
                    {isWide ? (
                      // Wide screens (usually a mouse): a Delete button on the row instead of swiping.
                      <View style={[styles.row, styles.rowWide]}>
                        <ToPayRowContent item={item} />
                        <IconButton
                          icon="trash-can-outline"
                          iconColor={theme.colors.error}
                          size={20}
                          style={styles.deleteButton}
                          accessibilityLabel={`Delete ${item.fullName}`}
                          onPress={() => remove(item)}
                        />
                      </View>
                    ) : (
                      <SwipeToDeleteRow onDelete={() => remove(item)} deleteLabel={`Delete ${item.fullName}`}>
                        <View style={styles.row}>
                          <ToPayRowContent item={item} />
                        </View>
                      </SwipeToDeleteRow>
                    )}
                  </View>
                ))}
              </ScrollView>
            )}
          </Panel>
        </View>

        <Button
          mode="contained"
          onPress={apply}
          loading={applying}
          disabled={items.length === 0 || applying}
          style={[styles.applyButton, items.length > 0 && { boxShadow: shadows.button }]}
          contentStyle={styles.applyButtonContent}
          labelStyle={styles.applyButtonLabel}
        >
          Apply Payment
        </Button>
      </Screen>

      <InfoDialog message={info} onDismiss={() => setInfo('')} />
      <InfoDialog message={errorPopup} onDismiss={() => setErrorPopup('')} tone="error" />
      <PackageConfirmDialog pkg={toConfirm[0] ?? null} onYes={confirmYes} onNo={confirmNo} />
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </View>
  );
}

/** Name with box/tracking number underneath, and the amount on the right. */
function ToPayRowContent({ item }: { item: ToPayItem }) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.rowText}>
        <Text variant="bodyLarge" numberOfLines={1} style={styles.name} accessibilityLabel={item.fullName}>
          {truncate(item.fullName, MAX_NAME_LENGTH)}
        </Text>
        <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
          {parcelNumberLabel(parcelNumberKind(item.number))}: {item.number}
        </Text>
      </View>
      <Text variant="bodyLarge" style={styles.amount}>
        {formatMoney(item.amount)}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { flex: 1 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { fontFamily: fontFamilies.semibold },
  total: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  totalValue: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 14 },
  rowWide: { paddingRight: 12 }, // The Delete button brings its own padding.
  deleteButton: { margin: 0 },
  rowText: { flex: 1, gap: 2 },
  name: { fontFamily: fontFamilies.medium },
  amount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', paddingVertical: 24 },
  applyButton: { borderRadius: 12, marginTop: 8 },
  applyButtonContent: { height: 52 },
  applyButtonLabel: { fontSize: 16 },
});
