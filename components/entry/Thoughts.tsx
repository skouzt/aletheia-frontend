import { Lily2, LilyFonts } from '@/constants/lily';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const DUR = 22000;
// [text, left%, top%, size, color, opacity, delay seconds] — copied from the design's wDrift list.
const T: [string, number, number, number, string, number, number][] = [
  ['I don’t even know where to start', 6, 8, 22, Lily2.text, 0.5, 0],
  ['it’s been a lot lately', 54, 18, 17, Lily2.text, 0.38, -2.2],
  ['why do I always do this', 14, 30, 26, Lily2.text, 0.62, -4.4],
  ['can I just vent', 60, 42, 19, Lily2.mint, 0.7, -6.6],
  ['2am again', 8, 52, 16, Lily2.text, 0.32, -8.8],
  ['I miss how things were', 34, 62, 23, Lily2.text, 0.5, -11],
  ['nobody gets it', 64, 72, 17, Lily2.text, 0.36, -13.2],
  ['something happened today', 10, 80, 20, Lily2.text, 0.48, -15.4],
  ['am I overthinking', 46, 88, 18, Lily2.mint, 0.55, -17.6],
  ['I’m tired', 70, 4, 15, Lily2.text, 0.3, -19.8],
];

function Thought({ t }: { t: (typeof T)[number] }) {
  const [text, left, top, size, color, o, delay] = t;
  const reduced = useReducedMotion();
  // Negative CSS delay = start part-way through the cycle.
  const phase = ((-delay * 1000) % DUR) / DUR;
  const p = useSharedValue(reduced ? 0.4 : phase);
  useEffect(() => {
    if (reduced) return;
    p.value = withSequence(
      withTiming(1, { duration: DUR * (1 - phase), easing: Easing.linear }),
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: DUR, easing: Easing.linear }),
        ),
        -1,
      ),
    );
  }, [p, phase, reduced]);
  const a = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.18, 0.6, 0.82, 1], [0, o, o, 0, 0]),
    transform: [
      { translateY: interpolate(p.value, [0, 0.82, 1], [70, -80, -80]) },
      { translateX: interpolate(p.value, [0, 0.82, 1], [0, -14, -14]) },
    ],
  }));
  // The fade/drift runs on a View cached as a GPU texture: animating opacity on
  // text directly makes Android redraw it off-screen every frame.
  return (
    <Animated.View
      renderToHardwareTextureAndroid
      style={[{ position: 'absolute', left: `${left}%`, top: `${top}%`, width: 420 }, a]}
    >
      <Text numberOfLines={1} style={{ fontFamily: LilyFonts.serifItalic, fontSize: size, color }}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** Thoughts drifting up, faded top and bottom (the design's CSS mask, as gradient overlays). */
export function Thoughts() {
  return (
    <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }} pointerEvents="none" accessible={false}>
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: '-10%', right: '-10%' }}>
        {T.map((t) => (
          <Thought key={t[0]} t={t} />
        ))}
      </View>
      <LinearGradient
        colors={['#000', 'rgba(0,0,0,0)']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '22%' }}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0)', '#000']}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '30%' }}
      />
    </View>
  );
}
