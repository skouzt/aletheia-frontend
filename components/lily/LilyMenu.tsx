import { Lily2, LilyFonts } from '@/constants/lily';
import { useSubscription } from '@/hooks/useSubscription';
import { Href, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { BlurView } from 'expo-blur';
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type LilyTab = 'chat' | 'days' | 'space' | 'plan';

/** tint() colours from the design (lav, sky, sage, amber) at .16 alpha. */
const NAV_ITEMS: {
  key: LilyTab;
  icon: string;
  tile: string;
  label: string;
  sub: string;
  route: Href;
}[] = [
  { key: 'chat', icon: '💬', tile: 'rgba(172,166,224,0.16)', label: 'Talk to Lily', sub: 'Your ongoing conversation', route: '/(chat)' },
  { key: 'days', icon: '🌱', tile: 'rgba(143,184,216,0.16)', label: 'Summaries & Insights', sub: 'A gentle look back', route: '/summary' },
  { key: 'space', icon: '⚙️', tile: 'rgba(143,191,159,0.16)', label: 'Settings', sub: 'Privacy, memory, notifications', route: '/setting' },
  { key: 'plan', icon: '✦', tile: 'rgba(227,188,126,0.16)', label: 'Lily Unlimited', sub: 'Plans and free trial', route: '/paywall' },
];

const EASE = Easing.bezier(0.22, 0.9, 0.3, 1);

/**
 * The menu button. Absolutely positioned top-left, sits above screen content.
 * Hidden on the paywall, matching `showMenuBtn` in the design doc.
 */
export function LilyMenuButton({ onPress, top = 54 }: { onPress: () => void; top?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open menu"
      hitSlop={4}
      style={({ pressed }) => ({
        position: 'absolute',
        top,
        left: 14,
        zIndex: 8,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: Lily2.surfaceButton,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        transform: [{ scale: pressed ? 0.92 : 1 }],
        // Android needs elevation, not just zIndex, to paint above siblings.
        elevation: 12,
      })}
    >
      <View style={{ width: 15, height: 1.6, borderRadius: 2, backgroundColor: Lily2.text }} />
      <View style={{ width: 15, height: 1.6, borderRadius: 2, backgroundColor: Lily2.text }} />
    </Pressable>
  );
}

function NavRow({
  item,
  active,
  index,
  onPress,
}: {
  item: (typeof NAV_ITEMS)[number];
  active: boolean;
  index: number;
  onPress: () => void;
}) {
  return (
    <Animated.View entering={FadeInDown.duration(400).delay(index * 50).easing(EASE)}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={item.label}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingVertical: 13,
          paddingHorizontal: 14,
          borderRadius: 18,
          backgroundColor: active
            ? 'rgba(255,255,255,0.06)'
            : pressed
              ? 'rgba(255,255,255,0.05)'
              : 'transparent',
          transform: [{ scale: pressed ? 0.985 : 1 }],
        })}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: item.tile,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 17 }}>{item.icon}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15.5, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
            {item.label}
          </Text>
          <Text style={{ fontSize: 12, fontFamily: LilyFonts.sans, color: Lily2.textFaint, marginTop: 2 }}>
            {item.sub}
          </Text>
        </View>
        {active && (
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Lily2.accent }} />
        )}
      </Pressable>
    </Animated.View>
  );
}

function QuietRow({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 48,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 16,
        backgroundColor: pressed ? 'rgba(255,255,255,0.05)' : 'transparent',
      })}
    >
      {icon}
      <Text style={{ fontSize: 15, fontFamily: LilyFonts.sans, color: Lily2.textChip }}>{label}</Text>
    </Pressable>
  );
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: Lily2.textSecondary,
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const PencilIcon = () => (
  <Svg {...iconProps}>
    <Path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </Svg>
);
const PersonalIcon = () => (
  <Svg {...iconProps}>
    <Circle cx={12} cy={12} r={8.5} />
    <Circle cx={12} cy={12} r={3} />
  </Svg>
);
const LockIcon = () => (
  <Svg {...iconProps}>
    <Rect x={5} y={11} width={14} height={9} rx={3} />
    <Path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
  </Svg>
);

