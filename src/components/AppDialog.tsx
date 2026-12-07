import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Dialog, Portal, useTheme } from 'react-native-paper';

import { radii } from '@/theme';

type Props = {
  visible: boolean;
  /** Tapping outside the dialog or the Android back button. */
  onDismiss: () => void;
  /** Widest the dialog gets on large screens. Default 480. */
  maxWidth?: number;
  /** Dialog.Title / Dialog.Content / Dialog.Actions (or custom rows). */
  children: ReactNode;
};

/**
 * Paper's Dialog with the app's look. Use it for every pop-up.
 *
 * Paper rounds dialog corners at 7× the theme's roundness (84px with ours), which turns dialogs
 * into pills; this uses the app's own (smaller) dialog corners and a plain surface background.
 */
export function AppDialog({ visible, onDismiss, maxWidth = 480, children }: Props) {
  const theme = useTheme();
  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={[styles.dialog, { maxWidth, backgroundColor: theme.colors.surface }]}
      >
        {children}
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { width: '90%', alignSelf: 'center', borderRadius: radii.lg },
});
