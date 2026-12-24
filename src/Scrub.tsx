import { useRef, useState } from 'react';
import { Animated, Easing, type GestureResponderEvent, StyleSheet, Text, View } from 'react-native';

import MusicSession from '../modules/music-session';
import { tick } from './look';
import { formatTime, type Music, trackKey, useProgress } from './useMusic';

type Options = {
  /** Scale applied to the bar by a parent. */
  scale?: number;
  onGrab?: () => void;
  /** Reports the finger along the bar, for effects that follow it. */
  onFinger?: (x: number, down: boolean) => void;
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Drag to any point in the song. The time follows the finger and the song jumps on release.
 * Sliding the finger away from the bar slows the drag, for landing on an exact second.
 */
export function useScrub(music: Music, { scale = 1, onGrab, onFinger }: Options = {}) {
  const progress = useProgress(music);
  const key = trackKey(music);
  const [dragged, setDragged] = useState<number | null>(null);
  const [sent, setSent] = useState<{ ms: number; at: number; key: string } | null>(null);
  const [grow] = useState(() => new Animated.Value(1));
  const width = useRef(1);
  const drag = useRef({ x: 0, y: 0, fraction: 0, second: -1 });

  const { duration } = music;
  let { position } = progress;
  if (dragged !== null) {
    position = dragged * duration;
  } else if (sent && sent.key === key && progress.now - sent.at < 2500) {
    // Hold the chosen time until Apple Music reports it, so the bar never jumps back.
    const landed = music.readAt > sent.at && Math.abs(music.position - sent.ms) < 2500;
    if (!landed) position = sent.ms + (music.playing ? Math.max(0, progress.now - sent.at) : 0);
  }

  const follow = (fraction: number) => {
    drag.current.fraction = fraction;
    setDragged(fraction);
    onFinger?.(fraction * width.current, true);
    // One tick for every ten seconds passed.
    const mark = Math.floor((fraction * duration) / 10000);
    if (mark !== drag.current.second) {
      if (drag.current.second >= 0) tick();
      drag.current.second = mark;
    }
  };

  const swell = (toValue: number) =>
    Animated.timing(grow, {
      toValue,
      duration: toValue > 1 ? 140 : 220,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: true,
    }).start();

  const finish = (apply: boolean) => {
    const ms = drag.current.fraction * duration;
    if (apply) {
      setSent({ ms, at: Date.now(), key });
      MusicSession.seekTo(ms);
      tick(true);
    }
    onFinger?.(drag.current.fraction * width.current, false);
    setDragged(null);
    swell(1);
  };

  const enabled = music.active && music.canSeek && duration > 0;
  const step = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    const away = Math.max(0, Math.abs(pageY - drag.current.y) - 36);
    const moved = (pageX - drag.current.x) / scale / width.current / (1 + away / 45);
    drag.current.x = pageX;
    follow(clamp(drag.current.fraction + moved));
  };

  return {
    position,
    remaining: Math.max(0, duration - position),
    fraction: duration ? clamp(position / duration) : 0,
    dragging: dragged !== null,
    grow,
    handlers: {
      accessibilityLabel: `Song position, ${formatTime(position)} of ${formatTime(duration)}`,
      accessibilityRole: 'adjustable' as const,
      accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
      onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
        const by = event.nativeEvent.actionName === 'increment' ? 10000 : -10000;
        MusicSession.seekTo(Math.max(0, Math.min(duration, position + by)));
      },
      onLayout: (event: { nativeEvent: { layout: { width: number } } }) => {
        width.current = Math.max(1, event.nativeEvent.layout.width);
      },
      onStartShouldSetResponder: () => enabled,
      onMoveShouldSetResponder: () => enabled,
      // Once the bar is held, the swipe that unlocks the phone must not take over.
      onResponderTerminationRequest: () => false,
      onResponderGrant: (event: GestureResponderEvent) => {
        const { pageX, pageY, locationX } = event.nativeEvent;
        drag.current = { x: pageX, y: pageY, fraction: 0, second: -1 };
        tick(true);
        onGrab?.();
        swell(2);
        follow(clamp(locationX / width.current));
      },
      onResponderMove: step,
      onResponderRelease: () => finish(true),
      onResponderTerminate: () => finish(false),
    },
  };
}

type LabelProps = {
  scrub: ReturnType<typeof useScrub>;
  color: string;
  background: string;
  font?: string;
};

/** The chosen time, held above the finger where it can be read. */
export function ScrubLabel({ scrub, color, background, font }: LabelProps) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.anchor,
        {
          left: `${scrub.fraction * 100}%`,
          opacity: scrub.grow.interpolate({ inputRange: [1, 2], outputRange: [0, 1] }),
          transform: [
            { translateY: scrub.grow.interpolate({ inputRange: [1, 2], outputRange: [8, 0] }) },
            { scale: scrub.grow.interpolate({ inputRange: [1, 2], outputRange: [0.9, 1] }) },
          ],
        },
      ]}>
      <View style={[styles.label, { backgroundColor: background }]}>
        <Text style={[styles.text, { color, fontFamily: font }]}>{formatTime(scrub.position)}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', bottom: 40, width: 72, marginLeft: -36, alignItems: 'center' },
  label: { height: 32, minWidth: 58, paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
