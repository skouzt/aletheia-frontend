import { Lily2 } from '@/constants/lily';
import React, { useEffect } from 'react';
import { useWindowDimensions, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

export const EASE = Easing.bezier(0.22, 0.9, 0.3, 1);

/** Design's lRise: fade + 10px rise. */
export function Rise({
  delay = 0,
  duration = 900,
  style,
  children,
}: {
  delay?: number;
  duration?: number;
  style?: ViewStyle;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) p.value = withDelay(delay, withTiming(1, { duration, easing: EASE }));
  }, [delay, duration, p, reduced]);
  const a = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 10 }],
  }));
  return <Animated.View style={[a, style]}>{children}</Animated.View>;
}

/** Design's lBreathe: scale 1 → 1.35, opacity .85 → 1, 3.6s. */
export function BreathingDot({ size = 6, color = Lily2.accent }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [p, reduced]);
  const a = useAnimatedStyle(() => ({
    opacity: 0.85 + p.value * 0.15,
    transform: [{ scale: 1 + p.value * 0.35 }],
  }));
  return (
    <Animated.View
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, a]}
    />
  );
}

/** Warm haze drifting across the top (design lHaze, 14s). */
export function Haze() {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [p, reduced]);
  const a = useAnimatedStyle(() => ({
    transform: [{ translateX: (p.value * 2 - 1) * 0.06 * width * 1.6 }, { scale: 1 + p.value * 0.08 }],
  }));
  const w = width * 1.6;
  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[{ position: 'absolute', top: -260, left: -width * 0.3, width: w, height: 460 }, a]}
    >
      <Svg width={w} height={460}>
        <Defs>
          <RadialGradient id="haze" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="rgb(236,214,190)" stopOpacity={0.07} />
            <Stop offset="100%" stopColor="rgb(236,214,190)" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={w / 2} cy={230} rx={w / 2} ry={230} fill="url(#haze)" />
      </Svg>
    </Animated.View>
  );
}
