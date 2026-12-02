import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Warm haze across the top of the screen — design `lHaze`, 14s drift. */
export function Haze() {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    t.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [reduce, t]);

  const w = width * 1.6;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (t.value * 2 - 1) * w * 0.06 }, { scale: 1 + t.value * 0.08 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[
        StyleSheet.absoluteFill,
        { left: -width * 0.3, top: -260, width: w, height: 460, bottom: undefined, right: undefined },
        style,
      ]}
    >
      <Svg width={w} height={460}>
        <Defs>
          <RadialGradient id="haze" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="rgb(236,214,190)" stopOpacity={0.07} />
            <Stop offset="1" stopColor="rgb(236,214,190)" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={460} fill="url(#haze)" />
      </Svg>
    </Animated.View>
  );
}
