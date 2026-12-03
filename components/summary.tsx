import { CARD_BG, DisplayTitle, Rise, useMenuClearance } from '@/components/space/ui';
import { Lily2, LilyFonts } from '@/constants/lily';
import { type Insights, useInsights } from '@/hooks/useInsights';
import { useAuth } from '@/lib/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { markSummariesFresh, shouldRevalidate } from '@/state/summariesFreshness';
import { differenceInCalendarDays, format } from 'date-fns';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
const PAGE_SIZE = 10;

const CACHE_KEY = (userId: string) => `sessions_cache_${userId}`;
const LAST_REFRESH_KEY = (userId: string) => `last_refresh_${userId}`;
const MIN_REFRESH_INTERVAL_MS = 30000;

type SessionRow = {
  id: string;
  created_at: string;
  date: string;
  title: string;
  summary: string;
  session_intensity: number;
  reflection?: string | null;
};

interface SessionsCache {
  sessions: SessionRow[];
  hasMore: boolean;
  fetchedAt: number;
}

function safeFormatDate(dateInput: any, formatStr: string): string {
  try {
    if (!dateInput || dateInput === 'Invalid Date') return 'Date unavailable';
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return 'Invalid date';
    return format(date, formatStr);
  } catch {
    return 'Format error';
  }
}

// "Today", "Yesterday", weekday for the last 6 days, else "Nov 25" (device-local time).
function dayLabel(d: Date): string {
  const n = differenceInCalendarDays(new Date(), d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n > 1 && n < 7) return format(d, 'EEEE');
  return format(d, 'MMM d');
}

const SHEET_IN = Easing.bezier(0.22, 0.9, 0.3, 1);
const SHEET_OUT = Easing.bezier(0.4, 0, 1, 1);

type SheetData = { label: string; date: string; title: string; summary: string; reflection: string };

