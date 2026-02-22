import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getExamUrl } from "@/lib/examUrls";
import LiveExamCountdown from "./LiveExamCountdown";
import { AlertTriangle, ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface RunningExam {
  attemptId: string;
  examId: string;
  examName: string;
  examType: string;
  courseSlug: string;
  examSlug: string;
  startedAt: string;
  durationMinutes: number;
  endTime: string; // calculated: startedAt + duration
}

const RunningExamBanner = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [runningExam, setRunningExam] = useState<RunningExam | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!user) return;

    const checkRunningExams = async () => {
      // Find unsubmitted live exam attempts
      const { data } = await supabase
        .from("exam_attempts")
        .select(`
          id, exam_id, started_at,
          exams(id, name, slug, exam_type, duration_minutes, end_time, courses(slug))
        `)
        .eq("user_id", user.id)
        .eq("is_submitted", false)
        .order("created_at", { ascending: false })
        .limit(5);

      if (data && data.length > 0) {
        for (const attempt of data as any[]) {
          const exam = attempt.exams;
          if (!exam || exam.exam_type !== "live") continue;
          
          // Check if time is still valid
          const started = new Date(attempt.started_at).getTime();
          const endTime = started + exam.duration_minutes * 60 * 1000;
          
          if (Date.now() < endTime) {
            setRunningExam({
              attemptId: attempt.id,
              examId: exam.id,
              examName: exam.name,
              examType: exam.exam_type,
              courseSlug: exam.courses?.slug || "",
              examSlug: exam.slug,
              startedAt: attempt.started_at,
              durationMinutes: exam.duration_minutes,
              endTime: new Date(endTime).toISOString(),
            });
            return;
          }
        }
      }
      setRunningExam(null);
    };

    checkRunningExams();
    // Re-check every 30 seconds
    const interval = setInterval(checkRunningExams, 30000);
    return () => clearInterval(interval);
  }, [user]);

  // Don't show on exam pages themselves (reactive via useLocation)
  if (pathname.includes("/exams/")) {
    return null;
  }

  if (!runningExam || dismissed) return null;

  const examUrl = getExamUrl(runningExam.courseSlug, runningExam.examSlug, runningExam.examType);

  return (
    <div className="fixed bottom-20 md:bottom-4 left-2 right-2 md:left-auto md:right-4 md:max-w-sm z-50 animate-in slide-in-from-bottom-4">
      <div className="bg-destructive/95 text-destructive-foreground rounded-xl shadow-2xl border border-destructive/50 p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className="bg-white/20 text-white border-0 text-[10px]">
                LIVE
              </Badge>
              <span className="text-xs opacity-80">পরীক্ষা চলছে</span>
            </div>
            <p className="font-semibold text-sm truncate">{runningExam.examName}</p>
            <div className="mt-1">
              <LiveExamCountdown endTime={runningExam.endTime} variant="compact" />
            </div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="p-1 hover:bg-white/20 rounded-full transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <Link to={examUrl} className="block mt-3">
          <div className="bg-white/20 hover:bg-white/30 transition-colors rounded-lg py-2.5 px-4 text-center text-sm font-semibold flex items-center justify-center gap-2">
            পরীক্ষায় ফিরুন
            <ArrowRight className="w-4 h-4" />
          </div>
        </Link>
      </div>
    </div>
  );
};

export default RunningExamBanner;
