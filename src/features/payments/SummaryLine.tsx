import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { usePalette } from '@/theme';
import { formatMoney } from '@/utils/format';

/** "Label ........ ¥1,234" line of a summary card. Screen readers announce changes. */
export function SummaryLine({ label, amount, color }: { label: string; amount: number; color: string }) {
  const palette = usePalette();
  return (
    <View style={styles.line} accessibilityLiveRegion="polite">
      <Text variant="bodyLarge" style={{ color: palette.muted }}>
        {label}
      </Text>
      <Text variant="titleMedium" style={[styles.amount, { color }]}>
        {formatMoney(amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  amount: { fontVariant: ['tabular-nums'] },
});
