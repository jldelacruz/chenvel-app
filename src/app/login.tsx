import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlockButton } from '@/components/BlockButton';
import { LogoTile } from '@/components/LogoTile';
import { useAppDispatch, useAppSelector } from '@/store';
import { login } from '@/store/authSlice';
import { CONTENT_MAX_WIDTH, radii, shadows, spacing, usePalette } from '@/theme';

// There is no form: the button signs in with this fixed test account.
const TEST_ACCOUNT = { userName: 'Kenshin.Hako', password: '#1Passw0rd150655' };

export default function LoginScreen() {
  const palette = usePalette();
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.auth.status === 'loading');
  const loginError = useAppSelector((state) => state.auth.error);

  const logIn = () => {
    if (loading) return;
    // A successful login switches the app to the signed-in pages automatically (see src/app/_layout.tsx).
    dispatch(login({ ...TEST_ACCOUNT, remember: false }));
  };

  return (
    // Vertical gradient: tint at the top, through the page background, to white.
    <LinearGradient colors={[palette.tint, palette.background, palette.surface]} style={styles.page}>
      <SafeAreaView style={styles.fill}>
        <ScrollView contentContainerStyle={styles.center}>
          <View style={styles.content}>
            <View style={styles.heading}>
              <View style={styles.logo}>
                <LogoTile size={86} icon="hand-wave-outline" />
              </View>
              <Text variant="displaySmall" accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
                Welcome
              </Text>
              <Text variant="bodyLarge" style={[styles.subtitle, { color: palette.muted }]}>
                Sign in with your Facebook account to continue. It only takes a moment.
              </Text>
            </View>

            {loginError && (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[styles.errorBox, { borderColor: palette.error }]}
              >
                <Icon source="alert-circle-outline" size={20} color={palette.error} />
                <Text variant="bodyMedium" style={[styles.errorText, { color: palette.error }]}>
                  {loginError}
                </Text>
              </View>
            )}

            <BlockButton onPress={logIn} loading={loading} icon="facebook" iconPosition="left">
              Login with facebook
            </BlockButton>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1 },
  // flexGrow + center keeps the content in the middle of the screen, and still scrolls on a small screen.
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.screen },
  content: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, gap: spacing.field },
  heading: { alignItems: 'center', gap: 8, marginBottom: 24 },
  // Same soft blue glow as the button, under the logo tile.
  logo: { borderRadius: 28, boxShadow: shadows.button }, // 28 = the 86px tile's own corner radius.
  title: { textAlign: 'center', marginTop: 20 },
  subtitle: { textAlign: 'center', maxWidth: 340 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.sm, borderWidth: 1, padding: 12 },
  errorText: { flex: 1 },
});