function DaySheet({ data, onClose, onTalk }: { data: SheetData | null; onClose: () => void; onTalk: (title: string) => void }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const p = useSharedValue(0);
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState<SheetData | null>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    if (data) {
      closingRef.current = false;
      setShown(data);
      setMounted(true);
      p.value = 0;
      p.value = withTiming(1, { duration: 380, easing: SHEET_IN });
    } else if (mounted && !closingRef.current) {
      closingRef.current = true;
      p.value = withTiming(0, { duration: 260, easing: SHEET_OUT }, (fin) => {
        if (fin) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * height }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: p.value }));

  if (!mounted || !shown) return null;
  return (
    <Modal transparent statusBarTranslucent animationType="none" visible onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, backdropStyle]}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)' }} onPress={onClose}>
            <BlurView intensity={8} tint="dark" style={{ flex: 1 }} />
          </Pressable>
        </Animated.View>
        <Animated.View
          style={[
            {
              maxHeight: '90%',
              backgroundColor: '#0B0B0B',
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.08)',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              overflow: 'hidden',
            },
            sheetStyle,
          ]}
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
            <View style={{ width: 38, height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.16)' }} />
          </Pressable>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: insets.bottom + 18 }}>
            <Text style={{ fontSize: 12, fontFamily: LilyFonts.sans, color: '#737370' }}>{shown.label} · {shown.date}</Text>
            <Text style={{ fontSize: 28, lineHeight: 32, fontFamily: LilyFonts.serif, color: Lily2.text, marginTop: 6 }}>{shown.title}</Text>
            {!!shown.summary && (
              <Text style={{ fontSize: 15, lineHeight: 24, fontFamily: LilyFonts.sans, color: '#CFCFCC', marginTop: 10 }}>{shown.summary}</Text>
            )}
            {!!shown.reflection && (
              <View style={{ marginTop: 20, backgroundColor: '#141414', borderRadius: 20, paddingVertical: 16, paddingHorizontal: 18 }}>
                <Text style={{ fontSize: 19, lineHeight: 27, fontFamily: LilyFonts.serif, color: '#EDEDEA' }}>{`\u201C${shown.reflection}\u201D`}</Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => onTalk(shown.title)}
              style={({ pressed }) => ({
                marginTop: shown.reflection ? 22 : 20,
                height: 52,
                borderRadius: 100,
                backgroundColor: '#F1F0EA',
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}
            >
              <Text style={{ fontSize: 14.5, fontFamily: LilyFonts.sansSemi, color: '#0A0A0A' }}>Talk about this</Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const INSIGHT_TINTS = ['#E3BC7E', '#ACA6E0', '#8FB8D8']; // amber, lavender, sky (design tint())

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function InsightsSection({ insights }: { insights: Insights | null }) {
  const { width } = useWindowDimensions();
  const cardW = Math.min(300, width * 0.78);
  if (!insights) return null;
  if (!insights.ready) {
    const n = insights.sessions_needed;
    return (
      <Text style={{ fontSize: 13, fontFamily: LilyFonts.sans, color: Lily2.textMuted, paddingTop: 22, paddingHorizontal: 18 }}>
        Lily starts noticing patterns after {n} more conversation{n === 1 ? '' : 's'}.
      </Text>
    );
  }
  if (!insights.insights.length) return null;
  return (
    <View>
      <Text style={[sectionTitle, { paddingTop: 22 }]}>Insights from Lily</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 18, paddingBottom: 4 }}>
        {insights.insights.map((c, i) => {
          const t = INSIGHT_TINTS[Math.min(i, 2)];
          return (
            <Rise key={`${c.kind}-${i}`} delay={i * 80} style={{ width: cardW }}>
              <View style={{ backgroundColor: rgba(t, 0.06), borderWidth: 1, borderColor: rgba(t, 0.14), borderRadius: 22, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: rgba(t, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 16 }}>{c.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>{c.title}</Text>
                    {!!c.meta && <Text style={{ fontSize: 11.5, fontFamily: LilyFonts.sans, color: Lily2.textMuted, marginTop: 1 }}>{c.meta}</Text>}
                  </View>
                </View>
                <Text style={{ fontSize: 13.5, lineHeight: 21.6, fontFamily: LilyFonts.sans, color: '#B5B5B1', marginTop: 12 }}>{c.body}</Text>
              </View>
            </Rise>
          );
        })}
      </ScrollView>
    </View>
  );
}

const TINTS = ['#E0A3A0', '#8FB8D8', '#8FBF9F']; // rose, sky, sage — cycled per session

function tintBg(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},0.16)`;
}

function SummarySkeleton() {
  const blockStyle = {
    borderRadius: 22,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  } as const;

  return (
    <View style={{ paddingHorizontal: 18, paddingTop: 8, gap: 12 }}>
      <View style={[blockStyle, { height: 26, width: 190, borderRadius: 12 }]} />
      <View style={[blockStyle, { height: 190 }]} />
      <View style={[blockStyle, { height: 210 }]} />
      <View style={[blockStyle, { height: 140 }]} />
      <View style={[blockStyle, { height: 140 }]} />
    </View>
  );
}

export async function addSessionToCache(userId: string, newSession: SessionRow) {
  try {
    const cacheKey = CACHE_KEY(userId);
    const cached = await AsyncStorage.getItem(cacheKey);

    const updatedSessions = cached
      ? [newSession, ...JSON.parse(cached).sessions].slice(0, 10)
      : [newSession];

    const updatedCache: SessionsCache = {
      sessions: updatedSessions,
      hasMore: updatedSessions.length >= 10,
      fetchedAt: Date.now(),
    };

    await AsyncStorage.setItem(cacheKey, JSON.stringify(updatedCache));
  } catch (error) {
    console.error('Failed to update cache:', error);
  }
}

export default function SessionSummariesScreen() {
  const { userId, getToken } = useAuth();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [hasSessions, setHasSessions] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const { insights, refetchInsights } = useInsights();

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);
  const getTokenRef = useRef(getToken);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useFocusEffect(
    useCallback(() => {
      setIsReady(false);
      timerRef.current = setTimeout(() => {
        setIsReady(true);
        timerRef.current = null;
      }, 320);

      return () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
      };
    }, []),
  );

  useEffect(() => {
    return () => {
      isMounted.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const checkRefreshRateLimit = useCallback(async (): Promise<boolean> => {
    if (!userId) return true;
    const lastRefresh = await AsyncStorage.getItem(LAST_REFRESH_KEY(userId));
    const now = Date.now();
    if (lastRefresh && now - parseInt(lastRefresh) < MIN_REFRESH_INTERVAL_MS) {
      const waitSeconds = Math.ceil(
        (MIN_REFRESH_INTERVAL_MS - (now - parseInt(lastRefresh))) / 1000,
      );
      Alert.alert('Please wait', `You can refresh again in ${waitSeconds} seconds`);
      return false;
    }
    await AsyncStorage.setItem(LAST_REFRESH_KEY(userId), now.toString());
    return true;
  }, [userId]);

  const loadFromCache = useCallback(async (): Promise<SessionsCache | null> => {
    if (!userId) return null;
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEY(userId));
      if (!cached) return null;
      const parsed: SessionsCache = JSON.parse(cached);
      if (!isMounted.current) return null;
      setSessions(parsed.sessions);
      setHasMore(parsed.hasMore);
      setHasSessions(parsed.sessions.length > 0);
      return parsed;
    } catch (error) {
      console.error('Cache read error:', error);
      return null;
    }
  }, [userId]);

  const saveToCache = useCallback(
    async (data: SessionsCache) => {
      if (!userId) return;
      try {
        await AsyncStorage.setItem(CACHE_KEY(userId), JSON.stringify(data));
      } catch (error) {
        console.error('Cache save error:', error);
      }
    },
    [userId],
  );

  const fetchFromBackend = useCallback(
    async (pageNumber: number, isRefresh: boolean = false): Promise<boolean> => {
      if (!userId) return false;

      abortControllerRef.current?.abort();
      abortControllerRef.current = new AbortController();

      try {
        const token = await getTokenRef.current({ template: 'backend-api' });

        const sessionsRes = await fetch(
          `${process.env.EXPO_PUBLIC_API_URL}/api/v1/therapy/sessions?page=${pageNumber}&page_size=${PAGE_SIZE}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              'ngrok-skip-browser-warning': 'true',
            },
            signal: abortControllerRef.current.signal,
          },
        );

        if (!sessionsRes.ok) {
          if (sessionsRes.status === 429) {
            Alert.alert('Rate limit', 'Too many requests. Please try again later.');
          }
          throw new Error(`HTTP ${sessionsRes.status}`);
        }

        const sessionsData = await sessionsRes.json();

        if (!sessionsData.sessions || sessionsData.sessions.length === 0) {
          if (pageNumber === 0) {
            if (!isMounted.current) return false;
            setSessions([]);
            setHasSessions(false);
          }
          setHasMore(false);
          return false;
        }

        if (pageNumber === 0) {
          if (!isMounted.current) return false;

          setSessions(sessionsData.sessions);
          setHasMore(sessionsData.has_more);
          setHasSessions(true);

          await saveToCache({
            sessions: sessionsData.sessions.slice(0, 10),
            hasMore: sessionsData.has_more,
            fetchedAt: Date.now(),
          });
          // Only cleared on a real success, so a failed revalidate leaves the
          // cache marked stale and the next visit retries.
          markSummariesFresh(userId);
        } else {
          if (!isMounted.current) return false;
          setSessions((prev) => [...prev, ...sessionsData.sessions]);
          setHasMore(sessionsData.has_more);
        }

        setPage(sessionsData.page);
        return true;
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          return false;
        }
        console.error('Failed to fetch:', error);
        return false;
      }
    },
    [userId, saveToCache],
  );

  const loadSessions = useCallback(
    async (pageNumber: number = 0, isRefresh: boolean = false) => {
      if (!userId) {
        setLoading(false);
        return;
      }

      if (pageNumber === 0 && !isRefresh) {
        const cached = await loadFromCache();
        if (cached) {
          setLoading(false);
          // Revalidate only when something could actually have changed. This used
          // to fire on every visit, so the cache saved a spinner but never a
          // request — which is what put therapy/sessions and therapy/journey in
          // the log on every navigation.
          if (shouldRevalidate(userId, cached.fetchedAt)) {
            void fetchFromBackend(0, false);
          }
          return;
        }
      }

      setLoading(true);
      const success = await fetchFromBackend(pageNumber, isRefresh);
      if (!success && pageNumber === 0) setHasSessions(false);
      setLoading(false);
    },
    [userId, loadFromCache, fetchFromBackend],
  );

  const onRefresh = useCallback(async () => {
    const canRefresh = await checkRefreshRateLimit();
    if (!canRefresh) {
      setRefreshing(false);
      return;
    }
    setRefreshing(true);
    await Promise.all([fetchFromBackend(0, true), refetchInsights()]);
    setRefreshing(false);
  }, [checkRefreshRateLimit, fetchFromBackend, refetchInsights]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading) return;
    await fetchFromBackend(page + 1, false);
  }, [hasMore, loading, page, fetchFromBackend]);

  useEffect(() => {
    if (userId) {
      loadSessions(0);
    } else {
      setLoading(false);
      setHasSessions(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const topPad = useMenuClearance();

  return (
    <View style={{ flex: 1, backgroundColor: Lily2.ground }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: topPad, paddingBottom: 38 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Lily2.accent}
            colors={[Lily2.accent]}
            progressBackgroundColor={Lily2.surface}
          />
        }
      >
        <Rise style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 6 }}>
          <DisplayTitle>Your days</DisplayTitle>
        </Rise>

        {isReady ? (
          <>
            <InsightsSection insights={insights} />

            {sessions.length > 0 && (
              <View>
                <Text style={sectionTitle}>Recent Sessions</Text>

                <View style={{ gap: 10, paddingHorizontal: 18 }}>
                  {sessions.map((session, i) => {
                    if (!session) return null;
                    const sessionDate = new Date(session.created_at || session.date);
                    if (isNaN(sessionDate.getTime())) return null;
                    const tint = TINTS[i % TINTS.length];
                    const label = dayLabel(sessionDate);
                    const title = session.title || `Session on ${safeFormatDate(sessionDate, 'MMMM d')}`;

                    return (
                      <Rise key={session.id} delay={Math.min(i, 6) * 60}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${label}, ${title}. View details`}
                          onPress={() =>
                            setSheet({
                              label,
                              date: format(sessionDate, 'MMM d'),
                              title,
                              summary: session.summary,
                              reflection: session.reflection ?? '',
                            })
                          }
                          style={({ pressed }) => ({
                            backgroundColor: pressed ? '#131313' : CARD_BG,
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.07)',
                            borderRadius: 22,
                            padding: 16,
                            flexDirection: 'row',
                            gap: 16,
                            alignItems: 'flex-start',
                          })}
                        >
                          <View
                            style={{
                              width: 52,
                              height: 60,
                              borderRadius: 16,
                              backgroundColor: tintBg(tint),
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontFamily: LilyFonts.serif, fontSize: 26, lineHeight: 28, color: tint }}>
                              {safeFormatDate(sessionDate, 'dd')}
                            </Text>
                            <Text
                              style={{
                                fontSize: 10,
                                fontFamily: LilyFonts.sansSemi,
                                letterSpacing: 0.6,
                                textTransform: 'uppercase',
                                color: tint,
                                opacity: 0.8,
                                marginTop: 3,
                              }}
                            >
                              {safeFormatDate(sessionDate, 'MMM')}
                            </Text>
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={{ fontSize: 15, fontFamily: LilyFonts.sansSemi, color: Lily2.text }}>
                              {label}
                            </Text>
                            {!!session.summary && (
                              <Text
                                numberOfLines={3}
                                style={{
                                  fontSize: 14,
                                  lineHeight: 21,
                                  fontFamily: LilyFonts.sans,
                                  color: Lily2.textChip,
                                  marginTop: 6,
                                }}
                              >
                                {session.summary}
                              </Text>
                            )}
                          </View>
                        </Pressable>
                      </Rise>
                    );
                  })}

                  {!!hasMore && (
                    <TouchableOpacity
                      onPress={loadMore}
                      disabled={loading}
                      accessibilityRole="button"
                      accessibilityLabel="Load more sessions"
                      style={{
                        minHeight: 48,
                        borderWidth: 1,
                        borderColor: Lily2.hairlineStrong,
                        borderRadius: 100,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontFamily: LilyFonts.sansSemi, fontSize: 13.5, color: Lily2.textChip }}>
                        {loading ? 'Loading…' : 'Load more'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}

            {hasSessions === false && !loading && (
              <View style={{ paddingHorizontal: 34, paddingTop: 48, alignItems: 'center' }}>
                <Text style={{ fontSize: 34 }}>🌱</Text>
                <Text
                  style={{
                    fontFamily: LilyFonts.serif,
                    fontSize: 24,
                    color: Lily2.text,
                    marginTop: 16,
                    textAlign: 'center',
                  }}
                >
                  Nothing to look back on yet
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    lineHeight: 22,
                    fontFamily: LilyFonts.sans,
                    color: Lily2.textFaint,
                    textAlign: 'center',
                    marginTop: 8,
                  }}
                >
                  Once you and Lily have talked, your reflections will gather here.
                </Text>
                <Pressable
                  onPress={() => router.push('/(chat)')}
                  accessibilityRole="button"
                  accessibilityLabel="Talk to Lily"
                  style={({ pressed }) => ({
                    marginTop: 22,
                    height: 48,
                    paddingHorizontal: 26,
                    borderRadius: 100,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: pressed ? Lily2.ctaPressed : Lily2.cta,
                  })}
                >
                  <Text style={{ fontSize: 14, fontFamily: LilyFonts.sansSemi, color: Lily2.ctaText }}>
                    Talk to Lily
                  </Text>
                </Pressable>
              </View>
            )}

            {sessions.length > 0 && (
              <Text
                style={{
                  textAlign: 'center',
                  fontSize: 11.5,
                  fontFamily: LilyFonts.sans,
                  color: '#52524F',
                  paddingTop: 16,
                  paddingHorizontal: 22,
                }}
              >
                Summaries are written by Lily, kept only on your device.
              </Text>
            )}
          </>
        ) : (
          <SummarySkeleton />
        )}
      </ScrollView>
      <DaySheet
        data={sheet}
        onClose={() => setSheet(null)}
        onTalk={(title) => {
          setSheet(null);
          router.navigate({ pathname: '/(chat)', params: { draft: `Can we talk more about ${title.toLowerCase()}?` } });
        }}
      />
    </View>
  );
}

const sectionTitle = {
  fontSize: 15,
  fontFamily: LilyFonts.sansSemi,
  color: Lily2.text,
  paddingTop: 26,
  paddingHorizontal: 18,
  paddingBottom: 12,
} as const;
