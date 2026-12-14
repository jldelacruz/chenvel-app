import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Drawer } from 'react-native-drawer-layout';
import { Icon, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDisplayName } from '@/hooks/useDisplayName';
import { useAppDispatch } from '@/store';
import { logout } from '@/store/authSlice';
import { clearSelectedPayments } from '@/store/paymentsSlice';
import { fontFamilies, radii, usePalette } from '@/theme';

import { LogoTile } from './LogoTile';

type MenuItem = { href: Href; path: string; label: string; caption: string; icon: string };

/** The app's pages, listed in the drawer. Add a page here to give it a menu entry. */
const menu: MenuItem[] = [
  { href: '/', path: '/', label: 'Home', caption: 'Overview', icon: 'home-outline' },
  { href: '/packages', path: '/packages', label: 'Packages', caption: 'All packages status', icon: 'package-variant-closed' },
  { href: '/orders', path: '/orders', label: 'Orders', caption: 'Empty box orders', icon: 'cart-outline' },
  { href: '/pickups', path: '/pickups', label: 'Pickups', caption: 'Packages for pickup', icon: 'truck-outline' },
  { href: '/payments', path: '/payments', label: 'Payments', caption: 'List of payments', icon: 'credit-card-outline' },
  {
    href: '/payments/auto-apply',
    path: '/payments/auto-apply',
    label: 'Auto Apply',
    caption: 'Pay a package to release',
    icon: 'cash-plus',
  },
];

const DrawerContext = createContext<{ open: () => void } | null>(null);

/** Opens the app drawer (from the menu button in Screen's header). */
export function useAppDrawer() {
  const context = useContext(DrawerContext);
  if (!context) throw new Error('useAppDrawer must be used inside AppDrawer');
  return context;
}

/**
 * Side drawer with the app's pages, Settings and Log out, around the signed-in pages. Opened with
 * the menu button on Home (or by swiping in from the left edge there).
 */
export function AppDrawer({ children }: { children: ReactNode }) {
  const palette = usePalette();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const context = useMemo(() => ({ open: () => setOpen(true) }), []);

  // Build the pages in the background, so opening one from the drawer is instant.
  useEffect(() => {
    menu.forEach((item) => router.prefetch(item.href));
  }, []);

  return (
    <DrawerContext.Provider value={context}>
      <Drawer
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        drawerType="front"
        // Swipe only on Home: on other pages the left edge swipe is the phone's "go back".
        swipeEnabled={pathname === '/'}
        drawerStyle={[styles.drawer, { backgroundColor: palette.surface }]}
        overlayStyle={styles.overlay}
        overlayAccessibilityLabel="Close menu"
        renderDrawerContent={() => <DrawerContent pathname={pathname} close={() => setOpen(false)} />}
      >
        {children}
      </Drawer>
    </DrawerContext.Provider>
  );
}

function DrawerContent({ pathname, close }: { pathname: string; close: () => void }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const displayName = useDisplayName();

  const go = (href: Href, path: string) => {
    close();
    // Opened from the menu, so not for a payment picked in the Payments table.
    dispatch(clearSelectedPayments());
    if (pathname === path) return;
    if (path === '/') router.dismissTo('/');
    else router.navigate(href); // navigate (not push) reuses the page the prefetch already built.
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: 20 + insets.top, paddingBottom: 16 + insets.bottom }]}
    >
      <View style={styles.brand}>
        <LogoTile size={44} />
        <View style={styles.brandText}>
          <Text variant="titleLarge" style={[styles.brandName, { color: palette.ink }]}>
            Portal
          </Text>
          {displayName ? (
            <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.muted }}>
              {displayName}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: palette.border }]} />

      <View style={styles.items}>
        {menu.map((item) => (
          <DrawerItem
            key={item.label}
            icon={item.icon}
            label={item.label}
            caption={item.caption}
            active={pathname === item.path}
            onPress={() => go(item.href, item.path)}
          />
        ))}
      </View>

      <View style={styles.spacer} />
      <View style={[styles.divider, { backgroundColor: palette.border }]} />

      <View style={styles.items}>
        <DrawerItem
          icon="cog-outline"
          label="Settings"
          active={pathname === '/settings'}
          onPress={() => go('/settings', '/settings')}
        />
        {/* Signing out switches back to the login screen automatically (see src/app/_layout.tsx). */}
        <DrawerItem
          icon="logout"
          label="Log out"
          danger
          onPress={() => {
            close();
            dispatch(logout());
          }}
        />
      </View>
    </ScrollView>
  );
}

type ItemProps = {
  icon: string;
  label: string;
  caption?: string;
  active?: boolean;
  danger?: boolean;
  onPress: () => void;
};

/** One drawer row: icon tile, label and grey caption; the current page is highlighted. */
function DrawerItem({ icon, label, caption, active = false, danger = false, onPress }: ItemProps) {
  const palette = usePalette();
  const color = danger ? palette.error : active ? palette.primary : palette.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      android_ripple={{ color: palette.ripple }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.item,
        (active || pressed || hovered) && { backgroundColor: palette.tint },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: active ? palette.surface : palette.tint }]}>
        <Icon source={icon} size={20} color={danger ? palette.error : palette.primary} />
      </View>
      <View style={styles.itemText}>
        <Text variant="titleSmall" numberOfLines={1} style={{ color }}>
          {label}
        </Text>
        {caption ? (
          <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.muted }}>
            {caption}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawer: { width: 300 },
  overlay: { backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  content: { flexGrow: 1, paddingHorizontal: 12, gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8 },
  brandText: { flex: 1 },
  brandName: { fontFamily: fontFamilies.semibold },
  divider: { height: 1, marginHorizontal: 8 },
  items: { gap: 4 },
  spacer: { flexGrow: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: radii.md },
  tile: { width: 38, height: 38, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1 },
});
