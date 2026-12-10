import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * A number that counts smoothly to `target` whenever it changes (ease-out, `duration` ms).
 * The first value is shown as is; with "Reduce motion" on, changes are shown at once too.
 * Returns the value to display and whether it is counting down right now.
 */
export function useAnimatedNumber(target: number, duration = 900): { value: number; decreasing: boolean } {
  const [value, setValue] = useState(target);
  const [decreasing, setDecreasing] = useState(false);
  const shown = useRef(target); // What is on screen now (the start of the next animation).
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      shown.current = target;
      setValue(target);
      return;
    }
    const from = shown.current;
    if (from === target) return;

    let frame = 0;
    let cancelled = false;
    const start = Date.now();
    const step = () => {
      if (cancelled) return;
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - (1 - t) ** 3; // Ease-out cubic: fast at first, settling at the end.
      const next = t >= 1 ? target : from + (target - from) * eased;
      shown.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(step);
      else setDecreasing(false);
    };

    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          shown.current = target;
          setValue(target);
          return;
        }
        setDecreasing(target < from);
        frame = requestAnimationFrame(step);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return { value, decreasing };
}
