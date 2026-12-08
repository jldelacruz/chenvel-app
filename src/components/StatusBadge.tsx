import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { radii, usePalette, type Palette } from '@/theme';

export type StatusTone = 'waiting' | 'progress' | 'done' | 'neutral';

/** Statuses whose meaning is known (pickup statuses, see PICKUP_STATUSES). */
const KNOWN: Record<string, StatusTone> = {
  'LINED-UP': 'waiting',
  SCHEDULED: 'progress',
  'PICKED-UP': 'done',
  CANCELLED: 'neutral',
};

// Other statuses are free text from the server; these guess from common words.
const WAITING = /pend|wait|hold|unpaid|request|line/i;
const PROGRESS = /progress|process|transit|ship|schedul|deliver(?!ed)|ongoing|partial/i;
const DONE = /done|complete|delivered|\bpaid|release|closed|confirm|received|finish|picked/i;

/** The tone of a status: exact for known statuses, otherwise guessed from its text. */
export function statusTone(status: string): StatusTone {
  const known = KNOWN[status.trim().toUpperCase()];
  if (known) return known;
  if (/cancel|void|reject/i.test(status)) return 'neutral';
  if (DONE.test(status)) return 'done';
  if (PROGRESS.test(status)) return 'progress';
  if (WAITING.test(status)) return 'waiting';
  return 'neutral';
}

const colours = (tone: StatusTone, p: Palette) =>
  ({
    waiting: { bg: p.warningBg, fg: p.warning },
    progress: { bg: p.infoBg, fg: p.primary },
    done: { bg: p.successBg, fg: p.success },
    neutral: { bg: p.background, fg: p.muted },
  })[tone];

/** Small pill: amber for waiting, blue for in progress, green for done (grey if unknown). */
export function StatusBadge({
  status,
  tone,
  style,
}: {
  status: string;
  tone?: StatusTone;
  /** e.g. `{ alignSelf: 'flex-end' }` to right-align it (it is left-aligned by default). */
  style?: StyleProp<ViewStyle>;
}) {
  const palette = usePalette();
  const { bg, fg } = colours(tone ?? statusTone(status), palette);
  if (!status) return null;
  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text variant="labelSmall" numberOfLines={1} style={{ color: fg }}>
        {status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radii.badge, paddingHorizontal: 8, paddingVertical: 3 },
});
