import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Avatar, Icon, Menu, Text, useTheme } from 'react-native-paper';

import { useCompactLayout } from '@/hooks/useCompactLayout';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useAppDispatch } from '@/store';
import { logout } from '@/store/authSlice';
import { fontFamilies, radii, shadows, useFontScale } from '@/theme';

/**
 * Signed-in user's agent name and icon in the top bar; pressing either opens a dropdown with
 * Settings and Log out.
 *
 * The Menu is only created while open: on web, Paper's Menu otherwise moves focus to its button
 * on first render (same workaround as RowsPerPagePicker).
 */
export function UserMenu() {
  const theme = useTheme();
  const fontScale = useFontScale();
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const displayName = useDisplayName();
  // Phones and portrait windows: only the icon in the top bar; the name moves to the top of the
  // dropdown instead.
  const narrow = useCompactLayout();
  const initials = initialsOf(displayName);

  const anchor = (
    <Pressable
      onPress={() => setOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={displayName ? `Account menu, signed in as ${displayName}` : 'Account menu'}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.anchor,
        (pressed || hovered) && { backgroundColor: theme.colors.surfaceVariant },
      ]}
    >
      {displayName && !narrow ? (
        <Text
          variant="labelLarge"
          numberOfLines={1}
          style={[styles.name, { maxWidth: 240, color: theme.colors.onSurface }]}
        >
          {displayName}
        </Text>
      ) : null}
      {initials ? (
        <Avatar.Text
          size={34}
          label={initials}
          color={theme.colors.onSecondaryContainer}
          style={{ backgroundColor: theme.colors.secondaryContainer }}
          labelStyle={[styles.initials, { fontSize: 13 * fontScale }]}
        />
      ) : (
        <Icon source="account-circle-outline" size={30} color={theme.colors.onSurfaceVariant} />
      )}
      {!narrow && <Icon source="chevron-down" size={18} color={theme.colors.onSurfaceVariant} />}
    </Pressable>
  );
  if (!open) return anchor;

  return (
    <Menu
      visible
      onDismiss={close}
      anchor={anchor}
      anchorPosition="bottom"
      contentStyle={[styles.menu, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
    >
      {narrow && displayName ? (
        <Menu.Item title={displayName} leadingIcon="account-outline" disabled titleStyle={styles.name} />
      ) : null}
      <Menu.Item
        title="Settings"
        leadingIcon="cog-outline"
        onPress={() => {
          close();
          router.push('/settings');
        }}
      />
      {/* Signing out switches back to the login screen automatically (see src/app/_layout.tsx). */}
      <Menu.Item
        title="Log out"
        leadingIcon="logout"
        onPress={() => {
          close();
          dispatch(logout());
        }}
      />
    </Menu>
  );
}

const styles = StyleSheet.create({
  anchor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingLeft: 8,
    paddingRight: 8,
    marginRight: -8, // Cancels the padding, so the avatar lines up with the page edge.
    borderRadius: 999,
  },
  name: { fontFamily: fontFamilies.semibold },
  initials: { fontFamily: fontFamilies.semibold, letterSpacing: 0.3 }, // 13, times the font scale.
  menu: { borderRadius: radii.md, borderWidth: 1, boxShadow: shadows.dropdown },
});

/** Up to two initials from a name, e.g. "Juan Dela Cruz" -> "JC", "admin" -> "A". */
function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toUpperCase();
}
