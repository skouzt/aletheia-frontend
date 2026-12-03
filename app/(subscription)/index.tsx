import { BeforeYouGo } from '@/components/space/BeforeYouGo';
import { Caption, Card, Footnote, NavBar, PillButton, Rise } from '@/components/space/ui';
import { Lily2, LilyFonts } from '@/constants/lily';
import { useSubscription } from '@/hooks/useSubscription';
import { useAuth } from '@/lib/auth';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Purchases live in Google Play now; change / cancel happen there, not in-app. */
const PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

interface Payment {
  id: string;
  date: string | null;
  description: string;
  amount: string;
  status: string;
}

function TickIcon() {
  return (
    <Svg width={12} height={10} viewBox="0 0 12 10" fill="none">
      <Path
        d="M1 5.2l3.4 3.4L11 1.6"
        stroke={Lily2.textChip}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SubscriptionScreen() {
  const router = useRouter();
  const { getToken } = useAuth();
  const sub = useSubscription();

  const [payments, setPayments] = useState<Payment[]>([]);

  // Clerk returns a new getToken each render — never put it in a dep array.
  const getTokenRef = useRef(getToken);
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getTokenRef.current({ template: 'backend-api' });
        if (!token) return;
        const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/v1/billing/payments`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'ngrok-skip-browser-warning': 'true',
          },
        });
        if (!res.ok || cancelled) return;
        const data: { payments?: Payment[] } = await res.json();
        setPayments(data.payments ?? []);
      } catch {
        // History is informational — the screen stands without it.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openPlay = () => {
    void Linking.openURL(PLAY_SUBSCRIPTIONS_URL);
  };
  const [beforeYouGo, setBeforeYouGo] = useState(false);

  const hasPlan = sub.plan !== 'none';
  const isCancelled = sub.status === 'cancelled';
  // A lapsed customer never sees the free-trial offer again; the paywall handles it.
  const isReturning = !hasPlan && sub.everSubscribed;
  const canUpgrade = hasPlan && sub.plan === 'monthly' && !isCancelled;
  const canCancel = hasPlan && !isCancelled;
  const renewDate = formatDate(sub.nextBillingDate ?? sub.expiresAt ?? null);
  // Only what the API returned — no invented price.
  const price =
    sub.amount != null && sub.currency
      ? `${sub.currency === 'INR' ? '₹' : '$'}${sub.amount.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '';

  const detailRows: { label: string; value: string }[] = [
    {
      label: 'Plan',
      value: hasPlan ? `Lily Unlimited · ${sub.plan === 'yearly' ? 'Yearly' : 'Monthly'}` : 'None',
    },
    ...(renewDate
      ? [{ label: isCancelled ? 'Access until' : sub.isTrialing ? 'Trial ends' : 'Renews on', value: renewDate }]
      : []),
    {
      label: 'Status',
      value: sub.status === 'none' ? 'Not subscribed' : sub.status[0].toUpperCase() + sub.status.slice(1),
    },
  ];

  const statusLine = !hasPlan
    ? isReturning
      ? 'Your plan has ended. Pick one up again to keep talking to Lily.'
      : 'Start a plan to keep talking to Lily.'
    : isCancelled
      ? `Cancelled — you keep access until ${renewDate || 'the period ends'}`
      : renewDate
        ? `${sub.isTrialing ? 'Trial ends' : 'Next payment'} on ${renewDate}`
        : '';

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      <StatusBar style="light" />
      <NavBar title="Subscription" onBack={() => router.back()} />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 18, paddingBottom: 34 }}
      >
        <Rise>
          <Card radius={24} style={{ padding: 18, borderColor: 'rgba(255,255,255,0.09)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
                {hasPlan ? 'Lily Unlimited' : 'No active plan'}
              </Text>
              {hasPlan && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: 'rgba(63,191,127,0.10)',
                    borderRadius: 100,
                    paddingVertical: 3,
                    paddingHorizontal: 9,
                  }}
                >
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: Lily2.accent }} />
                  <Text
                    style={{
                      fontSize: 10.5,
                      letterSpacing: 0.4,
                      fontFamily: LilyFonts.sansSemi,
                      color: '#7FCFA3',
                    }}
                  >
                    {isCancelled ? 'ENDING' : sub.isTrialing ? 'TRIAL' : sub.status.toUpperCase()}
                  </Text>
                </View>
              )}
            </View>

            {!!price && (
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 10 }}>
                <Text
                  style={{ fontSize: 28, letterSpacing: -0.5, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}
                >
                  {price}
                </Text>
                {hasPlan && (
                  <Text style={{ fontSize: 13, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}>
                    / {sub.period ?? (sub.plan === 'yearly' ? 'year' : 'month')}
                  </Text>
                )}
              </View>
            )}

            {!!statusLine && (
              <Text
                style={{
                  fontSize: 13,
                  lineHeight: 19,
                  fontFamily: LilyFonts.sans,
                  color: Lily2.textSecondary,
                  marginTop: 4,
                }}
              >
                {statusLine}
              </Text>
            )}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              {(!hasPlan || isCancelled) && (
                <PillButton
                  label={isCancelled || isReturning ? 'Resubscribe' : 'Choose a plan'}
                  onPress={() => router.push('/paywall')}
                  style={{ flex: 1 }}
                />
              )}
              {canUpgrade && (
                <PillButton label="Change plan" onPress={openPlay} style={{ flex: 1 }} />
              )}
              {canCancel && (
                <PillButton label="Cancel" variant="outline" onPress={() => setBeforeYouGo(true)} style={{ flex: 1 }} />
              )}
            </View>
          </Card>
        </Rise>

        <Caption>Details</Caption>
        <Card style={{ overflow: 'hidden' }}>
          {detailRows.map((r, i) => (
            <View
              key={r.label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: 'rgba(255,255,255,0.05)',
              }}
            >
              <Text style={{ flex: 1, fontSize: 14, fontFamily: LilyFonts.sans, color: Lily2.textSecondary }}>
                {r.label}
              </Text>
              <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansMedium, color: Lily2.text }}>
                {r.value}
              </Text>
            </View>
          ))}
        </Card>

        {payments.length > 0 && (
          <>
            <Caption>Payment history</Caption>
            <Card style={{ overflow: 'hidden' }}>
              {payments.map((p, i) => (
                <Rise
                  key={p.id || i}
                  delay={Math.min(i, 6) * 60}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: 'rgba(255,255,255,0.05)',
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: '#1A1A1A',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <TickIcon />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansMedium, color: Lily2.text }}>
                      {p.description}
                    </Text>
                    <Text style={{ fontSize: 12, fontFamily: LilyFonts.sans, color: Lily2.textFaint, marginTop: 2 }}>
                      {[formatDate(p.date), p.status].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
                    {p.amount}
                  </Text>
                </Rise>
              ))}
            </Card>
          </>
        )}

        <Footnote>
          {!hasPlan
            ? 'Receipts are emailed after each payment.'
            : isCancelled
              ? 'Your plan will not renew. Resubscribe any time to keep going.'
              : `Plans are managed in Google Play. Cancelling keeps access until ${renewDate || 'the end of the period'}.`}
        </Footnote>
      </ScrollView>
      <BeforeYouGo visible={beforeYouGo} onClose={() => setBeforeYouGo(false)} monthly={sub.plan === 'monthly'} />
    </View>
  );
}
