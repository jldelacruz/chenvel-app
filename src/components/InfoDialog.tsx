import { StyleSheet } from 'react-native';
import { Button, Dialog, Icon, Portal, Text, useTheme } from 'react-native-paper';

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
  return (
    <Portal>
      <Dialog
        visible={!!message}
        onDismiss={onDismiss}
        style={[styles.dialog, { backgroundColor: theme.colors.surface }]}
      >
        <Dialog.Content style={styles.content}>
          <Icon
            source={tone === 'error' ? 'alert-circle-outline' : 'information-outline'}
            size={26}
            color={tone === 'error' ? theme.colors.error : theme.colors.primary}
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
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  // Same shape as the package confirmation pop-up (Paper's default corners are pill-like here).
  dialog: { maxWidth: 420, width: '90%', alignSelf: 'center', borderRadius: 16 },
  content: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  message: { flex: 1, paddingTop: 2 },
  button: { minWidth: 88 },
});
