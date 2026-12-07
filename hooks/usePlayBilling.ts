import { BillingInterval, PLAY_SUBSCRIPTION_ID } from '@/constants/billing';
import { useAuth } from '@/lib/auth';
import { ErrorCode, fetchProducts as fetchPlayProducts, getAvailablePurchases, useIAP } from 'expo-iap';
import type { Purchase } from 'expo-iap';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface PlanView {
  /** Localized recurring price from Play, e.g. "₹350.00". */
  price: string;
  priceMicros: number;
  /** Free-trial length in days, only when Play offers a trial to this user. */
  trialDays: number | null;
  /** Token of the trial offer when present, else the base plan. */
  offerToken: string;
}

type Offer = {
  id?: string | null;
  basePlanIdAndroid?: string | null;
  offerTokenAndroid?: string | null;
  pricingPhasesAndroid?: {
    pricingPhaseList: { billingPeriod: string; formattedPrice: string; priceAmountMicros: string }[];
  } | null;
};

const UNAVAILABLE_AFTER_MS = 15000;

/** ISO-8601 duration ("P7D", "P1W") to days; 0 if unparseable. */
function isoDays(p: string): number {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/.exec(p);
  if (!m) return 0;
  const [y, mo, w, d] = [1, 2, 3, 4].map((i) => Number(m[i] ?? 0));
  return y * 365 + mo * 30 + w * 7 + d;
}

function planFor(offers: Offer[], basePlan: BillingInterval): PlanView | null {
  const mine = offers.filter((o) => o.basePlanIdAndroid === basePlan && o.offerTokenAndroid);
  // Play only lists offers this user is eligible for. The base plan's entry
  // carries no offer id (or the base plan id itself, depending on the library
  // version) — anything that isn't a trial counts as the regular price.
  const trial = mine.find((o) => o.id?.toLowerCase().includes('trial'));
  const base = mine.find((o) => o !== trial && !o.id?.toLowerCase().includes('trial'));
  const chosen = trial ?? base;
  if (!chosen) return null;

  const phases = (chosen.pricingPhasesAndroid?.pricingPhaseList ?? []).filter(
    (p) => Number(p.priceAmountMicros) > 0,
  );
  const recurring = phases[phases.length - 1];
  if (!recurring) return null;

  const free = trial?.pricingPhasesAndroid?.pricingPhaseList.find((p) => Number(p.priceAmountMicros) === 0);
  return {
    price: recurring.formattedPrice,
    priceMicros: Number(recurring.priceAmountMicros),
    trialDays: free ? isoDays(free.billingPeriod) || null : null,
    offerToken: chosen.offerTokenAndroid as string,
  };
}

/**
 * Google Play pricing + purchase for the paywall. Prices are Play's own strings;
 * nothing is hard-coded. `onPurchased` fires after the backend verified the token
 * and the transaction was finished.
 */
