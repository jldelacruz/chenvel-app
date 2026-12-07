import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { usePalette } from '@/theme';

/** A 40px icon in the border colour above one centred grey sentence. */
export function EmptyState({ icon = 'inbox-outline', message }: { icon?: string; message: string }) {
  const palette = usePalette();
  return (
    <View style={styles.container}>
      <Icon source={icon} size={40} color={palette.border} />
      <Text variant="bodyMedium" style={[styles.text, { color: palette.muted }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 24 },
  text: { textAlign: 'center' },
});
