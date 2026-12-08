import { Button, Dialog, Text } from 'react-native-paper';

import { AppDialog } from './AppDialog';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Icon on the confirm button. Default a check mark. */
  confirmIcon?: string;
  /** Icon on the cancel button. Default a close (✕) mark. */
  cancelIcon?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Tapping outside / the back button. Default: same as `onCancel`. */
  onDismiss?: () => void;
};

/**
 * Yes / No question. Use this instead of Alert.alert / window.confirm, which do nothing on web.
 * Shows above anything else on the screen, including other pop-ups.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Continue',
  cancelLabel = 'Cancel',
  confirmIcon = 'check',
  cancelIcon = 'close',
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
        <Button icon={cancelIcon} onPress={onCancel}>
          {cancelLabel}
        </Button>
        <Button mode="contained" icon={confirmIcon} onPress={onConfirm}>
          {confirmLabel}
        </Button>
      </Dialog.Actions>
    </AppDialog>
  );
}
