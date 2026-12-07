import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Snackbar, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadRememberedUserName } from '@/auth/sessionStorage';
import { BlockButton } from '@/components/BlockButton';
import { LogoTile } from '@/components/LogoTile';
import { TextField } from '@/components/TextField';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearLoginError, login } from '@/store/authSlice';
import { CONTENT_MAX_WIDTH, fontFamilies, radii, spacing, usePalette } from '@/theme';

export default function LoginScreen() {
  const palette = usePalette();
  const dispatch = useAppDispatch();
  const loading = useAppSelector((state) => state.auth.status === 'loading');
  const loginError = useAppSelector((state) => state.auth.error);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState(''); // Short message for links that have no page yet.

  const usernameMissing = submitted && !username.trim();
  const passwordMissing = submitted && !password;

  // "Remember me" from last time: fill in the username and keep the box ticked.
  useEffect(() => {
    loadRememberedUserName().then((saved) => {
      if (!saved) return;
      setUsername((current) => current || saved);
      setRemember(true);
    });
  }, []);

  const logIn = () => {
    setSubmitted(true);
    if (loading || !username.trim() || !password) return;
    // A successful login switches the app to the signed-in pages automatically (see src/app/_layout.tsx).
    dispatch(login({ userName: username.trim(), password, remember }));
  };

  // The server's error is about what was typed before; hide it once either box changes.
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (loginError) dispatch(clearLoginError());
  };

  const muted = { color: palette.muted };
  const link = { color: palette.primary, fontFamily: fontFamilies.semibold };

  return (
    // Vertical gradient: tint at the top, through the page background, to white.
    <LinearGradient colors={[palette.tint, palette.background, palette.surface]} style={styles.page}>
      {/* Two large, very faint circles peeking in from opposite corners. */}
      <View pointerEvents="none" style={[styles.circle, styles.circleTop, { backgroundColor: palette.primaryLight }]} />
      <View pointerEvents="none" style={[styles.circle, styles.circleBottom, { backgroundColor: palette.primaryLight }]} />

      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View style={styles.content}>
              <View style={styles.heading}>
                <LogoTile size={76} />
                <Text variant="displaySmall" accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
                  Welcome back
                </Text>
                <Text variant="bodyLarge" style={[styles.centerText, muted]}>
                  Sign in to your Portal account to continue.
                </Text>
              </View>

              <TextField
                label="Username *"
                icon="account-outline"
                value={username}
                onChangeText={edit(setUsername)}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                returnKeyType="go"
                onSubmitEditing={logIn}
                error={usernameMissing && 'Please enter your username.'}
                accessibilityLabel="Username"
              />

              <TextField
                label="Password *"
                icon="lock-outline"
                value={password}
                onChangeText={edit(setPassword)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={logIn}
                error={passwordMissing && 'Please enter your password.'}
                accessibilityLabel="Password"
                right={
                  <TextInput.Icon
                    icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    color={palette.muted}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((s) => !s)}
                  />
                }
              />

              <View style={styles.optionsRow}>
                {/* One pressable for box + label (a Paper Checkbox here would put a button inside a button on web). */}
                <Pressable
                  onPress={() => setRemember((r) => !r)}
                  role="checkbox"
                  aria-checked={remember}
                  aria-label="Remember me"
                  hitSlop={8}
                  style={styles.remember}
                >
                  <Icon
                    source={remember ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={22}
                    color={remember ? palette.primary : palette.placeholder}
                  />
                  <Text variant="bodyMedium" style={{ color: palette.ink, fontFamily: fontFamilies.medium }}>
                    Remember me
                  </Text>
                </Pressable>
                <Text
                  variant="bodyMedium"
                  style={link}
                  accessibilityRole="link"
                  onPress={() => setNotice('Password reset isn’t set up yet.')}
                >
                  Forgot password?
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

              <BlockButton onPress={logIn} loading={loading} icon="arrow-right" style={styles.button}>
                Login
              </BlockButton>

              <View style={styles.signupRow}>
                <Text variant="bodyMedium" style={muted}>
                  Don’t have an account?
                </Text>
                <Text
                  variant="bodyMedium"
                  style={link}
                  accessibilityRole="link"
                  onPress={() => setNotice('Sign up isn’t set up yet.')}
                >
                  Sign up
                </Text>
              </View>

              <Text variant="bodySmall" style={[styles.centerText, muted]}>
                By creating or logging into an account you are agreeing with our{' '}
                <Text variant="bodySmall" style={[styles.termsStrong, { color: palette.ink }]}>
                  Terms and Conditions
                </Text>{' '}
                and{' '}
                <Text variant="bodySmall" style={[styles.termsStrong, { color: palette.ink }]}>
                  Privacy Policy
                </Text>
                .
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2500}>
        {notice}
      </Snackbar>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, overflow: 'hidden' }, // The circles must not make the page scroll sideways.
  // flexGrow + center keeps the content in the middle of the screen, and still scrolls if the
  // keyboard or a small screen leaves too little room.
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.screen },
  content: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, gap: spacing.field },
  heading: { alignItems: 'center', gap: 8, marginBottom: 18 },
  title: { textAlign: 'center', marginTop: 16 },
  centerText: { textAlign: 'center' },
  optionsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.sm, borderWidth: 1, padding: 12 },
  errorText: { flex: 1 },
  button: { marginTop: 10 },
  signupRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  termsStrong: { fontFamily: fontFamilies.semibold },
  circle: { position: 'absolute', width: 340, height: 340, borderRadius: 170, opacity: 0.08 },
  circleTop: { top: -140, right: -120 },
  circleBottom: { bottom: -150, left: -130 },
});
