import { type ReactNode, useState } from 'react';
import { Animated, Easing, type GestureResponderEvent, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { tick } from './look';

type Props = {
  label: string;
  onPress: () => void;
  onPressIn?: (event: GestureResponderEvent) => void;
  onPressOut?: () => void;
  /** Scale while held. */
  scale?: number;
  /** Distance the control sinks while held. */
  sink?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

const ease = Easing.bezier(0.23, 1, 0.32, 1);

/** A control that answers the finger at once: quick down, slightly slower release. */
export function Press({ label, onPress, onPressIn, onPressOut, scale = 0.94, sink = 0, disabled, style, children }: Props) {
  const [held] = useState(() => new Animated.Value(0));
  const to = (toValue: number, duration: number) =>
    Animated.timing(held, { toValue, duration, easing: ease, useNativeDriver: true }).start();

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      onPressIn={(event) => {
        tick(true);
        to(1, 90);
        onPressIn?.(event);
      }}
      onPressOut={() => {
        to(0, 200);
        onPressOut?.();
      }}>
      <Animated.View
        style={[
          style,
          disabled && { opacity: 0.35 },
          {
            transform: [
              { translateY: held.interpolate({ inputRange: [0, 1], outputRange: [0, sink] }) },
              { scale: held.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) },
            ],
          },
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
