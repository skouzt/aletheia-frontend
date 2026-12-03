import { useAuth } from '@/lib/auth';
import { useCallback, useEffect, useRef, useState } from 'react';

export type InsightCard = { kind: string; icon: string; title: string; meta: string; body: string };
export type Insights = { ready: boolean; sessions_needed: number; insights: InsightCard[] };

/** "Insights from Lily". null = nothing to show (loading, error, or 402): the section hides. */
export function useInsights() {
  const { userId, getToken } = useAuth();
  const [data, setData] = useState<Insights | null>(null);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const refetch = useCallback(async () => {
    if (!userId) return;
    try {
      const token = await getTokenRef.current({ template: 'backend-api' });
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/v1/insights`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(res.ok ? ((await res.json()) as Insights) : null);
    } catch {
      setData(null);
    }
  }, [userId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { insights: data, refetchInsights: refetch };
}
