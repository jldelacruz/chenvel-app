import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, HelperText, Text, TextInput } from 'react-native-paper';

import { formatMoney } from '@/utils/format';

import { AppDialog } from './AppDialog';

type Props = {
  visible: boolean;
  title: string;
  /** Optional line(s) under the title, e.g. which payment the amount comes from. */
  message?: string;
  /** Smallest amount accepted (inclusive). Default: anything above 0. */
  min?: number;
  /** Largest amount accepted (inclusive). */
  max: number;
  confirmLabel?: string;
  onConfirm: (amount: number) => void;
  onCancel: () => void;
};

/** Pop-up asking for an amount of money (more than 0, between `min` and `max`). */
export function AmountDialog({ visible, title, message, ...form }: Props) {
  return (
    <AppDialog visible={visible} onDismiss={form.onCancel} maxWidth={420}>
      <Dialog.Title>{title}</Dialog.Title>
      {!!message && (
        <Dialog.Content>
          <Text variant="bodyMedium">{message}</Text>
        </Dialog.Content>
      )}
      {/* Only mounted while open, so the input starts empty every time. */}
      {visible && <AmountForm {...form} />}
    </AppDialog>
  );
}

function AmountForm({ min, max, confirmLabel = 'Apply', onConfirm, onCancel }: Omit<Props, 'visible' | 'title' | 'message'>) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const confirm = () => {
    const amount = Number(text.replace(/[,¥\s]/g, ''));
    if (!text.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (min != null && amount < min) {
      setError(`Enter at least ${formatMoney(min)}.`);
      return;
    }
    if (amount > max) {
      setError(`Enter at most ${formatMoney(max)}.`);
      return;
    }
    onConfirm(amount);
  };

  return (
    <>
      <Dialog.Content>
        <TextInput
          mode="outlined"
          label="Amount"
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (error) setError('');
          }}
          onSubmitEditing={confirm}
          keyboardType="decimal-pad"
          left={<TextInput.Affix text="¥" />}
          error={!!error}
          autoFocus
        />
        <HelperText type={error ? 'error' : 'info'} visible>
          {error || (min != null ? `${formatMoney(min)} to ${formatMoney(max)}` : `Up to ${formatMoney(max)}`)}
        </HelperText>
      </Dialog.Content>
      <Dialog.Actions>
        <Button icon="close" onPress={onCancel}>
          Cancel
        </Button>
        <Button mode="contained" icon="check" onPress={confirm} style={styles.button}>
          {confirmLabel}
        </Button>
      </Dialog.Actions>
    </>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 88 },
});
