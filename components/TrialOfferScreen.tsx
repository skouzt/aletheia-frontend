import { Rise } from '@/components/entry/parts';
import { Lily2, LilyFonts } from '@/constants/lily';
import { BillingInterval } from '@/constants/billing';
import { usePlayBilling } from '@/hooks/usePlayBilling';
import { useAuth } from '@/lib/auth';
import { useSubscription } from '@/hooks/useSubscription';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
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
    title: 'Reminder',
    body: 'We’ll send a gentle note that your trial is ending soon.',
  },
  {
    key: 'billing',
    icon: '✦',
    title: 'Billing starts',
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
  loading,
}: {
  label: string;
  price: string;
  loading?: boolean;
  unit: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={price ? `${label}, ${price}${unit}` : label}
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
      {loading ? (
        <View style={{ width: 70, height: 18, borderRadius: 6, marginTop: 5, backgroundColor: Lily2.surfaceButton }} />
      ) : (
        <Text style={{ fontSize: 18, fontFamily: LilyFonts.sansSemi, color: Lily2.text, marginTop: 5 }}>
          {price || '—'}
          {!!price && (
            <Text style={{ fontSize: 12.5, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}>
              {unit}
            </Text>
          )}
        </Text>
      )}
    </Pressable>
  );
}

export default function TrialOfferScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refresh, canStartSession, unknown: planUnknown, loading: subLoading } = useSubscription();
  const { signOut } = useAuth();
  // No plan and no trial = no way into chat, so no way out of the paywall
  // except buying, restoring, or signing out.
  const required = !subLoading && !canStartSession && !planUnknown;
  // Android back must not slip past a required paywall into chat.
  useEffect(() => {
    if (!required) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [required]);
  const { plans, yearlySaving, loading, unavailable, purchasing, message, buy, restore } = usePlayBilling(
    async () => {
      await refresh();
      router.replace('/(chat)');
    },
  );

  const [interval, setInterval] = useState<BillingInterval>('yearly');
  const plan = plans[interval];
  const trialDays = plan?.trialDays ?? null;
  const unit = interval === 'yearly' ? 'year' : 'month';
  const ctaLabel = trialDays ? `Start my ${trialDays}-day free trial` : 'Subscribe';
  const footer = plan
    ? `${trialDays ? `Free for ${trialDays} days, then ` : ''}${plan.price}/${unit}. Cancel anytime in Google Play.`
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      {/* Close only for people who can already chat (e.g. browsing plans from
          the menu). Without a plan or trial the paywall is the way in. */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 20) + 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(chat)'))}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          disabled={required}
          style={({ pressed }) => ({
            width: 38,
            height: 38,
            borderRadius: 19,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? Lily2.surfacePressed : Lily2.surfaceButton,
            opacity: required ? 0 : 1,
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
            {trialDays ? `Start your ${trialDays}-day free trial to keep talking` : 'Subscribe to keep talking'}
          </Text>
        </Rise>
        <Rise duration={600} delay={80}>
          <Text style={{ fontSize: 14.5, lineHeight: 22, fontFamily: LilyFonts.sans, color: Lily2.textSecondary, marginTop: 10 }}>
            Unlimited conversations, voice, and daily reflections.
          </Text>
        </Rise>

        {/* Trial timeline */}
        <View style={{ marginTop: 30 }}>
          {(trialDays ? TRIAL_STEPS : []).map((step, i) => (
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
                    {step.key === 'reminder' ? `Day ${Math.max(1, trialDays! - 2)} · ` : step.key === 'billing' ? `Day ${trialDays} · ` : ''}{step.title}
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
              price={plans.monthly?.price ?? ''}
              loading={loading}
              unit="/month"
              selected={interval === 'monthly'}
              onPress={() => setInterval('monthly')}
            />
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            {!loading && yearlySaving > 0 && (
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
              price={plans.yearly?.price ?? ''}
              loading={loading}
              unit="/year"
              selected={interval === 'yearly'}
              onPress={() => setInterval('yearly')}
            />
          </View>
        </View>

        {message && (
          <Text accessibilityRole="alert" style={{ textAlign: 'center', fontSize: 13, fontFamily: LilyFonts.sans, color: Lily2.textSecondary, marginTop: 14 }}>
            {message}
          </Text>
        )}

        {trialDays ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 }}>
          <CheckIcon />
          <Text style={{ fontSize: 14, fontFamily: LilyFonts.sans, color: Lily2.textChip }}>
            No payment due now
          </Text>
        </View>
        ) : null}

        <Pressable
          onPress={() => buy(interval)}
          disabled={purchasing || !plan}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          style={({ pressed }) => ({
            marginTop: 14,
            height: 56,
            borderRadius: 100,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
            opacity: purchasing || !plan ? 0.7 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          {purchasing ? (
            <ActivityIndicator color={Lily2.ctaText} />
          ) : (
            <Text style={{ fontSize: 15.5, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
              {ctaLabel}
            </Text>
          )}
        </Pressable>

        <Text style={{ textAlign: 'center', fontSize: 12, lineHeight: 18, fontFamily: LilyFonts.sans, color: Lily2.textFaint, marginTop: 12 }}>
          {unavailable ? 'Plans aren’t available right now. Please try again later.' : footer}
        </Text>

        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 6 }}>
          <Pressable onPress={restore} disabled={purchasing} accessibilityRole="button" hitSlop={10} style={{ paddingVertical: 8, paddingHorizontal: 4 }}>
            <Text style={{ fontSize: 12.5, fontFamily: LilyFonts.sansMedium, color: Lily2.textSecondary }}>Restore purchase</Text>
          </Pressable>
          {required && (
            <>
              <Text style={{ fontSize: 12.5, color: Lily2.textGhost }}>·</Text>
              <Pressable
                onPress={async () => {
                  await signOut();
                  router.replace('/(auth)/auth');
                }}
                accessibilityRole="button"
                hitSlop={10}
                style={{ paddingVertical: 8, paddingHorizontal: 4 }}
              >
                <Text style={{ fontSize: 12.5, fontFamily: LilyFonts.sansMedium, color: Lily2.textSecondary }}>Sign out</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}
