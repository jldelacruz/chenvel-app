import { StyleSheet, View } from 'react-native';

import { CommissionHero } from '@/components/CommissionHero';
import { HomeMenus } from '@/components/HomeMenus';
import { HomeStats } from '@/components/HomeStats';
import { Screen } from '@/components/Screen';
import { UnpaidHero } from '@/components/UnpaidHero';
import { UserMenu } from '@/components/UserMenu';
import { useDisplayName } from '@/hooks/useDisplayName';

const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

export default function HomeScreen() {
  const name = useDisplayName();
  return (
    <Screen
      back={false}
      icon="home-outline"
      wide // Same width as the Payments list on web / landscape.
      headerRight={<UserMenu />} // Settings and Log out.
      title={greeting(new Date().getHours())}
      subtitle={name ? `${name}, what would you like to do today?` : 'What would you like to do today?'}
    >
      {/* The two banners side by side, half the width each. */}
      <View style={styles.heroes}>
        <CommissionHero />
        <UnpaidHero />
      </View>
      <HomeStats />
      <HomeMenus />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Same gap as the count cards under them (see HomeStats).
  heroes: { flexDirection: 'row', gap: 10 },
});
