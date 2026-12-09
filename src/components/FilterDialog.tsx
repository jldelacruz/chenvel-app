import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Dialog } from 'react-native-paper';

import { spacing } from '@/theme';

import { AppDialog } from './AppDialog';
import type { SelectOption } from './SelectField';

type Props = {
  visible: boolean;
  title: string;
  onDismiss: () => void;
  /** The filter form: its fields inside a FilterDialogBody. */
  children: ReactNode;
};

/**
 * Pop-up with a list's filters (opened by the filter button at the top right of the list).
 * The form inside is only mounted while open, so it starts from the current filter every time.
 */
export function FilterDialog({ visible, title, onDismiss, children }: Props) {
  return (
    <AppDialog visible={visible} onDismiss={onDismiss}>
      <Dialog.Title>{title}</Dialog.Title>
      {visible && children}
    </AppDialog>
  );
}

type BodyProps = {
  /** "Reset": clear every filter and show the whole list again. */
  onReset: () => void;
  onApply: () => void;
  onCancel: () => void;
  /** The fields, top to bottom. Put typed fields first, so the keyboard doesn't cover them. */
  children: ReactNode;
};

/** The scrolling fields of a FilterDialog, with Reset / Cancel / Apply underneath. */
export function FilterDialogBody({ onReset, onApply, onCancel, children }: BodyProps) {
  const { height } = useWindowDimensions();
  return (
    <>
      <Dialog.ScrollArea style={styles.area}>
        <ScrollView
          style={{ maxHeight: height * 0.55 }}
          contentContainerStyle={styles.fields}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </Dialog.ScrollArea>
      <Dialog.Actions>
        <Button icon="filter-remove-outline" onPress={onReset} style={styles.reset}>
          Reset
        </Button>
        <Button icon="close" onPress={onCancel}>
          Cancel
        </Button>
        <Button mode="contained" icon="check" onPress={onApply} style={styles.apply}>
          Apply
        </Button>
      </Dialog.Actions>
    </>
  );
}

/** Dropdown options starting with "All" (`all` is 0 or ''), which switches that filter off. */
export const withAll = <V extends string | number>(all: V, options: SelectOption<V>[]): SelectOption<V>[] => [
  { value: all, label: 'All' },
  ...options,
];

/** Dropdown options from plain texts (value = label). */
export const textOptions = (values: readonly string[]): SelectOption<string>[] =>
  values.map((v) => ({ value: v, label: v }));

const styles = StyleSheet.create({
  area: { paddingHorizontal: 0 },
  fields: { gap: spacing.field, paddingHorizontal: 24, paddingVertical: 16 },
  reset: { marginRight: 'auto' },
  apply: { minWidth: 88 },
});
