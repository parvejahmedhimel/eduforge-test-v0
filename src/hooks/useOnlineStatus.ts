import { useCallback, useEffect, useRef, useState } from "react";

type UseOnlineStatusOptions = {
  /** How often to verify connectivity when browser thinks we're online */
  pingIntervalMs?: number;
  /** Abort the connectivity check after this timeout */
  timeoutMs?: number;
};

const DEFAULTS: Required<UseOnlineStatusOptions> = {
  pingIntervalMs: 5000,
  timeoutMs: 2500,
};

/**
 * More reliable online status than navigator.onLine.
 * - Reacts to online/offline events
 * - Periodically verifies connectivity via a lightweight request
 */
export const useOnlineStatus = (options: UseOnlineStatusOptions = {}) => {
  const { pingIntervalMs, timeoutMs } = { ...DEFAULTS, ...options };
  // IMPORTANT: We separate the browser signal (navigator.onLine) from a verified signal.
  // Many mobile/PWA scenarios report navigator.onLine=true while the network is actually unusable.
  // We default verifiedOnline to navigator.onLine (optimistic) to avoid blocking initial page loads.
  // The ping will correct this shortly after if the network is actually down.
  const [navigatorOnline, setNavigatorOnline] = useState<boolean>(() => navigator.onLine);
  const [verifiedOnline, setVerifiedOnline] = useState<boolean>(() => navigator.onLine);
  const [isChecking, setIsChecking] = useState(false);
  const inFlightRef = useRef<AbortController | null>(null);
  const isCheckingRef = useRef(false);
  const failureStreakRef = useRef(0);

  const checkNow = useCallback(async () => {
    // Avoid overlapping checks (use ref to keep callback stable)
    if (isCheckingRef.current) return;

    isCheckingRef.current = true;
    setIsChecking(true);
    const controller = new AbortController();
    inFlightRef.current = controller;

    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const baseUrl = import.meta.env.VITE_SUPABASE_URL;
      const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // Cross-origin ping helps avoid false-positives from the Service Worker cache.
      // Any HTTP response means we're online; only network/timeout errors mean offline.
      await fetch(`${baseUrl}/rest/v1/`, {
        method: "HEAD",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          apikey,
        },
      });

      failureStreakRef.current = 0;
      setVerifiedOnline(true);
    } catch (err) {
      // Reduce false-offline flashes: require a small failure streak
      // before declaring offline (timeouts/abort can happen on tab switches).
      failureStreakRef.current += 1;
      if (failureStreakRef.current >= 2) {
        setVerifiedOnline(false);
      }
    } finally {
      window.clearTimeout(timeout);
      setIsChecking(false);
      inFlightRef.current = null;
      isCheckingRef.current = false;
    }
  }, [timeoutMs]);

  // React to browser online/offline events immediately.
  useEffect(() => {
    const handleOnline = () => {
      setNavigatorOnline(true);
      // When the browser flips to online, re-verify ASAP.
      void checkNow();
    };
    const handleOffline = () => {
      setNavigatorOnline(false);
      setVerifiedOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Verify connectivity in the background when we appear online.
  useEffect(() => {
    // Run once on mount / when we switch back to online.
    void checkNow();

    if (!navigatorOnline) return;
    const id = window.setInterval(() => void checkNow(), pingIntervalMs);
    return () => window.clearInterval(id);
  }, [navigatorOnline, pingIntervalMs, checkNow]);

  // Re-check when tab becomes visible again (common when users return to the PWA).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") void checkNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [checkNow]);

  // Cleanup any in-flight request on unmount.
  useEffect(() => {
    return () => {
      inFlightRef.current?.abort();
    };
  }, []);

  const isOnline = navigatorOnline && verifiedOnline;
  return {
    isOnline,
    isChecking,
    checkNow,
    // Expose extra signals for edge-cases/debugging (non-breaking additions)
    navigatorOnline,
    verifiedOnline,
  };
};
