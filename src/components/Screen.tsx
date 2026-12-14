import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Icon } from 'react-native-paper';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_MAX_WIDTH, radii, spacing, usePalette } from '@/theme';

import { useAppDrawer } from './AppDrawer';
import { PageHeader } from './PageHeader';

// Phones already fade between pages (see src/app/(app)/_layout.tsx); web has no page animation,
// so fade the page in there instead of letting it appear abruptly.
const webFadeIn = Platform.OS === 'web' ? FadeIn.duration(200) : undefined;

/** Widest a `wide` page (tables) gets. */
const WIDE_MAX_WIDTH = 1040;

/** Side padding of every page. */
export function useScreenPadding() {
  return spacing.screen;
}

type Props = {
  /** Page title; leave out for a page without one. */
  title?: string;
  subtitle?: string;
  /** Icon in a light blue tile before the title (MaterialCommunityIcons name). */
  icon?: string;
  /** Back button above the title. Default on; Home turns it off. */
  back?: boolean;
  /** Menu button (opens the app drawer) where the back button would be. Home uses it. */
  menu?: boolean;
  /** Content up to 1040 wide instead of 480 (pages with tables). */
  wide?: boolean;
  /**
   * Use the whole window width, with no side padding (e.g. for wide tables). The title keeps its
   * padding; give other content that needs it `paddingHorizontal: useScreenPadding()`.
   */
  fullWidth?: boolean;
  /** Shown at the top right, level with the back button (e.g. the account menu on Home). */
  headerRight?: ReactNode;
  /** Shown at the right end of the title's row (e.g. a small dropdown). */
  titleRight?: ReactNode;
  /** Pinned to the bottom in a white bar, e.g. the page's main button. */
  footer?: ReactNode;
  /** Pull down to reload (phones). Use with usePullToRefresh. */
  onRefresh?: () => void;
  /** Shows the pull-to-refresh spinner. */
  refreshing?: boolean;
  children?: ReactNode;
};

/**
 * Standard page: back button, bold title and grey subtitle, then scrolling content, with an
 * optional footer pinned to the bottom. The keyboard never covers the focused field or the footer.
 */
export function Screen({
  title,
  subtitle,
  icon,
  back = true,
  menu = false,
  wide = false,
  fullWidth = false,
  headerRight,
  titleRight,
  footer,
  onRefresh,
  refreshing = false,
  children,
}: Props) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const padding = spacing.screen;
  const maxWidth = wide ? WIDE_MAX_WIDTH : CONTENT_MAX_WIDTH;
  const column = { width: '100%', maxWidth, alignSelf: 'center' } as const;

  return (
    // No top bar: pages start right under the status bar, so the top safe-area inset is added here.
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <Animated.ScrollView
        style={styles.fill}
        entering={webFadeIn}
        contentContainerStyle={[
          styles.content,
          fullWidth ? { paddingVertical: padding } : [column, { padding }],
          { paddingTop: padding + insets.top },
          // With no footer, keep the last item clear of the home indicator.
          !footer && { paddingBottom: padding + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.primary} // iOS spinner
              colors={[palette.primary]} // Android spinner
              progressBackgroundColor={palette.surface}
              progressViewOffset={insets.top} // Android: below the status bar.
            />
          ) : undefined
        }
      >
        {(back || menu || title || headerRight) && (
          <View style={[styles.header, fullWidth && { paddingHorizontal: padding }]}>
            {(back || menu || headerRight) && (
              <View style={styles.topRow}>
                {menu ? <MenuButton /> : back ? <BackButton /> : <View />}
                {headerRight}
              </View>
            )}
            {title ? <PageHeader title={title} subtitle={subtitle} icon={icon} titleRight={titleRight} /> : null}
          </View>
        )}
        {children}
      </Animated.ScrollView>

      {footer ? (
        <View
          style={[
            styles.footer,
            { backgroundColor: palette.surface, borderTopColor: palette.border, paddingBottom: 16 + insets.bottom },
          ]}
        >
          <View style={[column, { paddingHorizontal: padding }]}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** White rounded square with a menu icon; opens the app drawer. */
function MenuButton() {
  const drawer = useAppDrawer();
  return <HeaderButton icon="menu" label="Open menu" onPress={drawer.open} />;
}

/** White rounded square with a back arrow. */
function BackButton() {
  // Opening a page directly (e.g. a web link) leaves nothing to go back to, so fall back to Home.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <HeaderButton icon="arrow-left" label="Back" onPress={goBack} />;
}

/** White rounded square icon button at the top left of a page. */
function HeaderButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      android_ripple={{ color: palette.ripple, borderless: false }}
      style={({ pressed }) => [
        styles.back,
        { backgroundColor: pressed ? palette.tint : palette.surface, borderColor: palette.border },
      ]}
    >
      <Icon source={icon} size={22} color={palette.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: spacing.field },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { gap: 20, marginBottom: spacing.afterSubtitle - spacing.field },
  back: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  footer: { borderTopWidth: 1, paddingTop: 16 },
});
