import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { fontFamilies } from '@/theme';
import { formatMoney } from '@/utils/format';

type Props = {
  /** e.g. "Total Payable" (a colon is added). */
  label: string;
  amount: number;
  /** Size of the label text; the amount is always titleMedium. Default titleMedium. */
  labelVariant?: 'titleSmall' | 'titleMedium';
  style?: StyleProp<ViewStyle>;
};

/** "Label: ¥1,234" with the amount in bold red. Screen readers announce changes. */
export function TotalAmount({ label, amount, labelVariant = 'titleMedium', style }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.row, style]} accessibilityLiveRegion="polite">
      <Text variant={labelVariant} style={{ color: theme.colors.onSurfaceVariant }}>
        {label}:
      </Text>
      <Text variant="titleMedium" style={[styles.amount, { color: theme.colors.error }]}>
        {formatMoney(amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  amount: { fontFamily: fontFamilies.semibold, fontVariant: ['tabular-nums'] },
});