export function usePlayBilling(onPurchased: () => void) {
  const { getToken, userId } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const onPurchasedRef = useRef(onPurchased);
  onPurchasedRef.current = onPurchased;

  const [fetched, setFetched] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = useRef(false);

  const { connected, requestPurchase, finishTransaction } = useIAP({
    onPurchaseSuccess: (purchase) => void handlePurchase(purchase),
    onPurchaseError: (err) => {
      busy.current = false;
      setPurchasing(false);
      if (err.code !== ErrorCode.UserCancelled) setMessage(err.message || 'Purchase failed. Please try again.');
    },
  });

  async function handlePurchase(purchase: Purchase) {
    try {
      const token = await getTokenRef.current({ template: 'backend-api' });
      if (!token) throw new Error('Authentication failed');
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/v1/billing/play/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ purchase_token: purchase.purchaseToken, product_id: purchase.productId }),
      });
      if (res.status === 202) {
        setMessage('Your payment is pending. Lily will unlock once Google Play confirms it.');
        return;
      }
      if (!res.ok) throw new Error('We could not confirm your purchase. Please try again or contact support.');
      // Verified = unlocked. The backend already acknowledged it with Google, so
      // a second acknowledgement here failing (common on restore) changes nothing.
      onPurchasedRef.current();
      finishTransaction({ purchase, isConsumable: false }).catch((e) =>
        console.warn('finishTransaction after verify failed:', e?.message),
      );
    } catch (e: any) {
      setMessage(e?.message || 'Something went wrong');
    } finally {
      busy.current = false;
      setPurchasing(false);
    }
  }

  // Right after connecting, Play's billing service often answers the first
  // product query with nothing while it warms up — that's why prices only
  // appeared on the second open. Ask a few times before calling it unavailable.
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  useEffect(() => {
    if (!connected) return;
    let alive = true;
    (async () => {
      const waits = [0, 800, 1500, 3000];
      for (const wait of waits) {
        if (wait) await new Promise((r) => setTimeout(r, wait));
        if (!alive) return;
        try {
          const list = ((await fetchPlayProducts({ skus: [PLAY_SUBSCRIPTION_ID], type: 'subs' })) ?? []) as any[];
          const ours = list.find((p) => p.id === PLAY_SUBSCRIPTION_ID);
          if (ours && (ours.subscriptionOffers ?? []).length) {
            if (alive) setSubscriptions(list);
            break;
          }
        } catch {
          // try again
        }
      }
      if (alive) setFetched(true);
    })();
    return () => {
      alive = false;
    };
  }, [connected]);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), UNAVAILABLE_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  const product = subscriptions.find((s) => s.id === PLAY_SUBSCRIPTION_ID);
  const offers = ((product as any)?.subscriptionOffers ?? []) as Offer[];
  const monthly = planFor(offers, 'monthly');
  const yearly = planFor(offers, 'yearly');

  // Restore: a reinstall or a new phone keeps the Play subscription but the
  // backend may never have seen this purchase token. Re-verify what Play has.
  const restore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPurchasing(true);
    setMessage(null);
    let mine: Purchase | undefined;
    try {
      const purchases = (await getAvailablePurchases()) ?? [];
      mine = purchases.find((p) => p.productId === PLAY_SUBSCRIPTION_ID);
    } catch {
      busy.current = false;
      setPurchasing(false);
      setMessage('Could not reach Google Play. Please try again.');
      return;
    }
    if (!mine) {
      busy.current = false;
      setPurchasing(false);
      setMessage('No Lily subscription found on this Google account.');
      return;
    }
    await handlePurchase(mine); // clears busy/purchasing itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const yearlySaving =
    monthly && yearly && monthly.priceMicros > 0
      ? Math.max(0, Math.round((1 - yearly.priceMicros / (monthly.priceMicros * 12)) * 100))
      : 0;

  const unavailable = !monthly && !yearly && (fetched || timedOut);

  const buy = useCallback(
    async (interval: BillingInterval) => {
      const plan = interval === 'yearly' ? yearly : monthly;
      if (!plan || busy.current) return;
      busy.current = true;
      setPurchasing(true);
      setMessage(null);
      try {
        await requestPurchase({
          type: 'subs',
          request: {
            google: {
              skus: [PLAY_SUBSCRIPTION_ID],
              subscriptionOffers: [{ sku: PLAY_SUBSCRIPTION_ID, offerToken: plan.offerToken }],
              obfuscatedAccountId: userId ?? undefined,
            },
          },
        });
        // Result arrives via onPurchaseSuccess / onPurchaseError; stay busy until then.
      } catch (e: any) {
        busy.current = false;
        setPurchasing(false);
        if (e?.code !== ErrorCode.UserCancelled) setMessage(e?.message || 'Purchase failed. Please try again.');
      }
    },
    [monthly, yearly, requestPurchase, userId],
  );

  return {
    plans: { monthly, yearly },
    yearlySaving,
    loading: !monthly && !yearly && !unavailable,
    unavailable,
    purchasing,
    message,
    buy,
    restore,
  };
}
