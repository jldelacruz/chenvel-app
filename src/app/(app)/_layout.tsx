import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import { AppDrawer } from '@/components/AppDrawer';

/**
 * The signed-in part of the app, inside the side drawer with the app's pages (AppDrawer; Home's
 * menu button opens it). Other pages have their own back button (see Screen). There is no top
 * bar. Pages fade in and out. (Native page animations only run on phones; on web, Screen fades
 * pages in.)
 */
export default function AppLayout() {
  const theme = useTheme();

  return (
    <View style={[styles.fill, { backgroundColor: theme.colors.background }]}>
      <AppDrawer>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 200,
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Home' }} />
          <Stack.Screen name="payments/index" options={{ title: 'Payments' }} />
          <Stack.Screen name="payments/apply" options={{ title: 'Apply Payment' }} />
          <Stack.Screen name="payments/auto-apply" options={{ title: 'Auto Apply' }} />
          <Stack.Screen name="payments/[id]/index" options={{ title: 'Payment Details' }} />
          <Stack.Screen name="payments/[id]/history" options={{ title: 'Payment History' }} />
          <Stack.Screen name="pickups/index" options={{ title: 'Pickups' }} />
          <Stack.Screen name="pickups/new" options={{ title: 'Schedule a Pickup' }} />
          <Stack.Screen name="pickups/[id]/index" options={{ title: 'Pickup Details' }} />
          <Stack.Screen name="pickups/[id]/edit" options={{ title: 'Edit Pickup' }} />
          <Stack.Screen name="packages/index" options={{ title: 'Packages' }} />
          <Stack.Screen name="packages/[id]" options={{ title: 'Package Details' }} />
          <Stack.Screen name="orders/index" options={{ title: 'Orders' }} />
          <Stack.Screen name="orders/new" options={{ title: 'Order a Box' }} />
          <Stack.Screen name="orders/[id]/index" options={{ title: 'Order Details' }} />
          <Stack.Screen name="orders/[id]/edit" options={{ title: 'Edit Order' }} />
          <Stack.Screen name="commission" options={{ title: 'Commission' }} />
          <Stack.Screen name="unpaid" options={{ title: 'Unpaid' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
      </AppDrawer>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
