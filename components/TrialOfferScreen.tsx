import { Rise } from '@/components/entry/parts';
import { Lily2, LilyFonts } from '@/constants/lily';
import { API_URL } from '@/config/api';
import { BillingInterval } from '@/constants/pricing';
import { usePricing } from '@/hooks/usePricing';
import { useAuth } from '@clerk/clerk-expo';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const TRIAL_STEPS = [
  {
    key: 'today',
    icon: '🔓',
    title: 'Today',
    body: 'Full access to Lily — chat and voice, whenever it helps.',
  },
  {
    key: 'reminder',
    icon: '🔔',
    title: 'Day 2 · Reminder',
    body: 'We’ll send a gentle note that your trial is ending soon.',
  },
  {
    key: 'billing',
    icon: '✦',
    title: 'Day 3 · Billing starts',
    body: 'Your plan begins, unless you cancel any time before.',
  },
];

function CloseIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 14 14" fill="none">
      <Path d="M1 1l12 12M13 1L1 13" stroke={Lily2.text} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function CheckIcon() {
  return (
    <Svg width={14} height={11} viewBox="0 0 12 10" fill="none">
      <Path
        d="M1 5.2l3.4 3.4L11 1.6"
        stroke={Lily2.accent}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PlanCard({
  label,
  price,
  unit,
  selected,
  onPress,
}: {
  label: string;
  price: string;
  unit: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${price}${unit}`}
      style={{
        borderRadius: 18,
        paddingVertical: 15,
        paddingHorizontal: 16,
        backgroundColor: selected ? Lily2.surfaceRaised : Lily2.surface,
        borderWidth: 1.5,
        borderColor: selected ? Lily2.text : 'rgba(255,255,255,0.08)',
      }}
    >
      <Text style={{ fontSize: 13.5, fontFamily: LilyFonts.sans, color: Lily2.textSecondary }}>
        {label}
      </Text>
      <Text style={{ fontSize: 18, fontFamily: LilyFonts.sansSemi, color: Lily2.text, marginTop: 5 }}>
        {price}
        <Text style={{ fontSize: 12.5, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}>
          {unit}
        </Text>
      </Text>
    </Pressable>
  );
}

export default function TrialOfferScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getToken, isSignedIn } = useAuth();
  const { region, labelFor, footerFor, yearlySaving } = usePricing();

  const [interval, setInterval] = useState<BillingInterval>('yearly');
  const [isLoading, setIsLoading] = useState(false);

  const handleStartTrial = async () => {
    if (isLoading) return;
    if (!isSignedIn) {
      Alert.alert('Sign In Required', 'Please sign in to start your free trial.');
      return;
    }

    setIsLoading(true);

    try {
      const token = await getToken({ template: 'backend-api' });
      if (!token) throw new Error('Authentication failed');

      const res = await fetch(`${API_URL}/api/v1/billing/create-checkout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        // The server resolves (plan_key, region) → provider product id. `region` is a
        // display hint only — the backend must verify it against the billing country.
        body: JSON.stringify({ plan_key: interval, region }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || 'Checkout failed');
      }

      const { url } = await res.json();
      await Linking.openURL(url);
      router.back();
    } catch (err: any) {
      console.error('Checkout error:', err);
      Alert.alert('Error', err.message || 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      {/* Close — always available: the paywall is skippable */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 20) + 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          style={({ pressed }) => ({
            width: 38,
            height: 38,
            borderRadius: 19,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? Lily2.surfacePressed : Lily2.surfaceButton,
          })}
        >
          <CloseIcon />
        </Pressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 26, paddingBottom: 8 }}
      >
        <Rise duration={600}>
          <Text style={{ fontFamily: LilyFonts.serif, fontSize: 36, lineHeight: 40, color: Lily2.text }}>
            Start your 3-day free trial to keep talking
          </Text>
        </Rise>
        <Rise duration={600} delay={80}>
          <Text style={{ fontSize: 14.5, lineHeight: 22, fontFamily: LilyFonts.sans, color: Lily2.textSecondary, marginTop: 10 }}>
            Unlimited conversations, voice, and daily reflections.
          </Text>
        </Rise>

        {/* Trial timeline */}
        <View style={{ marginTop: 30 }}>
          {TRIAL_STEPS.map((step, i) => (
            <Rise key={step.key} duration={550} delay={(i + 1) * 120}>
              <View style={{ flexDirection: 'row', gap: 16, paddingBottom: 24 }}>
                {i < TRIAL_STEPS.length - 1 && (
                  <View
                    style={{
                      position: 'absolute',
                      left: 17,
                      top: 38,
                      bottom: 2,
                      width: 1,
                      backgroundColor: Lily2.hairlineStrong,
                    }}
                  />
                )}
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: Lily2.surfaceButton,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.09)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 14, color: Lily2.text }}>{step.icon}</Text>
                </View>
                <View style={{ flex: 1, paddingTop: 3 }}>
                  <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
                    {step.title}
                  </Text>
                  <Text style={{ fontSize: 14, lineHeight: 22, fontFamily: LilyFonts.sans, color: Lily2.textSecondary, marginTop: 4 }}>
                    {step.body}
                  </Text>
                </View>
              </View>
            </Rise>
          ))}
        </View>
      </ScrollView>

      {/* Plan picker + CTA */}
      <View style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 16) + 6 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch' }}>
          <View style={{ flex: 1 }}>
            <PlanCard
              label="Monthly"
              price={labelFor('monthly')}
              unit="/month"
              selected={interval === 'monthly'}
              onPress={() => setInterval('monthly')}
            />
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            {yearlySaving > 0 && (
              <View
                style={{
                  position: 'absolute',
                  top: -11,
                  right: 10,
                  backgroundColor: Lily2.accent,
                  borderRadius: 100,
                  paddingVertical: 4,
                  paddingHorizontal: 9,
                  zIndex: 2,
                }}
              >
                <Text style={{ fontSize: 10.5, fontFamily: LilyFonts.sansBold, color: '#04170D', letterSpacing: 0.3 }}>
                  SAVE {yearlySaving}%
                </Text>
              </View>
            )}
            <PlanCard
              label="Yearly"
              price={labelFor('yearly')}
              unit="/year"
              selected={interval === 'yearly'}
              onPress={() => setInterval('yearly')}
            />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 }}>
          <CheckIcon />
          <Text style={{ fontSize: 14, fontFamily: LilyFonts.sans, color: Lily2.textChip }}>
            No payment due now
          </Text>
        </View>

        <Pressable
          onPress={handleStartTrial}
          disabled={isLoading}
          accessibilityRole="button"
          accessibilityLabel="Start my 3-day free trial"
          style={({ pressed }) => ({
            marginTop: 14,
            height: 56,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
            opacity: isLoading ? 0.7 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          {isLoading ? (
            <ActivityIndicator color={Lily2.ctaText} />
          ) : (
            <Text style={{ fontSize: 15.5, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
              Start my 3-day free trial
            </Text>
          )}
        </Pressable>

        <Text style={{ textAlign: 'center', fontSize: 12, lineHeight: 18, fontFamily: LilyFonts.sans, color: Lily2.textFaint, marginTop: 12 }}>
          {footerFor(interval)}
        </Text>
      </View>
    </View>
  );
}
