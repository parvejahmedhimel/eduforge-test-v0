import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Activity, CheckCircle, Send, Calendar, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, subDays, startOfDay, endOfDay } from "date-fns";

interface ATCCourse {
  id: string;
  name: string;
  min_weekly_submissions: number;
}

interface DaySubmission {
  date: string;
  submitted: boolean;
  progress?: number;
}

const ATCProgressCard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [atcCourses, setAtcCourses] = useState<ATCCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [progress, setProgress] = useState(50);
  const [notes, setNotes] = useState("");
  const [todaySubmitted, setTodaySubmitted] = useState(false);
  const [weeklyStreak, setWeeklyStreak] = useState<DaySubmission[]>([]);
  const [submittedProgress, setSubmittedProgress] = useState<number | null>(null);

  useEffect(() => {
    if (user) fetchATCData();
  }, [user]);

  useEffect(() => {
    if (selectedCourseId && user) {
      fetchSubmissions(selectedCourseId);
    }
  }, [selectedCourseId, user]);

  const fetchATCData = async () => {
    if (!user) return;

    // Get user's enrollments
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select("course_id")
      .eq("user_id", user.id);

    if (!enrollments || enrollments.length === 0) {
      setLoading(false);
      return;
    }

    const courseIds = enrollments.map((e) => e.course_id);

    // Get ATC settings for enrolled courses
    const { data: atcSettings } = await supabase
      .from("atc_settings")
      .select("course_id, min_weekly_submissions")
      .in("course_id", courseIds)
      .eq("is_enabled", true);

    if (!atcSettings || atcSettings.length === 0) {
      setLoading(false);
      return;
    }

    const atcCourseIds = atcSettings.map((s) => s.course_id);

    // Get course details
    const { data: courses } = await supabase
      .from("courses")
      .select("id, name")
      .in("id", atcCourseIds);

    if (courses) {
      const coursesWithSettings = courses.map((c) => ({
        ...c,
        min_weekly_submissions: atcSettings.find((s) => s.course_id === c.id)?.min_weekly_submissions || 5,
      }));
      setAtcCourses(coursesWithSettings);
      if (coursesWithSettings.length > 0) {
        setSelectedCourseId(coursesWithSettings[0].id);
      }
    }

    setLoading(false);
  };

  const fetchSubmissions = async (courseId: string) => {
    if (!user) return;

    const today = format(new Date(), "yyyy-MM-dd");

    // Check today's submission
    const { data: todaySub } = await supabase
      .from("atc_submissions")
      .select("progress_percent")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .eq("submitted_at", today)
      .maybeSingle();

    setTodaySubmitted(!!todaySub);
    if (todaySub) {
      setSubmittedProgress(todaySub.progress_percent);
    } else {
      setSubmittedProgress(null);
    }

    // Get last 7 days submissions
    const last7Days: DaySubmission[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = format(subDays(new Date(), i), "yyyy-MM-dd");
      last7Days.push({ date, submitted: false });
    }

    const { data: weekSubs } = await supabase
      .from("atc_submissions")
      .select("submitted_at, progress_percent")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .gte("submitted_at", format(subDays(new Date(), 6), "yyyy-MM-dd"));

    if (weekSubs) {
      weekSubs.forEach((sub) => {
        const idx = last7Days.findIndex((d) => d.date === sub.submitted_at);
        if (idx !== -1) {
          last7Days[idx].submitted = true;
          last7Days[idx].progress = sub.progress_percent;
        }
      });
    }

    setWeeklyStreak(last7Days);
  };

  const handleSubmit = async () => {
    if (!user || !selectedCourseId) return;

    setSubmitting(true);
    const today = format(new Date(), "yyyy-MM-dd");

    const { error } = await supabase.from("atc_submissions").insert({
      user_id: user.id,
      course_id: selectedCourseId,
      progress_percent: progress,
      notes: notes.trim() || null,
      submitted_at: today,
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("আজকে ইতিমধ্যে submit করেছেন!");
      } else {
        toast.error("Submit করতে সমস্যা হয়েছে");
        console.error(error);
      }
    } else {
      toast.success("আজকের progress submit হয়েছে! 🎉");
      setTodaySubmitted(true);
      setSubmittedProgress(progress);
      setNotes("");
      fetchSubmissions(selectedCourseId);
    }

    setSubmitting(false);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <LoadingSpinner size="sm" />
        </CardContent>
      </Card>
    );
  }

  if (atcCourses.length === 0) {
    return null; // Don't show if no ATC courses
  }

  const selectedCourse = atcCourses.find((c) => c.id === selectedCourseId);
  const submittedDays = weeklyStreak.filter((d) => d.submitted).length;

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-background to-primary/5 overflow-hidden relative">
      <div className="absolute -top-16 -right-16 w-48 h-48 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
      
      <CardHeader className="pb-3 relative z-10">
        <CardTitle className="text-lg flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/20">
            <Activity className="w-5 h-5 text-primary" />
          </div>
          <span>আজকের প্রগ্রেস (ATC)</span>
          {todaySubmitted && (
            <Badge variant="default" className="ml-auto bg-primary/20 text-primary">
              <CheckCircle className="w-3 h-3 mr-1" />
              Submitted
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 relative z-10">
        {/* Course Selector */}
        {atcCourses.length > 1 && (
          <div className="flex gap-2 flex-wrap">
            {atcCourses.map((course) => (
              <Badge
                key={course.id}
                variant={selectedCourseId === course.id ? "default" : "outline"}
                className="cursor-pointer px-3 py-1"
                onClick={() => setSelectedCourseId(course.id)}
              >
                {course.name}
              </Badge>
            ))}
          </div>
        )}

        {/* Progress Slider or Submitted Status */}
        {todaySubmitted ? (
          <div className="bg-primary/10 rounded-xl p-4 text-center">
            <CheckCircle className="w-10 h-10 text-primary mx-auto mb-2" />
            <p className="font-semibold text-primary">আজকের progress submit হয়েছে!</p>
            <p className="text-2xl font-bold mt-1">{submittedProgress}%</p>
            <p className="text-sm text-muted-foreground mt-1">আগামীকাল আবার submit করতে পারবেন</p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">আজকের পড়াশোনার progress</span>
                <span className="text-2xl font-bold text-primary">{progress}%</span>
              </div>
              <Slider
                value={[progress]}
                onValueChange={([val]) => setProgress(val)}
                max={100}
                step={5}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-sm text-muted-foreground">নোট (optional)</span>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="আজ কি পড়েছেন বা কোন টপিক শেষ করেছেন..."
                rows={2}
                className="resize-none"
              />
            </div>

            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full bg-gradient-primary"
            >
              {submitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Submit Today's Progress
                </>
              )}
            </Button>
          </>
        )}

        {/* Weekly Streak */}
        <div className="pt-3 border-t border-border/50">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              Weekly Streak
            </span>
            <span className="text-sm">
              <span className="font-semibold text-primary">{submittedDays}</span>
              <span className="text-muted-foreground">/{selectedCourse?.min_weekly_submissions || 5} দিন</span>
            </span>
          </div>
          
          <div className="flex gap-1.5 justify-between">
            {weeklyStreak.map((day, idx) => {
              const dayName = format(new Date(day.date), "EEE").slice(0, 1);
              const isToday = day.date === format(new Date(), "yyyy-MM-dd");
              
              return (
                <div key={day.date} className="flex flex-col items-center gap-1">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                      day.submitted
                        ? "bg-primary text-primary-foreground"
                        : isToday
                        ? "bg-primary/20 border-2 border-primary border-dashed"
                        : "bg-muted"
                    )}
                    title={day.submitted ? `${day.progress}%` : "Not submitted"}
                  >
                    {day.submitted ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      <span className="text-xs text-muted-foreground">{idx + 1}</span>
                    )}
                  </div>
                  <span className={cn(
                    "text-[10px]",
                    isToday ? "text-primary font-semibold" : "text-muted-foreground"
                  )}>
                    {isToday ? "আজ" : dayName}
                  </span>
                </div>
              );
            })}
          </div>

          {submittedDays < (selectedCourse?.min_weekly_submissions || 5) && (
            <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              আরো {(selectedCourse?.min_weekly_submissions || 5) - submittedDays} দিন submit করুন ban এড়াতে
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ATCProgressCard;
