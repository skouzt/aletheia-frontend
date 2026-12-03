import { Haze } from "@/components/chat/Haze";
import { DictationBar } from "@/components/lily/DictationBar";
import { Lily2, LilyFonts } from "@/constants/lily";
import { useDictation } from "@/hooks/useDictation";
import {
  ChatError,
  ChatMessage,
  OPENING_THREAD,
  closeSession,
  fetchHistory,
  formatTime,
  sendMessage,
} from "@/services/lilyChat";
import { markSummariesStale } from "@/state/summariesFreshness";
import { useAuth } from "@/lib/auth";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { LilyMenu } from "./LilyMenu";

const EASE = Easing.bezier(0.22, 0.9, 0.3, 1);
/** `tint()` colours from the design. */
const STARTERS = [
  { label: "Something’s on my mind", dot: "#ACA6E0" },
  { label: "Help me untangle a feeling", dot: "#E0A3A0" },
  { label: "I just need to vent", dot: "#E3BC7E" },
] as const;

/* ── Icons ─────────────────────────────────────────────────────────────────── */

function ImageIcon() {
  return (
    <Svg
      width={19}
      height={19}
      viewBox="0 0 24 24"
      fill="none"
      style={{ transform: [{ rotate: "-10deg" }] }}
    >
      <Rect
        x={3}
        y={4.5}
        width={18}
        height={15}
        rx={3.5}
        stroke="#B5B5B1"
        strokeWidth={1.7}
      />
      <Circle cx={8.6} cy={10} r={1.6} stroke="#B5B5B1" strokeWidth={1.7} />
      <Path
        d="M3.6 16.6l4.6-4.2a2 2 0 0 1 2.7 0l3.5 3.2m0 0l2-1.8a2 2 0 0 1 2.7 0l1.4 1.3"
        stroke="#B5B5B1"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function MicIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Rect
        x={9}
        y={2.5}
        width={6}
        height={12}
        rx={3}
        stroke={Lily2.text}
        strokeWidth={1.7}
      />
      <Path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke={Lily2.text}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function NewChatIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"
        stroke="#EDEDEA"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CloseIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6l12 12M18 6L6 18"
        stroke={Lily2.text}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SendIcon() {
  return (
    // Paper plane, not an arrow.
    <Svg
      width={17}
      height={17}
      viewBox="0 0 24 24"
      fill="none"
      style={{ marginLeft: -1, marginTop: 1 }}
    >
      <Path
        d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"
        stroke={Lily2.ctaText}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="m21.854 2.147-10.94 10.939"
        stroke={Lily2.ctaText}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/* ── Motion bits ───────────────────────────────────────────────────────────── */

/** The green dot — design `lBreathe`. */
function BreathingDot({ size, period }: { size: number; period: number }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.value = withRepeat(
      withTiming(1, {
        duration: period / 2,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );
  }, [period, reduce, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.85 + t.value * 0.15,
    transform: [{ scale: 1 + t.value * 0.35 }],
  }));
  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: Lily2.accent,
        },
        style,
      ]}
    />
  );
}

/** Design `lDot`: 1.3s, translateY 0→-3→0 and opacity .3→1→.3 at 30%. */
function TypingDot({ delay }: { delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 390, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 390, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 520 }),
        ),
        -1,
      ),
    );
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.3 + t.value * 0.7,
    transform: [{ translateY: -3 * t.value }],
  }));
  return (
    <Animated.View
      style={[
        {
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: Lily2.accent,
        },
        style,
      ]}
    />
  );
}

/* ── Messages ──────────────────────────────────────────────────────────────── */

const TEXT_STYLE = { fontFamily: LilyFonts.sans, color: Lily2.text } as const;

