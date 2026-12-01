/**
 * v2 primitives shared by the Settings / Days / Personalization / Subscription
 * screens. Neutral ramp from Lily2; mint only for what is live.
 */
import { Lily2, LilyFonts } from '@/constants/lily';
import React, { useEffect } from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

export const DANGER = '#E5867A';
export const CARD_BG = '#0E0E0E';
const EASE = Easing.bezier(0.22, 0.9, 0.3, 1);

/** Rise + fade entrance, staggered by `delay` ms. */
export function Rise({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 550, easing: EASE }));
  }, [delay, p]);
  const anim = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * 14 }],
  }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** Top inset for screens that sit under the floating menu button. */
export function useMenuClearance() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.top, 20) + 14 + 40 + 8;
}

export function DisplayTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: LilyFonts.serif,
        fontSize: 40,
        lineHeight: 42,
        letterSpacing: -0.5,
        color: Lily2.text,
      }}
    >
      {children}
    </Text>
  );
}

export function BackCircle({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: pressed ? Lily2.surfacePressed : Lily2.surfaceButton,
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
        <Path
          d="M9 1L3 7l6 6"
          stroke={Lily2.text}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

/** Back circle + centred serif title, for pushed detail screens. */
export function NavBar({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: Math.max(insets.top, 20) + 12,
        paddingHorizontal: 14,
        paddingBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <BackCircle onPress={onBack} />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={{
          flex: 1,
          textAlign: 'center',
          fontFamily: LilyFonts.serif,
          fontSize: 22,
          color: Lily2.text,
        }}
      >
        {title}
      </Text>
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Card({
  children,
  style,
  radius = 22,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  radius?: number;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: CARD_BG,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.07)',
          borderRadius: radius,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Uppercase caption above a card. */
export function Caption({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        fontSize: 11.5,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        fontFamily: LilyFonts.sansMedium,
        color: Lily2.textGhost,
        paddingHorizontal: 6,
        paddingTop: 22,
        paddingBottom: 9,
      }}
    >
      {children}
    </Text>
  );
}

export function Footnote({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        textAlign: 'center',
        fontSize: 11.5,
        lineHeight: 18,
        fontFamily: LilyFonts.sans,
        color: '#52524F',
        paddingTop: 16,
        paddingHorizontal: 14,
      }}
    >
      {children}
    </Text>
  );
}

/** Off-white pill (primary) or outlined pill (secondary). */
export function PillButton({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          height: 48,
          borderRadius: 100,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
          opacity: disabled ? 0.5 : 1,
          backgroundColor: primary ? (pressed ? Lily2.ctaPressed : Lily2.cta) : pressed ? 'rgba(255,255,255,0.05)' : 'transparent',
          borderWidth: primary ? 0 : 1,
          borderColor: Lily2.hairlineStrong,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontSize: 13.5,
          fontFamily: LilyFonts.sansSemi,
          color: primary ? Lily2.ctaText : Lily2.textChip,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** 46x28 switch, off-white when on (design: ciTrack). */
export function Switch({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(value ? 1 : 0, { duration: 250 });
  }, [value, p]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 18 }] }));
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
      style={{
        width: 46,
        height: 28,
        borderRadius: 100,
        backgroundColor: value ? Lily2.text : '#2A2A2A',
        justifyContent: 'center',
        paddingHorizontal: 3,
      }}
    >
      <Animated.View
        style={[
          {
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: value ? '#0A0A0A' : Lily2.textMuted,
          },
          knob,
        ]}
      />
    </Pressable>
  );
}

export function Chevron({ color = Lily2.accent }: { color?: string }) {
  return (
    <Svg width={7} height={12} viewBox="0 0 7 12" fill="none">
      <Path d="M1 1l5 5-5 5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Caret() {
  return (
    <Svg width={9} height={6} viewBox="0 0 10 6" fill="none">
      <Path d="M1 1l4 4 4-4" stroke={Lily2.textMuted} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
