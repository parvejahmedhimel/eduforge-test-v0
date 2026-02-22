import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UseExamTimerOptions {
  attemptId: string | null;
  startedAt: string | null;
  durationMinutes: number;
  onTimeUp: () => void;
  enabled?: boolean;
}

/**
 * Server-authoritative exam timer that:
 * 1. Calculates remaining time based on started_at + duration (not client state)
 * 2. Periodically resyncs with DB to prevent drift / tab-sleep issues
 * 3. Auto-submits when time runs out
 */
export const useExamTimer = ({
  attemptId,
  startedAt,
  durationMinutes,
  onTimeUp,
  enabled = true,
}: UseExamTimerOptions) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(durationMinutes * 60);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const resyncRef = useRef<NodeJS.Timeout | null>(null);
  const lastResyncRef = useRef<number>(Date.now());
  const onTimeUpRef = useRef(onTimeUp);
  const isResyncingRef = useRef(false);

  // Keep callback ref updated
  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  // Calculate time remaining based on server started_at
  const calculateServerTimeRemaining = useCallback(() => {
    if (!startedAt) return durationMinutes * 60;
    
    const started = new Date(startedAt).getTime();
    const endTime = started + durationMinutes * 60 * 1000;
    const now = Date.now();
    const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
    
    return remaining;
  }, [startedAt, durationMinutes]);

  // Resync with database for extra reliability - stable ref, no state dep
  const resyncWithDatabase = useCallback(async () => {
    if (!attemptId || isResyncingRef.current) return;
    
    isResyncingRef.current = true;
    try {
      const { data } = await supabase
        .from("exam_attempts")
        .select("started_at, time_remaining_seconds, is_submitted")
        .eq("id", attemptId)
        .single();

      if (data) {
        // If already submitted externally, just stop the timer silently
        // Do NOT call onTimeUp here - it would cause a re-submit loop
        // The component will detect submission on its own
        if (data.is_submitted) {
          console.log("Resync: attempt already submitted, stopping timer");
          return;
        }

        // Calculate from server started_at
        if (data.started_at) {
          const started = new Date(data.started_at).getTime();
          const endTime = started + durationMinutes * 60 * 1000;
          const now = Date.now();
          const serverRemaining = Math.max(0, Math.floor((endTime - now) / 1000));
          
          setTimeRemaining(serverRemaining);
          
          if (serverRemaining <= 0) {
            onTimeUpRef.current();
          }
        }
      }
      
      lastResyncRef.current = Date.now();
    } catch (error) {
      console.error("Timer resync error:", error);
    } finally {
      isResyncingRef.current = false;
    }
  }, [attemptId, durationMinutes]);

  // Initialize timer from started_at
  useEffect(() => {
    if (!enabled || !startedAt) return;
    
    const initialRemaining = calculateServerTimeRemaining();
    setTimeRemaining(initialRemaining);
    
    if (initialRemaining <= 0) {
      onTimeUpRef.current();
    }
  }, [enabled, startedAt, calculateServerTimeRemaining]);

  // Main countdown timer - use ref-based check instead of state dependency
  useEffect(() => {
    if (!enabled || !attemptId) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          onTimeUpRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [enabled, attemptId]);

  // Periodic resync (every 60 seconds)
  useEffect(() => {
    if (!enabled || !attemptId) return;

    resyncRef.current = setInterval(() => {
      resyncWithDatabase();
    }, 60000);

    return () => {
      if (resyncRef.current) clearInterval(resyncRef.current);
    };
  }, [enabled, attemptId, resyncWithDatabase]);

  // Resync on visibility change (when tab comes back to focus)
  useEffect(() => {
    if (!enabled || !attemptId) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        // Only resync if more than 5 seconds since last resync
        if (Date.now() - lastResyncRef.current > 5000) {
          resyncWithDatabase();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [enabled, attemptId, resyncWithDatabase]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (resyncRef.current) clearInterval(resyncRef.current);
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (resyncRef.current) {
      clearInterval(resyncRef.current);
      resyncRef.current = null;
    }
  }, []);

  return {
    timeRemaining,
    setTimeRemaining,
    resyncWithDatabase,
    clearTimers,
  };
};
