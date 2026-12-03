// "Before you go": shown when someone taps Cancel on their subscription.
// It asks why, offers the one thing that might actually help for that reason,
// and always leaves a clear "Continue to cancel" that opens Google Play —
// cancelling stays one extra tap away, never hidden (Play policy, and trust).
import { PillButton } from '@/components/space/ui';
import { Lily2, LilyFonts } from '@/constants/lily';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SUPPORT_EMAIL = 'skouzt3@gmail.com';
const PLAY_MANAGE_URL =
  'https://play.google.com/store/account/subscriptions?sku=lily_unlimited&package=com.aletheia.app';

type Reason = 'price' | 'unused' | 'better' | 'broken' | 'other';

const REASONS: { key: Reason; label: string }[] = [
  { key: 'price', label: 'It costs too much' },
  { key: 'unused', label: 'I’m not using it enough' },
  { key: 'better', label: 'I’m feeling better' },
  { key: 'broken', label: 'Something isn’t working' },
  { key: 'other', label: 'Something else' },
];

function emailUs(reason: Reason | null) {
  const label = REASONS.find((r) => r.key === reason)?.label ?? 'Not given';
  const subject = encodeURIComponent('Lily subscription');
  const body = encodeURIComponent(`Reason: ${label}\n\nTell us a little more:\n`);
  void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
}

export function BeforeYouGo({
  visible,
  onClose,
  monthly,
}: {
  visible: boolean;
  onClose: () => void;
  /** On a monthly plan, "too expensive" can be answered with yearly. */
  monthly: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<Reason | null>(null);

  const close = () => {
    setReason(null);
    onClose();
  };
  const continueToCancel = () => {
    close();
    void Linking.openURL(PLAY_MANAGE_URL);
  };

  const offer: { text: string; action?: { label: string; onPress: () => void } } | null =
    reason === 'price'
      ? monthly
        ? {
            text: 'Yearly works out much cheaper per month than monthly. You can switch in Google Play and keep everything.',
            action: { label: 'Switch to yearly', onPress: continueToCancel },
          }
        : { text: 'If the price is the problem, write to us. We read every message.', action: { label: 'Email us', onPress: () => emailUs(reason) } }
      : reason === 'unused'
        ? { text: 'Even a few minutes a week counts. Your conversations, summaries and insights stay here either way.' }
        : reason === 'better'
          ? { text: 'That’s really good to hear. Everything you shared stays here if you ever want to come back.' }
          : reason === 'broken'
            ? { text: 'Tell us what went wrong and we’ll fix it. We read every message.', action: { label: 'Email us', onPress: () => emailUs(reason) } }
            : reason === 'other'
              ? { text: 'We’d love to know what we could do better.', action: { label: 'Email us', onPress: () => emailUs(reason) } }
              : null;

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <Pressable onPress={close} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)' }} />
      <View
        style={{
          maxHeight: '88%',
          backgroundColor: '#0B0B0B',
          borderTopWidth: 1,
          borderColor: 'rgba(255,255,255,0.08)',
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
        }}
      >
        <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
          <View style={{ width: 38, height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.16)' }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: insets.bottom + 22 }}>
          <Text style={{ fontFamily: LilyFonts.serif, fontSize: 28, lineHeight: 32, color: Lily2.text }}>Before you go</Text>
          <Text style={{ fontFamily: LilyFonts.sans, fontSize: 14.5, lineHeight: 22, color: Lily2.textSecondary, marginTop: 8 }}>
            What’s making you want to cancel? It helps us make Lily better.
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            {REASONS.map((r) => {
              const on = reason === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setReason(r.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={{
                    height: 40,
                    paddingHorizontal: 15,
                    borderRadius: 100,
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: on ? Lily2.text : 'rgba(255,255,255,0.12)',
                    backgroundColor: on ? '#161616' : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: LilyFonts.sansMedium, fontSize: 13.5, color: on ? Lily2.text : Lily2.textChip }}>
                    {r.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {offer && (
            <View style={{ marginTop: 18, backgroundColor: '#141414', borderRadius: 20, padding: 16 }}>
              <Text style={{ fontFamily: LilyFonts.sans, fontSize: 14.5, lineHeight: 22, color: Lily2.text }}>{offer.text}</Text>
              {offer.action && (
                <Pressable onPress={offer.action.onPress} accessibilityRole="button" hitSlop={8} style={{ marginTop: 10, alignSelf: 'flex-start' }}>
                  <Text style={{ fontFamily: LilyFonts.sansSemi, fontSize: 14, color: Lily2.mint }}>{offer.action.label}</Text>
                </Pressable>
              )}
            </View>
          )}

          <PillButton label="Keep my plan" onPress={close} style={{ marginTop: 24 }} />
          <PillButton label="Continue to cancel" variant="outline" onPress={continueToCancel} style={{ marginTop: 10 }} />

          <Pressable onPress={() => emailUs(reason)} accessibilityRole="button" hitSlop={8} style={{ marginTop: 16, alignSelf: 'center' }}>
            <Text style={{ fontFamily: LilyFonts.sans, fontSize: 13, color: Lily2.textMuted }}>
              Questions? Write to us at {SUPPORT_EMAIL}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}