function LilyMessage({
  message,
  reveal,
  onRevealDone,
}: {
  message: ChatMessage;
  reveal: boolean;
  onRevealDone: () => void;
}) {
  const reduce = useReducedMotion();
  const total = message.text.length;
  const [n, setN] = useState(reveal && !reduce ? 0 : total);

  useEffect(() => {
    if (!reveal || reduce) return;
    // Was +2 chars every 22ms: ~45 re-renders a second of a growing Text, which
    // starved the JS thread and made every other animation stutter. Now ~20
    // updates a second, in steps sized so any reply finishes in about 2.5s.
    const step = Math.max(3, Math.ceil(total / 50));
    const id = setInterval(() => {
      setN((v) => {
        if (v + step >= total) clearInterval(id);
        return Math.min(total, v + step);
      });
    }, 50);
    return () => clearInterval(id);
  }, [reveal, reduce, total]);

  const revealing = reveal && n < total;
  useEffect(() => {
    if (reveal && n >= total) onRevealDone();
  }, [reveal, n, total, onRevealDone]);

  return (
    <Animated.View
      entering={FadeInDown.duration(450).easing(EASE)}
      style={{ alignItems: "flex-start", paddingRight: 28 }}
    >
      <Text
        style={{
          fontFamily: LilyFonts.serif,
          color: "#EDEDEA",
          fontSize: 21,
          lineHeight: 30,
          letterSpacing: 0.05,
        }}
      >
        {message.text.slice(0, n)}
        {revealing && (
          <View style={{ marginLeft: 5 }}>
            <BreathingDot size={6} period={1000} />
          </View>
        )}
      </Text>
    </Animated.View>
  );
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(400).easing(EASE)}
      style={{ alignItems: "flex-end", gap: 6, paddingLeft: 44 }}
    >
      {!!message.imageUri && (
        <Image
          source={{ uri: message.imageUri }}
          contentFit="cover"
          style={{
            width: "70%",
            aspectRatio: 1,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.07)",
            backgroundColor: Lily2.surface,
          }}
        />
      )}
      {!!message.text && (
        <View
          style={{
            backgroundColor: "#1A1A1A",
            borderRadius: 22,
            borderBottomRightRadius: 6,
            paddingVertical: 11,
            paddingHorizontal: 16,
          }}
        >
          <Text
            style={[
              TEXT_STYLE,
              { fontSize: 15, lineHeight: 23, color: "#DADAD6" },
            ]}
          >
            {message.text}
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

/* ── Screen ────────────────────────────────────────────────────────────────── */

export default function LilyChatScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  const { getToken, userId } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(OPENING_THREAD);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const clearReveal = useCallback(() => setRevealId(null), []);

  const canSend = !!draft.trim() || !!attachment;
  const busy = typing || revealId !== null;
  /** A fresh thread shows the starters above the composer. */
  const isEmpty = messages.length <= 1 && !typing && !draft;

  const bottomInset = Math.max(insets.bottom, 6);

  // Design: the bar is 86% wide at rest and opens to full width on focus/draft/dictation.
  const barPct = useSharedValue(86);
  const barStyle = useAnimatedStyle(() => ({ width: `${barPct.value}%` }));

  // Two sources, because neither is sufficient alone.
  //
  // `useAnimatedKeyboard` measures correctly: under Android edge-to-edge the
  // window does not resize, and its height accounts for the navigation-bar inset
  // that `endCoordinates.height` leaves out. Read that value directly and the
  // composer lands exactly above the keyboard.
  //
  // What it cannot do is forget. This screen is a stack route, so navigating away
  // leaves it mounted with the last height still in the shared value; on return
  // that height is still subtracted from a full-height column and the composer
  // sits marooned mid-screen. The hook is read-only, so nothing here can clear it.
  //
  // Hence the flag: the measurement comes from the hook, but it is only applied
  // while we know the keyboard is genuinely open — and leaving the screen clears
  // that flag outright, whether or not a hide event ever arrives.
  const keyboard = useAnimatedKeyboard();
  const keyboardOpen = useSharedValue(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      keyboardOpen.value = 1;
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboardOpen.value = 0;
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboardOpen]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        keyboardOpen.value = 0;
        inputRef.current?.blur();
        Keyboard.dismiss();
      };
    }, [keyboardOpen]),
  );

  const contentStyle = useAnimatedStyle(() => ({
    paddingBottom:
      keyboardOpen.value === 1
        ? Math.max(keyboard.height.value, bottomInset)
        : bottomInset,
  }));

  // Android's back button hides the keyboard without blurring the input; blur by hand.
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidHide", () => {
      inputRef.current?.blur();
    });
    return () => sub.remove();
  }, []);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() =>
      scrollRef.current?.scrollToEnd({ animated: true }),
    );
  }, []);

  useEffect(scrollToEnd, [messages, typing, scrollToEnd]);

  // Clerk hands back a NEW getToken identity on every render, so it must never sit
  // in a dependency array — doing so re-fires this effect on each re-render, and a
  // failure that triggers a re-render becomes an infinite fetch loop.
  const getTokenRef = useRef(getToken);
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  // Dictation writes into the draft for review — it never sends on its own. A
  // misheard sentence posted to Lily unread would be worse than no dictation.
  const draftBeforeDictation = useRef("");
  const dictation = useDictation(
    useCallback((text: string) => {
      const prefix = draftBeforeDictation.current;
      setDraft(prefix ? `${prefix} ${text}` : text);
    }, []),
    useCallback((opts: { template: string }) => getTokenRef.current(opts), []),
  );

  const loadHistory = useCallback(async () => {
    try {
      const page = await fetchHistory(getTokenRef.current, { limit: 50 });
      if (page.messages.length) setMessages(page.messages);
      setHistoryError(null);
      return true;
    } catch (e) {
      // Surface the problem instead of redirecting: a redirect here re-mounts the
      // screen, which retries, which redirects again.
      setHistoryError(
        e instanceof ChatError && e.code === "auth"
          ? "Couldn’t verify your session."
          : "Couldn't load your conversation.",
      );
      return false;
    }
  }, []);

  // Pull the existing conversation on mount. An empty history keeps the static
  // greeting, which is client-side only — sending is what starts a session.
  //
  // Clerk tokens are short-lived, so the very first load can land with a stale one.
  // A single delayed retry covers that without a redirect loop.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await loadHistory();
      if (ok || cancelled) return;
      await new Promise((r) => setTimeout(r, 1500));
      if (!cancelled) await loadHistory();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadHistory]);

  const handlePickImage = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photos access needed",
        "Allow photo access in Settings to share an image with Lily.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]) {
      setAttachment(result.assets[0].uri);
    }
  }, []);

  const handleSend = useCallback(async () => {
    const text = draft.trim();
    const imageUri = attachment ?? undefined;
    if ((!text && !imageUri) || typing) return;

    const outgoing: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text,
      imageUri,
      time: formatTime(),
    };

    setMessages((prev) => [...prev, outgoing]);
    setDraft("");
    setAttachment(null);
    setTyping(true);

    try {
      const { userMessage, reply } = await sendMessage(
        getTokenRef.current,
        text,
      );
      // Swap the optimistic bubble for the persisted one so ids/timestamps are real.
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== outgoing.id),
        userMessage,
        reply,
      ]);
      setRevealId(reply.id);
      // Sending proves the token is good, so a banner from a failed mount-time load
      // is now stale. Backfill the thread we couldn't fetch earlier.
      if (historyError) {
        setHistoryError(null);
        loadHistory();
      }
    } catch (e) {
      if (e instanceof ChatError && e.code === "no_subscription") {
        setMessages((prev) => prev.filter((m) => m.id !== outgoing.id));
        setDraft(text);
        router.push("/paywall");
        return;
      }
      if (e instanceof ChatError && e.code === "auth") {
        setHistoryError("Couldn’t verify your session.");
        setMessages((prev) => prev.filter((m) => m.id !== outgoing.id));
        setDraft(text);
        return;
      }
      // Mark the user's own message as failed rather than inventing a reply from
      // Lily — a fabricated apology in her voice is worse than a visible failure.
      setMessages((prev) =>
        prev.map((m) => (m.id === outgoing.id ? { ...m, failed: true } : m)),
      );
    } finally {
      setTyping(false);
    }
  }, [attachment, draft, typing, router, historyError, loadHistory]);

  /** Clears the thread to the starter prompts rather than replaying Lily's opener. */
  // Ends the conversation server-side so its summary is written now rather than
  // after the idle timer. Clearing only local state used to look like it worked until
  // a reload pulled the old thread straight back.
  const handleNewConversation = useCallback(async () => {
    setMessages(OPENING_THREAD);
    setRevealId(null);
    setDraft("");
    setTyping(false);
    setHistoryError(null);
    try {
      await closeSession(getTokenRef.current);
      // The reaper summarises this conversation shortly after; Summaries must not
      // keep serving a cache that predates it.
      markSummariesStale(userId);
    } catch {
      // The idle timer closes it anyway; nothing to undo on screen.
    }
  }, [userId]);
  const wide = focused || !!draft || dictation.state !== "idle";
  useEffect(() => {
    barPct.value = withTiming(wide ? 100 : 86, { duration: 350, easing: EASE });
  }, [wide, barPct]);
  const headerTop = Math.max(insets.top, 16) + 12;

  const roundBtn = (pressed: boolean) => ({
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: pressed ? "rgba(255,255,255,0.06)" : "transparent",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  });

  return (
    <View
      style={{ flex: 1, backgroundColor: Lily2.ground, overflow: "hidden" }}
    >
      <Haze />

      {/* The keyboard offset is applied by hand. Under Android edge-to-edge the window
          does not resize, so `KeyboardAvoidingView` either buried the composer (no
          behavior) or failed to unwind its padding on dismiss (behavior="padding").
          See `keyboardOpen` above for why the hook's height is gated rather than
          applied directly. */}
      <Animated.View style={[{ flex: 1 }, contentStyle]}>
        <View
          style={{
            paddingTop: headerTop,
            paddingHorizontal: 14,
            paddingBottom: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            hitSlop={4}
            style={({ pressed }) => [
              roundBtn(pressed),
              { gap: 5, transform: [{ scale: pressed ? 0.92 : 1 }] },
            ]}
          >
            <View
              style={{
                width: 16,
                height: 1.6,
                borderRadius: 2,
                backgroundColor: "#EDEDEA",
              }}
            />
            <View
              style={{
                width: 10,
                height: 1.6,
                borderRadius: 2,
                backgroundColor: "#EDEDEA",
                marginRight: 6,
              }}
            />
          </Pressable>

          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Text
              style={{
                fontFamily: LilyFonts.serif,
                fontSize: 22,
                lineHeight: 26,
                color: Lily2.text,
              }}
            >
              Lily
            </Text>
            {busy && <BreathingDot size={5} period={1200} />}
          </View>

          <Pressable
            onPress={handleNewConversation}
            accessibilityRole="button"
            accessibilityLabel="New conversation"
            hitSlop={4}
            style={({ pressed }) => [
              roundBtn(pressed),
              { transform: [{ scale: pressed ? 0.92 : 1 }] },
            ]}
          >
            <NewChatIcon />
          </Pressable>
        </View>

        {isEmpty ? (
          <View style={{ flex: 1 }} />
        ) : (
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingTop: 4,
              paddingHorizontal: 20,
              paddingBottom: 18,
              gap: 22,
            }}
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            {messages.map((m) =>
              m.role === "lily" ? (
                <LilyMessage
                  key={m.id}
                  message={m}
                  reveal={m.id === revealId}
                  onRevealDone={clearReveal}
                />
              ) : (
                <UserMessage key={m.id} message={m} />
              ),
            )}

            {typing && (
              <Animated.View
                entering={FadeIn.duration(300)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  height: 28,
                }}
              >
                <TypingDot delay={0} />
                <TypingDot delay={160} />
                <TypingDot delay={320} />
              </Animated.View>
            )}

            {!!historyError && (
              <View
                style={{
                  alignSelf: "center",
                  marginTop: 12,
                  paddingVertical: 9,
                  paddingHorizontal: 14,
                  borderRadius: 100,
                  backgroundColor: Lily2.surfaceRaised,
                  borderWidth: 1,
                  borderColor: Lily2.hairline,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontFamily: LilyFonts.sans,
                    color: Lily2.textMuted,
                    textAlign: "center",
                  }}
                >
                  {historyError}
                </Text>
              </View>
            )}
          </ScrollView>
        )}

        {/* Starters: stacked above the composer on a fresh thread; they fill
            the draft rather than sending (design `pick`). */}
        {isEmpty && dictation.state === "idle" && (
          <View
            style={{
              paddingHorizontal: 20,
              paddingBottom: 18,
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            {STARTERS.map(({ label, dot }, i) => (
              <Animated.View
                key={label}
                entering={FadeInDown.duration(450)
                  .delay(150 + i * 80)
                  .easing(EASE)}
              >
                <Pressable
                  onPress={() => {
                    setDraft(label);
                    inputRef.current?.focus();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    height: 38,
                    paddingHorizontal: 15,
                    borderRadius: 100,
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.1)",
                    backgroundColor: pressed
                      ? "rgba(255,255,255,0.05)"
                      : "transparent",
                  })}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: dot,
                    }}
                  />
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontFamily: LilyFonts.sans,
                      color: "#CFCFCC",
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        )}

        {/* Composer: one pill — photo · text · mic, and the mic becomes Send
            once there is something to send. */}
        <View
          style={{
            paddingHorizontal: 12,
            paddingTop: 6,
            paddingBottom: 14,
            alignItems: "center",
          }}
        >
          <Animated.View style={[{ alignSelf: "center" }, barStyle]}>
            {/* A take in progress replaces the input entirely, so there is never a
              question about whether the mic is open. */}
            {dictation.state !== "idle" ? (
              <DictationBar dictation={dictation} />
            ) : (
              <View
                style={{
                  backgroundColor: "#151515",
                  borderWidth: 1,
                  borderColor:
                    focused || draft
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(255,255,255,0.08)",
                  borderRadius: 26,
                  padding: 6,
                }}
              >
                {!!attachment && (
                  <Animated.View
                    entering={FadeIn.duration(160)}
                    style={{ paddingTop: 4, paddingBottom: 8, paddingLeft: 8 }}
                  >
                    <View style={{ width: 62, height: 62 }}>
                      <Image
                        source={{ uri: attachment }}
                        contentFit="cover"
                        style={{
                          width: 62,
                          height: 62,
                          borderRadius: 14,
                          backgroundColor: Lily2.surface,
                        }}
                      />
                      <Pressable
                        onPress={() => setAttachment(null)}
                        accessibilityRole="button"
                        accessibilityLabel="Remove photo"
                        hitSlop={12}
                        style={{
                          position: "absolute",
                          top: -5,
                          right: -5,
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: Lily2.ground,
                          borderWidth: 1,
                          borderColor: Lily2.hairline,
                        }}
                      >
                        <CloseIcon />
                      </Pressable>
                    </View>
                  </Animated.View>
                )}

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 4,
                  }}
                >
                  <Pressable
                    onPress={handlePickImage}
                    accessibilityRole="button"
                    accessibilityLabel="Add a photo"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ImageIcon />
                  </Pressable>

                  <TextInput
                    ref={inputRef}
                    value={draft}
                    onChangeText={setDraft}
                    onSubmitEditing={handleSend}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder={
                      focused || draft
                        ? "Tell Lily what’s on your mind"
                        : "Message Lily"
                    }
                    placeholderTextColor={Lily2.textFaint}
                    returnKeyType="send"
                    multiline
                    style={{
                      flex: 1,
                      minHeight: 38,
                      maxHeight: 140,
                      fontSize: 16,
                      lineHeight: 22,
                      fontFamily: LilyFonts.sans,
                      color: Lily2.text,
                      paddingTop: 8,
                      paddingBottom: 8,
                      paddingHorizontal: 4,
                    }}
                  />

                  {canSend ? (
                    <Animated.View key="send" entering={ZoomIn.duration(180)}>
                      <Pressable
                        onPress={handleSend}
                        accessibilityRole="button"
                        accessibilityLabel="Send"
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: "#F1F0EA",
                        }}
                      >
                        <SendIcon />
                      </Pressable>
                    </Animated.View>
                  ) : (
                    <Animated.View key="mic" entering={ZoomIn.duration(180)}>
                      <Pressable
                        onPress={() => {
                          draftBeforeDictation.current = draft.trim();
                          dictation.start();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Dictate a message"
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: "#262626",
                        }}
                      >
                        <MicIcon />
                      </Pressable>
                    </Animated.View>
                  )}
                </View>
              </View>
            )}
          </Animated.View>
        </View>
      </Animated.View>

      <LilyMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab="chat"
        onNewConversation={handleNewConversation}
      />
    </View>
  );
}
