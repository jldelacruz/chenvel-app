import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';

import { fontFamilies, usePalette } from '@/theme';

type Props = Omit<ComponentProps<typeof TextInput>, 'error' | 'mode'> & {
  /** Error text under the field; also outlines the field in red. */
  error?: string | false | null;
  /** Small grey icon at the start of the field, e.g. "account-outline". */
  icon?: string;
};

/**
 * Outlined text field: white, 14px corners, floating label and an optional icon. The outline turns
 * blue while typing and red on error, with the message underneath. End required labels with " *"
 * and optional ones with " (optional)".
 */
export function TextField({ error, icon, style, multiline, ...props }: Props) {
  const palette = usePalette();
  return (
    <View>
      <TextInput
        mode="outlined"
        error={!!error}
        multiline={multiline}
        outlineColor={palette.border}
        placeholderTextColor={palette.placeholder}
        left={icon ? <TextInput.Icon icon={icon} color={palette.muted} size={20} /> : undefined}
        style={[{ backgroundColor: palette.surface }, multiline && styles.multiline, style]}
        contentStyle={styles.content}
        {...props}
      />
      {!!error && (
        <HelperText type="error" visible style={styles.error}>
          {error}
        </HelperText>
      )}
    </View>
  );
}

/** Shared look for Paper TextInputs that can't use TextField (e.g. with their own buttons). */
export const fieldStyles = StyleSheet.create({
  content: { fontFamily: fontFamilies.medium, fontSize: 15 },
});

const styles = StyleSheet.create({
  content: fieldStyles.content,
  multiline: { minHeight: 96 },
  error: { paddingHorizontal: 4 },
});
