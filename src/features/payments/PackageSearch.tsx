import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';

import { packagesFromResponse, unpaidPackages, type Package } from '@/api/packages';
import { PrimaryIconButton } from '@/components/PrimaryIconButton';
import { useFieldContentStyle } from '@/components/TextField';
import { PACKAGE_SEARCH } from '@/features/payments/toPay';
import { errorMessage, useLazySearchPackagesQuery } from '@/store/api';
import { fontFamilies, usePalette } from '@/theme';
import { MIN_PARCEL_NUMBER_LENGTH, parcelNumberKind, parcelNumberLabel } from '@/utils/parcelNumber';

/** Message under the field: an error, or which kind of number was entered. */
type Result = { type: 'error' | 'info'; message: string } | null;

export type PackageSearch = ReturnType<typeof usePackageSearch>;

/**
 * State and lookup for the "box, tracking or phone number" field of Apply Payment and Auto Apply.
 * `search()` works out what kind of number was typed and returns its unpaid packages (with how the
 * number is named in messages), or null after showing why nothing was found under the field.
 */
export function usePackageSearch() {
  const [number, setNumber] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [searchPackages, { isFetching: searching }] = useLazySearchPackagesQuery();
  const trimmed = number.trim();

  const search = async (): Promise<{ packages: Package[]; searched: string } | null> => {
    if (!trimmed) return null;
    if (trimmed.length < MIN_PARCEL_NUMBER_LENGTH) {
      setResult({ type: 'error', message: 'Invalid box number or tracking number' });
      return null;
    }
    const kind = parcelNumberKind(trimmed);
    setResult({ type: 'info', message: parcelNumberLabel(kind) });

    const { searchBy, what } = PACKAGE_SEARCH[kind];
    const searched = `${what} ${trimmed}`;
    try {
      const packages = packagesFromResponse(await searchPackages(unpaidPackages(searchBy, trimmed)).unwrap());
      if (packages.length === 0) {
        setResult({ type: 'error', message: `No unpaid packages for ${searched}` });
        return null;
      }
      return { packages, searched };
    } catch (error) {
      setResult({ type: 'error', message: errorMessage(error) });
      return null;
    }
  };

  const onChangeText = (text: string) => {
    setNumber(text);
    if (result) setResult(null); // The message describes the old text; hide it while typing.
  };

  /** Empties the field and its message (after a package was added or applied). */
  const clear = () => {
    setNumber('');
    setResult(null);
  };

  return { number, trimmed, result, searching, search, onChangeText, clear };
}

type FieldProps = {
  search: PackageSearch;
  onSubmit: () => void;
  /** The button's icon and accessible name. Default: + / "Add" (Apply Payment). */
  buttonIcon?: string;
  buttonLabel?: string;
};

/** The number field with its button (+ by default) and the message under it. */
export function PackageSearchField({ search, onSubmit, buttonIcon = 'plus', buttonLabel = 'Add' }: FieldProps) {
  const fieldContent = useFieldContentStyle(); // Input text: 15px, smaller on narrow phones.
  const palette = usePalette();
  const isError = search.result?.type === 'error';

  return (
    <View>
      <View style={styles.formRow}>
        <TextInput
          style={[styles.input, { backgroundColor: palette.surface }]}
          contentStyle={fieldContent}
          mode="outlined"
          outlineColor={palette.border}
          label="Box, tracking or phone number *"
          left={<TextInput.Icon icon="package-variant-closed" color={palette.muted} size={20} />}
          value={search.number}
          onChangeText={search.onChangeText}
          onSubmitEditing={onSubmit}
          returnKeyType="done"
          autoCapitalize="characters"
          autoCorrect={false}
          error={isError}
        />
        <PrimaryIconButton
          icon={buttonIcon}
          accessibilityLabel={buttonLabel}
          disabled={!search.trimmed}
          loading={search.searching}
          onPress={onSubmit}
        />
      </View>
      <HelperText
        type={isError ? 'error' : 'info'}
        visible={!!search.result}
        style={!isError && { color: palette.primary, fontFamily: fontFamilies.medium }}
      >
        {search.result?.message}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  formRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  input: { flex: 1 },
});
