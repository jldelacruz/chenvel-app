import { Button, Dialog, Text } from 'react-native-paper';

import { AppDialog } from './AppDialog';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Tapping outside / the back button. Default: same as `onCancel`. */
  onDismiss?: () => void;
};

/**
 * Yes / No question. Use this instead of Alert.alert / window.confirm, which do nothing on web.
 * Shows above an open FormModal.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Continue',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  onDismiss = onCancel,
}: Props) {
  return (
    <AppDialog visible={visible} onDismiss={onDismiss}>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Content>
        <Text variant="bodyMedium">{message}</Text>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onCancel}>{cancelLabel}</Button>
        <Button mode="contained" onPress={onConfirm}>
          {confirmLabel}
        </Button>
      </Dialog.Actions>
    </AppDialog>
  );
}
