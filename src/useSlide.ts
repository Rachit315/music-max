import { useLayoutEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import type { QueueItem } from '../modules/music-session';

/**
 * Apple Music drops played songs from the front of its queue, which would make the row jump.
 * This starts the row where it was and lets it glide into its new place.
 */
export function useSlide(queue: QueueItem[], step: number) {
  const [slide] = useState(() => new Animated.Value(0));
  const before = useRef(queue);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = queue;
    const first = queue[0]?.id;
    if (!first || first === old[0]?.id) return;
    const moved = old.findIndex((item) => item.id === first);
    if (moved <= 0) return;
    slide.setValue(Math.min(moved, 5) * step);
    Animated.spring(slide, {
      toValue: 0,
      stiffness: 190,
      damping: 26,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [queue, slide, step]);

  return slide;
}
