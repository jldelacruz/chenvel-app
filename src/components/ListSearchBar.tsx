import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text, TextInput } from 'react-native-paper';

import type { MultiSearch } from '@/hooks/useMultiSearch';
import { usePalette } from '@/theme';

import { PrimaryIconButton } from './PrimaryIconButton';
import { useFieldContentStyle } from './TextField';

type Props = {
  search: MultiSearch;
  /** Field label, e.g. "Search orders". */
  label: string;
  /** Hint inside the field, e.g. "Name, phone, postal or order code". */
  placeholder: string;
  /** How an option is shown on its chip (e.g. 'Phone' -> 'Client Phone'). */
  optionLabel: (searchBy: string) => string;
  /** A search was submitted or cleared, or another option picked: the list goes to page 1. */
  onChange: () => void;
  /** Shown after the search button, e.g. the list's filter button. */
  trailing?: ReactNode;
};

/**
 * Search field with a search button (same look as Payments), and under it, while searching, a
 * "Search in:" chip per option the text was tried with and its count; tap one to show it.
 */
export function ListSearchBar({ search, label, placeholder, optionLabel, onChange, trailing }: Props) {
  const fieldContent = useFieldContentStyle(); // Input text: 15px, smaller on narrow phones.
  const palette = usePalette();
  const submit = () => {
    search.submit();
    onChange();
  };

  return (
    <>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { backgroundColor: palette.surface }]}
          contentStyle={fieldContent}
          mode="outlined"
          outlineColor={palette.border}
          label={label}
          placeholder={placeholder}
          value={search.text}
          onChangeText={search.setText}
          onSubmitEditing={submit}
          returnKeyType="search"
          autoCapitalize="characters"
          autoCorrect={false}
          left={<TextInput.Icon icon="magnify" color={palette.muted} size={20} />}
          right={
            search.text ? (
              <TextInput.Icon
                icon="close"
                color={palette.muted}
                accessibilityLabel="Clear search"
                onPress={() => {
                  search.clear();
                  onChange();
                }}
              />
            ) : undefined
          }
        />
        <PrimaryIconButton icon="magnify" accessibilityLabel="Search" onPress={submit} />
        {trailing}
      </View>

      {search.options.length > 0 && (
        <View style={styles.chips}>
          <Text variant="bodySmall" style={{ color: palette.muted }}>
            Search in:
          </Text>
          {search.options.map((option) => {
            const selected = search.active === option.searchBy;
            return (
              <Chip
                key={option.searchBy}
                compact
                mode={selected ? 'flat' : 'outlined'}
                selected={selected}
                showSelectedCheck={false}
                onPress={() => {
                  search.pick(option.searchBy);
                  onChange();
                }}
                accessibilityLabel={`${optionLabel(option.searchBy)}, ${option.total ?? 'loading'} found`}
              >
                {optionLabel(option.searchBy)} ({option.total ?? '…'})
              </Chip>
            );
          })}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  input: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
