import { useWindowDimensions } from 'react-native';

/** Below this window width the layout is always compact (phones). */
const COMPACT_MAX_WIDTH = 600;

/**
 * True on phones and in portrait (taller than wide) windows, e.g. a browser window stood on its
 * side. Screens use it to stack information instead of spreading it over columns.
 */
export function useCompactLayout(): boolean {
  const { width, height } = useWindowDimensions();
  return width < COMPACT_MAX_WIDTH || height > width;
}
