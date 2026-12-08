import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/Screen';
import { SwitchField } from '@/components/SwitchField';
import { usePalette } from '@/theme';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export default function SettingsScreen() {
  const palette = usePalette();
  const { isDark, setDark } = useThemeMode();

  return (
    <Screen icon="cog-outline" title="Settings" subtitle="Manage your preferences.">
      <Text variant="labelLarge" style={[styles.section, { color: palette.muted }]}>
        Appearance
      </Text>
      <SwitchField label="Dark mode" icon="theme-light-dark" value={isDark} onChange={setDark} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: -6 },
});
