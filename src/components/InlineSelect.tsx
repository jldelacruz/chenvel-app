import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon, Menu, Text } from 'react-native-paper';

import { useCompactLayout } from '@/hooks/useCompactLayout';
import { fontFamilies, radii, shadows, usePalette } from '@/theme';

type Option<T> = { value: T; label: string };

type Props<T> = {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  /** What the choice is, for screen readers (e.g. "Status"). */
  accessibilityLabel: string;
};

/**
 * Small borderless dropdown: the chosen option's label and a chevron ("ALL ⌄"); pressing it opens
 * a menu with the options.
 *
 * The Menu is only created while open: on web, Paper's Menu otherwise moves focus to its button
 * on first render (same workaround as UserMenu).
 */
export function InlineSelect<T extends string | number>({ value, options, onChange, accessibilityLabel }: Props<T>) {
  const palette = usePalette();
  const compact = useCompactLayout(); // Phones and portrait windows: smaller, to leave the title room.
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value)?.label ?? String(value);

  const anchor = (
    <Pressable
      onPress={() => setOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}: ${current}`}
      hitSlop={8}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.anchor,
        compact && styles.anchorCompact,
        (pressed || hovered) && { backgroundColor: palette.tint },
      ]}
    >
      <Text variant={compact ? 'labelSmall' : 'labelLarge'} style={[styles.label, { color: palette.primary }]}>
        {current}
      </Text>
      <Icon source="chevron-down" size={compact ? 14 : 18} color={palette.primary} />
    </Pressable>
  );
  if (!open) return anchor;

  return (
    <Menu
      visible
      onDismiss={() => setOpen(false)}
      anchor={anchor}
      anchorPosition="bottom"
      contentStyle={[styles.menu, { backgroundColor: palette.surface, borderColor: palette.border }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Menu.Item
            key={String(option.value)}
            title={option.label}
            dense={compact}
            leadingIcon={selected ? 'check' : undefined}
            titleStyle={selected ? { color: palette.primary, fontFamily: fontFamilies.semibold } : undefined}
            onPress={() => {
              setOpen(false);
              if (!selected) onChange(option.value);
            }}
          />
        );
      })}
    </Menu>
  );
}

const styles = StyleSheet.create({
  anchor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 6,
    marginRight: -6, // Cancels the padding, so the chevron lines up with the page edge.
    borderRadius: radii.sm,
  },
  anchorCompact: { paddingVertical: 4, paddingLeft: 6, paddingRight: 4, marginRight: -4 },
  label: { fontFamily: fontFamilies.semibold },
  menu: { borderRadius: radii.md, borderWidth: 1, boxShadow: shadows.dropdown },
});
