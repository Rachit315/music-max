import { useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ModeCards, Options } from './Customize';
import { type Mode, modes, useLook } from './look';
import type { SheetPage } from './modes/types';
import type { Music } from './useMusic';

type Props = { page: SheetPage | null; music: Music; height: number; onClose: () => void };

const drawer = Easing.bezier(0.32, 0.72, 0, 1);

/** Mode picker and options, over the player so every change is visible at once. */
export function Sheet({ page, music, height, onClose }: Props) {
  const look = useLook();
  const mode = look.mode as Mode;
  const [shown, setShown] = useState<SheetPage | null>(page);
  const [y] = useState(() => new Animated.Value(height));
  if (page && page !== shown) setShown(page);

  useEffect(() => {
    Animated.timing(y, {
      toValue: page ? 0 : height,
      duration: page ? 340 : 230,
      easing: drawer,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !page) setShown(null);
    });
    if (!page) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
    // `onClose` is a new function each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, page, y]);

  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, { dy }) => y.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 70 || vy > 0.5) onClose();
        else Animated.timing(y, { toValue: 0, duration: 220, easing: drawer, useNativeDriver: true }).start();
      },
    })
  );

  if (!shown) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.sheet, { maxHeight: height * 0.62, transform: [{ translateY: y }] }]}>
        <View {...pan.panHandlers} style={styles.top}>
          <View style={styles.grip} />
          <Text style={styles.heading}>
            {shown === 'modes' ? 'Choose a design' : `Customize ${modes.find((m) => m.value === mode)?.label}`}
          </Text>
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {shown === 'modes' ? (
            <ModeCards music={music} />
          ) : (
            <>
              <Options group={mode} />
              <Options group="general" />
            </>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#17171a',
    elevation: 24,
  },
  top: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 14 },
  grip: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: '#48484e', marginBottom: 16 },
  heading: { color: '#fff', fontSize: 20, fontWeight: '700' },
  content: { paddingHorizontal: 22, paddingBottom: 34, gap: 18 },
});
