import { Lily2, LilyFonts } from '@/constants/lily';
import {
  CARD_BG,
  Chevron,
  DANGER,
  DisplayTitle,
  Rise,
  Switch,
  useMenuClearance,
} from '@/components/space/ui';
import { useSubscription } from '@/hooks/useSubscription';
import { usePersonalization } from '@/hooks/usePersonalization';
import { clearCache } from '@/state/personalization';
import { useAuth, useUser } from '@/lib/auth';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import {
  fetchPreferences,
  getExistingPushToken,
  getPushToken,
  registerDevice,
  setPreferences,
  unregisterDevice,
} from '@/services/pushNotifications';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

/** Falls back only if expoConfig is somehow unavailable; app.json is the source. */
const APP_VERSION = Constants.expoConfig?.version ?? '';

const TINTS = {
  lav: '#ACA6E0',
  rose: '#E0A3A0',
  amber: '#E3BC7E',
  sky: '#8FB8D8',
  sage: '#8FBF9F',
  coral: '#E8907E',
} as const;

function tileBg(name: keyof typeof TINTS) {
  const n = parseInt(TINTS[name].slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},0.16)`;
}

type Row = {
  icon: string;
  tint: keyof typeof TINTS;
  label: string;
  sub?: string;
  value?: string;
  onPress?: () => void;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
};

function SettingsRow({ row }: { row: Row }) {
  const { toggle } = row;
  return (
    <Pressable
      onPress={toggle ? () => toggle.onChange(!toggle.value) : row.onPress}
      disabled={!toggle && !row.onPress}
      accessibilityRole={toggle ? undefined : 'button'}
      accessibilityLabel={row.label}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 46,
        paddingVertical: 10,
        paddingLeft: 10,
        paddingRight: 14,
        backgroundColor: pressed ? Lily2.surfaceRaised : CARD_BG,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 14,
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 10,
          backgroundColor: tileBg(row.tint),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 15 }}>{row.icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14.5, fontFamily: LilyFonts.sans, color: Lily2.text }}>
          {row.label}
        </Text>
        {!!row.sub && (
          <Text
            style={{
              fontSize: 11.5,
              lineHeight: 15.5,
              fontFamily: LilyFonts.sans,
              color: Lily2.textFaint,
              marginTop: 2,
            }}
          >
            {row.sub}
          </Text>
        )}
      </View>
      {toggle ? (
        <Switch value={toggle.value} onChange={toggle.onChange} label={row.label} />
      ) : (
        <>
          {!!row.value && (
            <Text style={{ fontSize: 12, fontFamily: LilyFonts.sans, color: Lily2.textFaint }}>
              {row.value}
            </Text>
          )}
          {!!row.onPress && <Chevron />}
        </>
      )}
    </Pressable>
  );
}


export default function SettingsScreen() {
  const { userId, getToken, signOut } = useAuth();
  const router = useRouter();
  const { user } = useUser();
  const topPad = useMenuClearance();
  const initial = (user?.firstName || user?.primaryEmailAddress?.emailAddress || 'Y').trim().charAt(0).toUpperCase() || 'Y';
  const { plan, status, isTrialing, loading: subLoading } = useSubscription();

  // Server-backed so the tone is right even on a device that has never opened the
  // Personalization screen. No refetch on focus: that screen publishes into the
  // shared store when it saves, so this updates without another round-trip.
  const { personalization } = usePersonalization();
  const tone = personalization.tone;

  // Blank while loading rather than defaulting to "Not subscribed" — the hook starts
  // at status 'none', so a paying customer would otherwise see that flash first.
  const subscriptionValue = subLoading
    ? ''
    : isTrialing
      ? 'Free trial'
      : status === 'active'
        ? plan === 'yearly'
          ? 'Yearly'
          : 'Monthly'
        : status === 'cancelled'
          ? 'Ending soon'
          : status === 'past_due'
            ? 'Payment issue'
            : 'Not subscribed';

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);

  // Clerk hands back a new getToken identity on every render, so it must not sit
  // in a dependency array.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  // The toggle reflects the server, not this screen's memory. Before, it lived
  // in useState alone: a user turned notifications on, navigated away, came
  // back and found it off, while nothing had ever been recorded anywhere.
  useEffect(() => {
    let cancelled = false;
    fetchPreferences(getTokenRef.current)
      .then((prefs) => {
        if (!cancelled) setNotificationsEnabled(prefs.enabled);
      })
      .catch(() => {
        // Leave it off rather than showing a state we could not confirm.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [frequency, setFrequency] = useState<'Daily' | 'Weekdays'>('Daily');

  const handleToggleNotifications = async (value: boolean) => {
    if (savingNotifications) return;
    setSavingNotifications(true);

    // Optimistic: the switch should move under the thumb, not after a round trip.
    setNotificationsEnabled(value);

    try {
      if (value) {
        // Permission and registration in one step — turning the toggle on is
        // meaningless unless this device is actually addressable afterwards.
        const pushToken = await getPushToken();
        if (!pushToken) {
          setNotificationsEnabled(false);
          Alert.alert(
            'Notifications are off',
            'Enable notifications for Lily in your device settings to hear from her.',
          );
          return;
        }
        await registerDevice(getTokenRef.current, pushToken);
      }

      const prefs = await setPreferences(getTokenRef.current, value);
      setNotificationsEnabled(prefs.enabled);
    } catch {
      // Put the switch back where it was; nothing was saved.
      setNotificationsEnabled(!value);
      Alert.alert('Could not save', 'Please try again in a moment.');
    } finally {
      setSavingNotifications(false);
    }
  };

  const handleSignOut = async () => {
    try {
      // Cleared before signOut, while the user id is still available. The cache is
      // already per-user so this is not a correctness fix — it is not leaving a
      // copy of someone's private note on a device they just signed out of.
      if (userId) await clearCache(userId);

      // Detach this device for the same reason. Left registered, Lily would keep
      // pushing to a phone whose owner signed out — messages landing on a lock
      // screen that is no longer theirs. Best effort: a failure here must not
      // trap someone in a session they are trying to leave.
      try {
        // Deliberately the non-prompting variant: asking someone to allow
        // notifications while they are signing out would be absurd.
        const pushToken = await getExistingPushToken();
        if (pushToken) await unregisterDevice(getTokenRef.current, pushToken);
      } catch {
        // Sign out anyway.
      }

      await signOut();
      Linking.openURL(Linking.createURL('/'));
    } catch (err) {
      console.error(JSON.stringify(err, null, 2));
    }
  };


  const groups: { title: string; rows: Row[] }[] = [
    {
      title: 'Account',
      rows: [
        { icon: '👤', tint: 'lav', label: 'Your Profile', onPress: () => router.push('/(profile)') },
        // Not in the design's Settings, but this is the only in-app entry to it besides
        // the menu, and it carries the live tone.
        {
          icon: '🌸',
          tint: 'rose',
          label: 'Personalization',
          value: tone,
          onPress: () => router.push('/(personalization)'),
        },
        {
          icon: '💳',
          tint: 'amber',
          label: 'Subscription',
          value: subscriptionValue,
          onPress: () => router.push('/(subscription)'),
        },
        // Design row "Sessions & Usage" opens the Days screen.
        { icon: '⏳', tint: 'sky', label: 'Sessions & Usage', onPress: () => router.push('/summary') },
      ],
    },
    {
      title: 'Privacy',
      rows: [
        { icon: '📄', tint: 'sage', label: 'Data Privacy Policy', onPress: () => router.push('/(privacy)') },
        { icon: '⚙️', tint: 'sky', label: 'Manage Your Data', onPress: () => router.push('/(managedata)') },
      ],
    },
    {
      title: 'Notifications',
      rows: [
        {
          icon: '🔔',
          tint: 'coral',
          label: 'Enable Notifications',
          sub: 'Adjust your daily check-in reminders',
          toggle: { value: notificationsEnabled, onChange: handleToggleNotifications },
        },
        {
          icon: '🕐',
          tint: 'amber',
          label: 'Frequency',
          value: frequency,
          onPress: notificationsEnabled
            ? () => setFrequency((f) => (f === 'Daily' ? 'Weekdays' : 'Daily'))
            : undefined,
        },
      ],
    },
    {
      title: 'Help & Support',
      rows: [
        { icon: '❓', tint: 'lav', label: 'Help Center', onPress: () => router.push('/(support)') },
        {
          icon: '✉️',
          tint: 'sky',
          label: 'Contact Support',
          onPress: () => Linking.openURL('mailto:skouzt3@gmail.com'),
        },
        { icon: '🤍', tint: 'rose', label: 'Safety Resources', onPress: () => router.push('/(support)') },
      ],
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: topPad, paddingHorizontal: 18, paddingBottom: 46 }}
      >
        <Rise style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingHorizontal: 2 }}>
          <View style={{ flex: 1 }}>
            <DisplayTitle>Settings</DisplayTitle>
          </View>
          <Pressable
            onPress={() => router.push('/(profile)')}
            accessibilityRole="button"
            accessibilityLabel="Your profile"
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: '#2A2440',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {/* Google profile photo; the initial shows until it loads, or if
                there is none or it fails. */}
            <Text style={{ fontFamily: LilyFonts.serif, fontSize: 24, color: '#CFC9F2' }}>
              {initial}
            </Text>
            {user?.imageUrl ? (
              <Image
                source={{ uri: user.imageUrl }}
                style={{ position: 'absolute', width: 52, height: 52 }}
                contentFit="cover"
                transition={200}
                cachePolicy="disk"
                accessible={false}
              />
            ) : null}
          </Pressable>
        </Rise>

        {groups.map((g, gi) => (
          <Rise key={g.title} delay={gi * 70} style={{ marginTop: 22 }}>
            <Text
              style={{
                fontSize: 14,
                fontFamily: LilyFonts.sansBold,
                color: Lily2.text,
                paddingHorizontal: 2,
                paddingBottom: 10,
              }}
            >
              {g.title}
            </Text>
            <View style={{ gap: 10 }}>
              {g.rows.map((r) => (
                <SettingsRow key={r.label} row={r} />
              ))}
            </View>
          </Rise>
        ))}

        <Pressable
          onPress={handleSignOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={({ pressed }) => ({
            marginTop: 24,
            backgroundColor: pressed ? Lily2.surfaceRaised : CARD_BG,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.07)',
            borderRadius: 22,
            padding: 16,
            alignItems: 'center',
          })}
        >
          <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: DANGER }}>Sign out</Text>
        </Pressable>
        <Text
          style={{
            textAlign: 'center',
            fontSize: 11.5,
            fontFamily: LilyFonts.sans,
            color: '#52524F',
            paddingTop: 18,
          }}
        >
          {`Lily${APP_VERSION ? ` ${APP_VERSION}` : ''} · Made to listen`}
        </Text>
      </ScrollView>
    </View>
  );
}
