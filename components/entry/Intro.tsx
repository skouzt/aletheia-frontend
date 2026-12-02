// Cold-start intro. The system splash shows the app logo; this picks it up at
// the same size and place, then the logo folds into a ripple, the wordmark
// lands letter by letter, and once the app knows where to go the wordmark
// zooms through the screen into it. ~1.3s in, ~0.5s out; it waits (with a
// breathing dot) only while loading is genuinely still running.
import { Lily2, LilyFonts } from '@/constants/lily';
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { BreathingDot, EASE } from './parts';

const LETTERS = ['L', 'i', 'l', 'y'];
const ENTRANCE_MS = 1300;

function Letter({ ch, index, reduced }: { ch: string; index: number; reduced: boolean }) {
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) p.value = withDelay(450 + index * 90, withTiming(1, { duration: 650, easing: EASE }));
  }, [index, p, reduced]);
  const a = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 18 }, { scale: 1.25 - p.value * 0.25 }],
  }));
  return (
    <Animated.Text style={[{ fontFamily: LilyFonts.serif, fontSize: 64, color: Lily2.text, letterSpacing: -0.5 }, a]}>
      {ch}
    </Animated.Text>
  );
}

export function Intro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const reduced = useReducedMotion();
  const logo = useSharedValue(reduced ? 0 : 1);
  const ripple = useSharedValue(0);
  const glow = useSharedValue(reduced ? 0.18 : 0);
  const exit = useSharedValue(0);
  const [entered, setEntered] = useState(reduced);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (reduced) return;
    logo.value = withDelay(250, withTiming(0, { duration: 420, easing: Easing.in(Easing.cubic) }));
    ripple.value = withDelay(300, withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) }));
    glow.value = withDelay(500, withSequence(withTiming(0.35, { duration: 500 }), withTiming(0.18, { duration: 700 })));
    const t = setTimeout(() => setEntered(true), ENTRANCE_MS);
    return () => clearTimeout(t);
  }, [glow, logo, reduced, ripple]);

  // Only show the "still working" dot if loading outlasts the entrance.
  useEffect(() => {
    if (entered && !ready) {
      const t = setTimeout(() => setWaiting(true), 300);
      return () => clearTimeout(t);
    }
  }, [entered, ready]);

  useEffect(() => {
    if (!entered || !ready) return;
    exit.value = withTiming(1, { duration: reduced ? 200 : 520, easing: Easing.in(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [entered, exit, onDone, ready, reduced]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logo.value,
    transform: [{ scale: 0.55 + logo.value * 0.45 }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: (1 - ripple.value) * 0.5 * (ripple.value > 0 ? 1 : 0),
    transform: [{ scale: 0.4 + ripple.value * 2 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value * (1 - exit.value) }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.value,
    transform: [{ scale: 1 + exit.value * exit.value * 1.6 }],
  }));

  return (
    <View
      accessibilityLabel="Lily is starting"
      style={{ flex: 1, backgroundColor: Lily2.ground, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View pointerEvents="none" renderToHardwareTextureAndroid style={[{ position: 'absolute' }, glowStyle]}>
        <Svg width={420} height={300}>
          <Defs>
            <RadialGradient id="introGlow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor={Lily2.accent} stopOpacity={1} />
              <Stop offset="1" stopColor={Lily2.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={210} cy={150} rx={210} ry={150} fill="url(#introGlow)" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1.5, borderColor: Lily2.accent },
          rippleStyle,
        ]}
      />

      <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, logoStyle]}>
        <Image source={require('@/assets/images/lily-leaf.png')} style={{ width: 200, height: 200 }} />
      </Animated.View>

      <Animated.View style={[{ alignItems: 'center' }, markStyle]}>
        <View style={{ flexDirection: 'row' }}>
          {LETTERS.map((ch, i) => (
            <Letter key={i} ch={ch} index={i} reduced={reduced} />
          ))}
        </View>
        <View style={{ height: 24, justifyContent: 'center', opacity: waiting ? 1 : 0 }}>
          <BreathingDot size={7} />
        </View>
      </Animated.View>
    </View>
  );
}
