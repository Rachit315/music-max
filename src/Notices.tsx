import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import MusicSession, { NoticesView } from '../modules/music-session';
import { tick } from './look';

type Props = {
  count: number;
  tint: string;
  align: 'left' | 'center' | 'right';
  max?: number;
  style?: StyleProp<ViewStyle>;
};

/** Which apps are waiting, and nothing more. A tap shows the phone's own list. */
export function Notices({ count, tint, align, max = 5, style }: Props) {
  const [presence] = useState(() => new Animated.Value(count ? 1 : 0));

  useEffect(() => {
    Animated.timing(presence, {
      toValue: count ? 1 : 0,
      duration: 240,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: true,
    }).start();
  }, [count, presence]);

  return (
    <Animated.View pointerEvents={count ? 'auto' : 'none'} style={[style, { opacity: presence }]}>
      <Pressable
        accessibilityLabel={`Notifications from ${count} ${count === 1 ? 'app' : 'apps'}. Show them.`}
        accessibilityRole="button"
        onPress={() => {
          tick();
          MusicSession.peek();
        }}
        style={({ pressed }) => [styles.touch, pressed && styles.pressed]}>
        <NoticesView align={align} max={max} style={styles.icons} tint={tint} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  touch: { height: 44, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  icons: { height: 17 },
});
