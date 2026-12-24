import { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native';

import MusicSession from '../modules/music-session';
import { type Mode, useLook } from './look';
import { AlbumMode } from './modes/AlbumMode';
import { CassetteMode } from './modes/CassetteMode';
import { DiscMode } from './modes/DiscMode';
import type { ModeProps, SheetPage } from './modes/types';
import { Sheet } from './Sheet';
import { useMusic } from './useMusic';

const UNLOCK_DISTANCE = 110;

const screens: Record<Mode, (props: ModeProps) => React.ReactNode> = {
  album: AlbumMode,
  disc: DiscMode,
  cassette: CassetteMode,
};

export function LockScreen() {
  const music = useMusic();
  const look = useLook();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState<SheetPage | null>(null);
  const [drag] = useState(() => new Animated.Value(0));
  const [pan] = useState(() => {
    const settle = () =>
      Animated.spring(drag, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => dy < -12 && Math.abs(dy) > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => drag.setValue(Math.min(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy < -UNLOCK_DISTANCE || vy < -0.8) MusicSession.unlock();
        // Settle either way: if the PIN prompt is cancelled the player is still here.
        settle();
      },
      onPanResponderTerminate: settle,
    });
  });

  const mode = (look.mode in screens ? look.mode : 'album') as Mode;

  return (
    <View style={styles.screen}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: drag }] }]}
        {...pan.panHandlers}>
        <ModeSwitch height={height} look={look} mode={mode} music={music} openSheet={setPage} width={width} />
      </Animated.View>
      <Sheet height={height} music={music} onClose={() => setPage(null)} page={page} />
    </View>
  );
}

/** Crossfades between designs. Only the visible one stays mounted, so the others cost nothing. */
function ModeSwitch({ mode, ...props }: ModeProps & { mode: Mode }) {
  const [layers, setLayers] = useState<{ now: Mode; before: Mode | null }>({ now: mode, before: null });
  const [arrival] = useState(() => new Animated.Value(1));
  if (mode !== layers.now) setLayers({ now: mode, before: layers.now });

  useEffect(() => {
    if (!layers.before) return;
    arrival.setValue(0);
    const fade = Animated.timing(arrival, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) setLayers((current) => ({ ...current, before: null }));
    });
    return () => fade.stop();
  }, [arrival, layers.before, layers.now]);

  const stack = layers.before ? [layers.before, layers.now] : [layers.now];
  return (
    <>
      {/* One list with stable keys, so the design that is leaving keeps its picture while it fades. */}
      {stack.map((name) => {
        const Screen = screens[name];
        const arriving = name === layers.now;
        return (
          <Animated.View
            key={name}
            pointerEvents={arriving ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, { opacity: arriving && layers.before ? arrival : 1 }]}>
            <Screen {...props} />
          </Animated.View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
});
