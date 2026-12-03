import { CARD_BG, DisplayTitle, Rise, useMenuClearance } from '@/components/space/ui';
import { Lily2, LilyFonts } from '@/constants/lily';
import { type Insights, useInsights } from '@/hooks/useInsights';
import { useAuth } from '@/lib/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { markSummariesFresh, shouldRevalidate } from '@/state/summariesFreshness';
import { format } from 'date-fns';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import {
  createAnimatedComponent,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const CHART_HEIGHT = 104;
const CHART_WIDTH = 472;
const PAGE_SIZE = 10;

const CACHE_KEY = (userId: string) => `sessions_cache_${userId}`;
const LAST_REFRESH_KEY = (userId: string) => `last_refresh_${userId}`;
const MIN_REFRESH_INTERVAL_MS = 30000;

const AnimatedPath = createAnimatedComponent(Path);

const INTENSITY_MAP = [
  { label: 'Too much' },
  { label: 'Anxious' },
  { label: 'Overwhelmed' },
  { label: 'Strained' },
  { label: 'Heavy' },
  { label: 'Uneasy' },
  { label: 'Neutral' },
  { label: 'Light' },
  { label: 'Okay' },
  { label: 'At ease' },
];

type SessionRow = {
  id: string;
  created_at: string;
  date: string;
  title: string;
  summary: string;
  session_intensity: number;
};

type JourneyPoint = {
  date: string;
  intensity: number;
};

interface SessionsCache {
  sessions: SessionRow[];
  journey: JourneyPoint[];
  hasMore: boolean;
  fetchedAt: number;
}

function intensityToY(intensity: number) {
  return CHART_HEIGHT - (intensity / 10) * CHART_HEIGHT;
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

function encodeForUrl(text: string): string {
  if (!text) return '';
  return encodeURIComponent(text.replace(/\n/g, ' '));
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
      <Text style={sectionTitle}>Insights from Lily</Text>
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

    const updatedJourney = updatedSessions
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((s: SessionRow) => ({ date: s.created_at, intensity: s.session_intensity }));

    const updatedCache: SessionsCache = {
      sessions: updatedSessions,
      journey: updatedJourney,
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
  const [journey, setJourney] = useState<JourneyPoint[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [hasSessions, setHasSessions] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const router = useRouter();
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

  const chartProgress = useSharedValue(0);

  useEffect(() => {
    if (journey.length > 1) {
      chartProgress.value = 0;
      chartProgress.value = withTiming(1, { duration: 900 });
    }
  }, [journey, chartProgress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: (1 - chartProgress.value) * 1000,
  }));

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
      setJourney(parsed.journey);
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
            setJourney([]);
          }
          setHasMore(false);
          return false;
        }

        if (pageNumber === 0) {
          const journeyRes = await fetch(
            `${process.env.EXPO_PUBLIC_API_URL}/api/v1/therapy/journey`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true',
              },
              signal: abortControllerRef.current.signal,
            },
          );

          let journeyData: JourneyPoint[] = [];
          if (journeyRes.ok) {
            const journeyJson = await journeyRes.json();
            journeyData = journeyJson.journey || [];
          }

          if (!isMounted.current) return false;

          setSessions(sessionsData.sessions);
          setJourney(journeyData);
          setHasMore(sessionsData.has_more);
          setHasSessions(true);

          await saveToCache({
            sessions: sessionsData.sessions.slice(0, 10),
            journey: journeyData,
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

  const journeyPath = useMemo(() => {
    if (!journey || journey.length < 2) return '';
    const stepX = CHART_WIDTH / Math.max(1, journey.length - 1);
    return journey
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${i * stepX} ${intensityToY(p.intensity)}`)
      .join(' ');
  }, [journey]);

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
            {journey.length >= 2 && (
              <View>
                <Text style={sectionTitle}>Your Emotional Journey</Text>
                <View
                  style={{
                    marginHorizontal: 18,
                    backgroundColor: CARD_BG,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.07)',
                    borderRadius: 22,
                    paddingTop: 14,
                    paddingHorizontal: 13,
                    paddingBottom: 10,
                  }}
                >
                  <Svg
                    width="100%"
                    height={CHART_HEIGHT}
                    viewBox={`-3 0 ${CHART_WIDTH + 6} ${CHART_HEIGHT}`}
                    preserveAspectRatio="none"
                  >
                    <Defs>
                      <LinearGradient
                        id="lilyJourney"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2={CHART_HEIGHT}
                        gradientUnits="userSpaceOnUse"
                      >
                        <Stop offset="0" stopColor={Lily2.accent} stopOpacity="0.22" />
                        <Stop offset="1" stopColor={Lily2.accent} stopOpacity="0" />
                      </LinearGradient>
                    </Defs>
                    <Path d={`${journeyPath} V ${CHART_HEIGHT} H 0 Z`} fill="url(#lilyJourney)" />
                    <AnimatedPath
                      d={journeyPath}
                      stroke={Lily2.accent}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray="1000"
                      animatedProps={animatedProps}
                    />
                    <Circle cx={0} cy={intensityToY(journey[0].intensity)} r={4} fill={Lily2.accent} />
                    <Circle
                      cx={CHART_WIDTH}
                      cy={intensityToY(journey[journey.length - 1].intensity)}
                      r={4}
                      fill={Lily2.accent}
                    />
                  </Svg>

                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      paddingTop: 4,
                      paddingHorizontal: 4,
                    }}
                  >
                    {journey.slice(-7).map((p, i) => (
                      <Text
                        key={i}
                        style={{ fontSize: 10, fontFamily: LilyFonts.sansSemi, color: Lily2.textFaint }}
                      >
                        {safeFormatDate(p.date, 'EEE')}
                      </Text>
                    ))}
                  </View>
                </View>
              </View>
            )}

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
                    const label = session.title || `Session on ${safeFormatDate(sessionDate, 'MMMM d')}`;

                    return (
                      <Rise key={session.id} delay={Math.min(i, 6) * 60}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${label}, ${safeFormatDate(sessionDate, 'MMMM d')}. View details`}
                          onPress={() => {
                            try {
                              router.push({
                                pathname: '/(expandleview)',
                                params: {
                                  date: session.created_at || session.date,
                                  summary: encodeForUrl(session.summary),
                                  intensity: String(session.session_intensity),
                                },
                              });
                            } catch {
                              Alert.alert('Error', 'Failed to open session details');
                            }
                          }}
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