export function LilyMenu({
  visible,
  onClose,
  activeTab,
  onNewConversation,
}: {
  visible: boolean;
  onClose: () => void;
  activeTab: LilyTab;
  onNewConversation?: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { everSubscribed, loading: subLoading } = useSubscription();

  // Driven by hand rather than by `SlideInDown`: entering animations inside a Modal
  // can settle a frame short on Android, which left the screen behind peeking out.
  const travel = Dimensions.get('window').height;
  const offset = useSharedValue(travel);

  useEffect(() => {
    if (visible) {
      offset.value = travel;
      offset.value = withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) });
    }
  }, [visible, travel, offset]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

  // Once someone has subscribed, "Lily Unlimited — start your 7-day free trial" is
  // both wrong and slightly insulting: they already did. That stays true after they
  // cancel or lapse, which is why this keys off `everSubscribed` rather than the
  // current plan — a lapsed account reads as plan "none". Billing lives in Settings →
  // Subscription from then on. Hidden while loading so it can't flash in and out.
  const navItems = NAV_ITEMS.filter(
    (item) => item.key !== 'plan' || (!subLoading && !everSubscribed),
  );

  const go = (route: Href) => {
    onClose();
    // Let the sheet dismiss before the navigation swap.
    requestAnimationFrame(() => router.push(route));
  };

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        <Animated.View entering={FadeIn.duration(250)} style={StyleSheet.absoluteFill}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            style={{ flex: 1 }}
          >
            <BlurView intensity={18} tint="dark" style={{ flex: 1 }}>
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)' }} />
            </BlurView>
          </Pressable>
        </Animated.View>

        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              // Overshoots the bottom edge so no sliver of the screen behind can show
              // through; the extra height is absorbed by the list's bottom padding.
              bottom: -40,
              paddingBottom: 40,
              maxHeight: '90%',
              backgroundColor: Lily2.surface,
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.08)',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              overflow: 'hidden',
            },
            sheetStyle,
          ]}
        >
          {/* Grabber */}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4, minHeight: 44 }}
          >
            <View style={{ width: 38, height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.16)' }} />
          </Pressable>

          <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 18 }}>
            <Text
              style={{
                paddingTop: 4,
                paddingHorizontal: 24,
                paddingBottom: 12,
                fontFamily: LilyFonts.serif,
                fontSize: 26,
                color: Lily2.text,
              }}
            >
              Lily
            </Text>

            <View style={{ paddingHorizontal: 12, gap: 4 }}>
              {navItems.map((item, i) => (
                <NavRow
                  key={item.key}
                  item={item}
                  index={i}
                  active={activeTab === item.key}
                  onPress={() => go(item.route)}
                />
              ))}
            </View>

            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 12, marginHorizontal: 24 }} />

            <View style={{ paddingHorizontal: 12 }}>
              <QuietRow
                icon={<PencilIcon />}
                label="Start a new conversation"
                onPress={() => {
                  onClose();
                  onNewConversation?.();
                }}
              />
              <QuietRow icon={<LockIcon />} label="Privacy & memory" onPress={() => go('/(privacy)')} />
              <QuietRow icon={<PersonalIcon />} label="Personalization" onPress={() => go('/(personalization)')} />
            </View>

            {/* Crisis card — deliberately quiet, never alarming */}
            <View
              style={{
                marginTop: 14,
                marginBottom: 4,
                marginHorizontal: 16,
                paddingVertical: 16,
                paddingHorizontal: 18,
                backgroundColor: Lily2.surfaceRaised,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.07)',
                borderRadius: 22,
              }}
            >
              <Text style={{ fontFamily: LilyFonts.serif, fontSize: 18, color: Lily2.text }}>
                If things feel heavy
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  lineHeight: 20,
                  fontFamily: LilyFonts.sans,
                  color: Lily2.textSecondary,
                  marginTop: 4,
                }}
              >
                Lily isn&apos;t a crisis service — you can reach a person any time.
              </Text>
              <Pressable
                onPress={() => go('/(support)')}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  marginTop: 12,
                  alignSelf: 'flex-start',
                  height: 44,
                  justifyContent: 'center',
                  paddingHorizontal: 16,
                  borderRadius: 100,
                  backgroundColor: Lily2.cta,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}
              >
                <Text style={{ fontSize: 13, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
                  Support resources
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
