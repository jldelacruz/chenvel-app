import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { useAppDispatch } from '@/store';
import { clearSelectedPayments } from '@/store/paymentsSlice';
import { fontFamilies, usePalette } from '@/theme';

import { StatCard } from './HomeStats';

type MenuItem = { href: Href; label: string; caption: string; icon: string };

/** The app's pages, as cards on Home. Add a page here to give it a card. */
const menu: MenuItem[] = [
  { href: '/packages', label: 'Packages', caption: 'All packages status', icon: 'package-variant-closed' },
  { href: '/orders', label: 'Orders', caption: 'Empty box orders', icon: 'cart-outline' },
  { href: '/pickups', label: 'Pickups', caption: 'Packages for pickup', icon: 'truck-outline' },
  { href: '/payments', label: 'Payments', caption: 'List of payments', icon: 'credit-card-outline' },
  { href: '/payments/auto-apply', label: 'Auto Apply', caption: 'Pay a package to release', icon: 'cash-plus' },
];

/** Three to a row (the counts above have four: these cards have longer names). */
const COLUMNS = 3;
const GAP = 10;

/** "Menus" section at the bottom of Home: a card per page, like the count cards but without a number. */
export function HomeMenus() {
  const palette = usePalette();
  const dispatch = useAppDispatch();

  // Build the pages in the background, so opening one is instant.
  useEffect(() => {
    menu.forEach((item) => router.prefetch(item.href));
  }, []);

  const open = (href: Href) => {
    // Opened from Home, so not for a payment picked in the Payments table.
    dispatch(clearSelectedPayments());
    router.navigate(href); // navigate (not push) reuses the page the prefetch already built.
  };

  // Rows of COLUMNS cards; a short last row gets empty space so its cards keep the same width.
  const rows: MenuItem[][] = [];
  for (let i = 0; i < menu.length; i += COLUMNS) rows.push(menu.slice(i, i + COLUMNS));

  return (
    <View style={styles.section}>
      <Text variant="titleMedium" accessibilityRole="header" style={[styles.title, { color: palette.ink }]}>
        Menus
      </Text>
      <View style={styles.list}>
        {rows.map((row) => (
          <View key={row.map((item) => item.label).join('|')} style={styles.row}>
            {row.map((item) => (
              <View key={item.label} style={styles.cell}>
                <StatCard
                  label={item.label}
                  icon={item.icon}
                  accessibilityLabel={`${item.label}. ${item.caption}`}
                  onPress={() => open(item.href)}
                />
              </View>
            ))}
            {Array.from({ length: COLUMNS - row.length }, (_, i) => (
              <View key={`empty-${i}`} style={styles.cell} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 8 },
  title: { fontFamily: fontFamilies.semibold },
  list: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  // Equal columns: the card sits inside, so its padding can't make it wider than an empty cell.
  cell: { flex: 1 },
});
