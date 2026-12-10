import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import { Icon } from 'react-native-paper';

import { brandColors } from '@/theme';

/** The app's logo: a rounded tile with a light-to-dark blue diagonal gradient and a white wallet icon. */
export function LogoTile({ size = 76, icon = 'wallet-outline' }: { size?: number; icon?: string }) {
  return (
    <LinearGradient
      colors={[brandColors.from, brandColors.to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.32) }]}
    >
      <Icon source={icon} size={Math.round(size * 0.5)} color={brandColors.on} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
