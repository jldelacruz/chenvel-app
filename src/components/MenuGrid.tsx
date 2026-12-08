import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppDispatch } from '@/store';
import { clearSelectedPayments } from '@/store/paymentsSlice';
import { spacing } from '@/theme';

import { MenuCard } from './MenuCard';

type MenuItem = {
  href: Href;
  label: string;
  caption: string; // Short description under the label.
  icon: string;
};

/** The app's pages, shown as cards on the Home screen. Add a page here to give it a card. */
const menu: MenuItem[] = [
  { href: '/payments', label: 'Payments', caption: 'List of payments', icon: 'credit-card-outline' },
  { href: '/payments/auto-apply', label: 'Auto Apply', caption: 'Pay a package to release', icon: 'cash-plus' },
  { href: '/pickups', label: 'Pickups', caption: 'Packages for pickup', icon: 'truck-outline' },
  { href: '/packages', label: 'Packages', caption: 'All packages status', icon: 'package-variant-closed' },
  { href: '/orders', label: 'Orders', caption: 'Empty box orders', icon: 'cart-outline' },
];

/** Home's page cards, one per row. */
export function MenuGrid() {
  const dispatch = useAppDispatch();

  // Build each page in the background while Home is showing, so opening one is instant instead
  // of a blank moment while it is created. Re-run on every return to Home, since going back
  // removes the page that was open.
  useFocusEffect(
    useCallback(() => {
      menu.forEach((item) => router.prefetch(item.href));
    }, []),
  );

  return (
    <View style={styles.list}>
      {menu.map((item) => (
        <MenuCard
          key={item.label}
          icon={item.icon}
          title={item.label}
          description={item.caption}
          onPress={() => {
            // Opened from Home, so not for a payment picked in the Payments table.
            dispatch(clearSelectedPayments());
            // navigate (not push) reuses the page that the prefetch above already built.
            router.navigate(item.href);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.largeCard },
});
