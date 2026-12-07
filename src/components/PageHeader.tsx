import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { usePalette } from '@/theme';

/** Bold page title (28) with a grey subtitle (15) underneath. */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const palette = usePalette();
  return (
    <View style={styles.container}>
      <Text variant="headlineMedium" accessibilityRole="header" style={{ color: palette.ink }}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyLarge" style={{ color: palette.muted }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
});
