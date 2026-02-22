import { useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface UseExamRealtimeOptions {
  attemptId: string | null;
  onUpdate: (payload: any) => void;
}

export const useExamRealtime = ({ attemptId, onUpdate }: UseExamRealtimeOptions) => {
  useEffect(() => {
    if (!attemptId) return;

    const channel = supabase
      .channel(`exam-attempt-${attemptId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "exam_attempts",
          filter: `id=eq.${attemptId}`,
        },
        (payload) => {
          console.log("Realtime update received:", payload);
          onUpdate(payload.new);
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          console.error("Realtime channel error");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [attemptId, onUpdate]);
};

// Hook to sync exam state across devices
export const useExamStateSync = (
  attemptId: string | null,
  currentAnswers: Record<string, string>,
  setAnswers: (answers: Record<string, string>) => void,
  setTimeRemaining: (time: number) => void
) => {
  // Use ref for currentAnswers to avoid dependency churn and channel reconnects
  const currentAnswersRef = useRef(currentAnswers);
  currentAnswersRef.current = currentAnswers;

  // Track the last answer count we saved locally to suppress self-echo toasts
  const lastLocalSaveCountRef = useRef(Object.keys(currentAnswers).length);

  // Update lastLocalSaveCountRef whenever local answers change
  useEffect(() => {
    lastLocalSaveCountRef.current = Object.keys(currentAnswers).length;
  }, [currentAnswers]);

  const handleRealtimeUpdate = useCallback(
    (newData: any) => {
      // Only sync if there are newer answers from another device
      const remoteAnswers = (newData.answers as Record<string, string>) || {};
      const remoteTime = newData.time_remaining_seconds;

      const localAnswerCount = Object.keys(currentAnswersRef.current).length;
      const remoteAnswerCount = Object.keys(remoteAnswers).length;

      // Only show sync toast if remote has MORE answers than our last known local save
      // This prevents self-echo: when we save an answer, the realtime update comes back
      // with the same count, so we skip it.
      if (remoteAnswerCount > localAnswerCount && remoteAnswerCount > lastLocalSaveCountRef.current) {
        setAnswers(remoteAnswers);
        lastLocalSaveCountRef.current = remoteAnswerCount;
        // Silently sync without showing toast to user
        console.log("Synced progress from another device silently");
      }

      // Sync time if remote has less time (to prevent cheating)
      if (remoteTime && remoteTime < (window as any).__currentTimeRemaining) {
        setTimeRemaining(remoteTime);
      }

      // If exam was submitted from another device
      if (newData.is_submitted) {
        toast.warning("পরীক্ষা অন্য ডিভাইস থেকে সাবমিট হয়েছে");
        window.location.reload();
      }
    },
    [setAnswers, setTimeRemaining]
  );

  useExamRealtime({
    attemptId,
    onUpdate: handleRealtimeUpdate,
  });
};
