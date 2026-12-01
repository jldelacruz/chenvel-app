import { StyleSheet } from 'react-native';
import { Button, Dialog, Icon, Text, useTheme } from 'react-native-paper';

import { AppDialog } from './AppDialog';

type Props = {
  /** The message to show; the dialog is hidden while this is empty. */
  message: string;
  onDismiss: () => void;
  /** 'error': red alert icon instead of the blue info icon. */
  tone?: 'info' | 'error';
};

/** Small pop-up with an info (or error) icon, a message and an "Ok" button. */
export function InfoDialog({ message, onDismiss, tone = 'info' }: Props) {
  const theme = useTheme();
  const isError = tone === 'error';
  return (
    <AppDialog visible={!!message} onDismiss={onDismiss} maxWidth={420}>
      <Dialog.Content style={styles.content}>
        <Icon
          source={isError ? 'alert-circle-outline' : 'information-outline'}
          size={26}
          color={isError ? theme.colors.error : theme.colors.primary}
        />
        <Text variant="bodyLarge" style={styles.message} accessibilityRole="alert">
          {message}
        </Text>
      </Dialog.Content>
      <Dialog.Actions>
        <Button mode="contained" onPress={onDismiss} style={styles.button}>
          Ok
        </Button>
      </Dialog.Actions>
    </AppDialog>
  );
}

const styles = StyleSheet.create({
  content: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  message: { flex: 1, paddingTop: 2 },
  button: { minWidth: 88 },
});
