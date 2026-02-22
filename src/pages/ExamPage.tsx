import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useATCBan } from "@/hooks/useATCBan";
import { useExamStateSync } from "@/hooks/useExamRealtime";
import { useExamTimer } from "@/hooks/useExamTimer";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import LoadingSpinner, { FullPageLoader } from "@/components/ui/loading-spinner";
import ExamFormatSequential from "@/components/exam/ExamFormatSequential";
import LeaveExamDialog from "@/components/exam/LeaveExamDialog";
import ATCBanWarning from "@/components/dashboard/ATCBanWarning";
import { toast } from "sonner";
import { isCorrectAnswer, normalizeQuestionOptions } from "@/lib/questionOptions";
import MathText from "@/components/MathText";
import {
  Clock,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  LogOut,
  Ban,
} from "lucide-react";

interface Exam {
  id: string;
  name: string;
  duration_minutes: number;
  total_marks: number;
  negative_marking: number;
  exam_type: string;
  exam_format: string;
  course_id: string;
  start_time: string | null;
  end_time: string | null;
}

interface QuestionOption {
  key: string;
  value: string;
}

interface Question {
  id: string;
  question_text: string;
  options: QuestionOption[];
  is_latex: boolean;
  marks: number;
  order: number;
  image_url?: string | null;
}

interface ExamAttempt {
  id: string;
  answers: Record<string, string>;
  time_remaining_seconds: number | null;
  started_at: string;
  locked_answers?: Record<string, boolean>; // Track which answers are locked
}

const ExamPage = () => {
  const { coursename, examname } = useParams<{ coursename: string; examname: string }>();
  const [searchParams] = useSearchParams();
  // Support new URL format (status=practice) for practice mode
  const isPracticeMode = searchParams.get("status") === "practice";
  const { user, profileCompletionPercent, loading: authLoading } = useAuth();
  const { isBannedForCourse, getBanForCourse, loading: banLoading, activeBans } = useATCBan();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [lockedAnswers, setLockedAnswers] = useState<Record<string, boolean>>({});
  const [timePerQuestion, setTimePerQuestion] = useState<Record<string, number>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [confirmedStart, setConfirmedStart] = useState(false);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [examInitialized, setExamInitialized] = useState(false); // Guard against re-fetching

  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);
  const questionStartTimeRef = useRef<number>(Date.now());
  const isSubmittingRef = useRef<boolean>(false);
  const submitExamRef = useRef<(isAuto: boolean) => void>(() => {});

  // Server-authoritative timer hook - use ref to avoid stale closure
  const handleTimeUp = useCallback(() => {
    if (!isSubmittingRef.current) {
      submitExamRef.current(true);
    }
  }, []);

  const {
    timeRemaining,
    setTimeRemaining,
    clearTimers,
  } = useExamTimer({
    attemptId: attempt?.id || null,
    startedAt: attempt?.started_at || null,
    durationMinutes: exam?.duration_minutes || 60,
    onTimeUp: handleTimeUp,
    enabled: !!attempt && !!exam && confirmedStart,
  });

  // Format time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Save progress
  const saveProgress = useCallback(async () => {
    if (!attempt || !user) return;

    await supabase
      .from("exam_attempts")
      .update({
        answers,
        time_remaining_seconds: timeRemaining,
        time_per_question: timePerQuestion,
      })
      .eq("id", attempt.id);
  }, [attempt, answers, timeRemaining, timePerQuestion, user]);

  // Internal submit function (used by both manual and auto submit)
  const submitExamInternal = async (isAutoSubmit = false) => {
    if (!exam || !attempt || submitting || isSubmittingRef.current) return;

    // Set ref immediately to prevent beforeunload warning
    isSubmittingRef.current = true;
    setSubmitting(true);
    
    // Clear timers immediately
    clearTimers();
    if (autoSaveRef.current) {
      clearInterval(autoSaveRef.current);
      autoSaveRef.current = null;
    }

    // Calculate score with skip handling
    let score = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    // Fetch correct answers
    const { data: questionData } = await supabase
      .from("exam_questions")
      .select("question_id, marks, questions(correct_answer, options)")
      .eq("exam_id", exam.id);

    if (questionData) {
      questionData.forEach((q: any) => {
        const userAnswer = answers[q.question_id];
        const correctAnswer = q.questions?.correct_answer;
        const options = q.questions?.options;

        if (!userAnswer) {
          skippedCount++;
        } else if (isCorrectAnswer(userAnswer, correctAnswer, options)) {
          score += q.marks;
          correctCount++;
        } else {
          wrongCount++;
          score -= q.marks * (exam.negative_marking || 0);
        }
      });
    }

    const { error } = await supabase
      .from("exam_attempts")
      .update({
        answers,
        score: Math.max(0, score),
        correct_count: correctCount,
        wrong_count: wrongCount,
        skipped_count: skippedCount,
        is_submitted: true,
        ended_at: new Date().toISOString(),
        time_remaining_seconds: timeRemaining,
        time_per_question: timePerQuestion,
      })
      .eq("id", attempt.id);

    if (error) {
      toast.error("পরীক্ষা সাবমিট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      setSubmitting(false);
      isSubmittingRef.current = false;
      // Restart auto-save so progress isn't lost
      if (!autoSaveRef.current) {
        autoSaveRef.current = setInterval(saveProgress, 30000);
      }
      return;
    }

    toast.success(isAutoSubmit ? "সময় শেষ! পরীক্ষা স্বয়ংক্রিয়ভাবে সাবমিট হয়েছে" : "পরীক্ষা সাবমিট হয়েছে!");
    
    const examType = exam.exam_type || 'practice';
    const resultStatus = isPracticeMode ? 'practice' : 'live';
    navigate(`/courses/${coursename}/exams/${examType}/${examname}/results?status=${resultStatus}`, { replace: true });
  };

  // Submit exam wrapper
  const submitExam = (isAutoSubmit = false) => submitExamInternal(isAutoSubmit);

  // Keep submitExamRef in sync
  useEffect(() => {
    submitExamRef.current = submitExamInternal;
  });

  // Real-time sync across devices
  useExamStateSync(
    attempt?.id || null,
    answers,
    setAnswers,
    setTimeRemaining
  );

  // Store current time in window for sync comparison
  useEffect(() => {
    (window as any).__currentTimeRemaining = timeRemaining;
  }, [timeRemaining]);

  // Auto-save effect
  useEffect(() => {
    if (!attempt) return;

    autoSaveRef.current = setInterval(saveProgress, 30000); // Save every 30 seconds

    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [attempt, saveProgress]);

  // Save on page unload with confirmation
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Check ref immediately (not state) to avoid race condition
      if (!isSubmittingRef.current && attempt) {
        saveProgress();
        e.preventDefault();
        e.returnValue = 'আপনার পরীক্ষা এখনও সাবমিট হয়নি। বের হতে চান?';
        return e.returnValue;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveProgress, attempt]);

  // Track time spent on current question
  useEffect(() => {
    if (!questions.length) return;
    
    const currentQuestionId = questions[currentIndex]?.id;
    if (!currentQuestionId) return;

    // Save time for previous question when switching
    return () => {
      const timeSpent = Math.round((Date.now() - questionStartTimeRef.current) / 1000);
      setTimePerQuestion(prev => ({
        ...prev,
        [currentQuestionId]: (prev[currentQuestionId] || 0) + timeSpent,
      }));
    };
  }, [currentIndex, questions]);

  // Reset timer when question changes
  useEffect(() => {
    questionStartTimeRef.current = Date.now();
  }, [currentIndex]);

  // Handle leave exam
  const handleLeaveExam = () => {
    saveProgress();
    navigate("/examportal");
  };

  // Fetch exam data
  useEffect(() => {
    if (examInitialized) return; // Don't re-fetch once exam is loaded
    if (authLoading || banLoading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    if (profileCompletionPercent < 50) {
      toast.error("পরীক্ষায় অংশগ্রহণ করতে প্রোফাইল সম্পূর্ণ করুন");
      navigate("/profile");
      return;
    }

    const fetchExamData = async () => {
      // Fetch course
      const { data: courseData } = await supabase
        .from("courses")
        .select("id")
        .eq("slug", coursename)
        .maybeSingle();

      if (!courseData) {
        toast.error("কোর্স পাওয়া যায়নি");
        navigate("/courses");
        return;
      }

      // Check enrollment for this course
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id, course_id")
        .eq("user_id", user.id)
        .eq("course_id", courseData.id)
        .maybeSingle();

      // Fetch exam by slug
      const { data: examData } = await supabase
        .from("exams")
        .select("id, name, slug, duration_minutes, total_marks, negative_marking, exam_type, exam_format, course_id, start_time, end_time")
        .eq("slug", examname)
        .eq("is_active", true)
        .maybeSingle();

      if (!examData) {
        toast.error("পরীক্ষা পাওয়া যায়নি");
        navigate("/dashboard");
        return;
      }

      // Check if user has access via primary course_id or exam_courses junction
      let hasAccess = false;

      // Check if user is enrolled in the exam's primary course
      if (enrollment && examData.course_id === courseData.id) {
        hasAccess = true;
      }

      // If not, check via exam_courses junction table
      if (!hasAccess) {
        // Get all courses linked to this exam
        const { data: examCourses } = await supabase
          .from("exam_courses")
          .select("course_id")
          .eq("exam_id", examData.id);

        if (examCourses && examCourses.length > 0) {
          const linkedCourseIds = examCourses.map((ec: any) => ec.course_id);
          
          // Check if user is enrolled in any of these courses
          const { data: userEnrollments } = await supabase
            .from("enrollments")
            .select("course_id")
            .eq("user_id", user.id)
            .in("course_id", linkedCourseIds);

          if (userEnrollments && userEnrollments.length > 0) {
            hasAccess = true;
          }
        }
      }

      if (!hasAccess) {
        toast.error("এই পরীক্ষায় অ্যাক্সেস নেই");
        navigate("/courses");
        return;
      }

      // Check if user is banned for this course via ATC
      if (isBannedForCourse(examData.course_id)) {
        setExam({ ...examData, exam_format: (examData as any).exam_format || "quiz" } as Exam);
        setExamInitialized(true);
        setLoading(false);
        return; // Will show ban warning in render
      }

      // Cast to include exam_format with default
      const examWithFormat = {
        ...examData,
        exam_format: (examData as any).exam_format || "quiz",
      } as Exam;

      // Check if live exam is available
      const isLiveExamActive = examWithFormat.exam_type === "live" && 
        examWithFormat.start_time && examWithFormat.end_time &&
        new Date() >= new Date(examWithFormat.start_time) && 
        new Date() <= new Date(examWithFormat.end_time);
      
      const isLiveExamEnded = examWithFormat.exam_type === "live" && 
        examWithFormat.end_time && 
        new Date() > new Date(examWithFormat.end_time);

      // Block if live exam hasn't started yet
      if (examWithFormat.exam_type === "live" && examWithFormat.start_time) {
        const now = new Date();
        const startTime = new Date(examWithFormat.start_time);
        
        if (now < startTime) {
          toast.error("এই পরীক্ষা এখনও শুরু হয়নি");
          navigate("/examportal");
          return;
        }
      }

      setExam(examWithFormat);

      // Fetch questions
      const { data: questionsData } = await supabase
        .from("exam_questions")
        .select("question_id, marks, question_order, questions(id, question_text, options, is_latex, image_url)")
        .eq("exam_id", examWithFormat.id)
        .order("question_order");

      if (questionsData) {
         const formattedQuestions = questionsData.map((q: any) => {
           const opts = q.questions?.options;
           const normalizedOptions = normalizeQuestionOptions(opts);
          
          return {
            id: q.questions.id,
            question_text: q.questions.question_text,
            options: normalizedOptions,
            is_latex: q.questions.is_latex,
            marks: q.marks,
            order: q.question_order,
            image_url: q.questions.image_url,
          };
        });
        
        // Check if any questions have no options and warn
        const questionsWithNoOptions = formattedQuestions.filter(q => q.options.length === 0);
        if (questionsWithNoOptions.length > 0) {
          console.warn(`${questionsWithNoOptions.length} questions have no options`);
        }
        
        setQuestions(formattedQuestions);
      }

      // Check for existing attempt - use limit(1) to handle multiple rows gracefully
      const { data: existingAttempts } = await supabase
        .from("exam_attempts")
        .select("*")
        .eq("user_id", user.id)
        .eq("exam_id", examWithFormat.id)
        .eq("is_submitted", false)
        .order("created_at", { ascending: false })
        .limit(1);

      const existingAttempt = existingAttempts?.[0];

      if (existingAttempt) {
        // Check if this attempt's time has already expired
        const started = new Date(existingAttempt.started_at).getTime();
        const endTime = started + examWithFormat.duration_minutes * 60 * 1000;
        const isTimeExpired = Date.now() > endTime;

        if (isTimeExpired) {
          // Auto-submit the expired attempt
          const { data: questionData } = await supabase
            .from("exam_questions")
            .select("question_id, marks, questions(correct_answer, options)")
            .eq("exam_id", examWithFormat.id);

          const existingAnswers = (existingAttempt.answers as Record<string, string>) || {};
          let score = 0, correctCount = 0, wrongCount = 0, skippedCount = 0;
          if (questionData) {
            questionData.forEach((q: any) => {
              const userAnswer = existingAnswers[q.question_id];
              if (!userAnswer) { skippedCount++; }
              else if (isCorrectAnswer(userAnswer, q.questions?.correct_answer, q.questions?.options)) {
                score += q.marks; correctCount++;
              } else {
                wrongCount++; score -= q.marks * (examWithFormat.negative_marking || 0);
              }
            });
          }

          await supabase.from("exam_attempts").update({
            answers: existingAnswers, score: Math.max(0, score),
            correct_count: correctCount, wrong_count: wrongCount,
            skipped_count: skippedCount, is_submitted: true,
            ended_at: new Date(endTime).toISOString(), time_remaining_seconds: 0,
          }).eq("id", existingAttempt.id);

          // Now create a fresh attempt for practice/retake
          const isPractice = isPracticeMode || examWithFormat.exam_type === "practice";
          if (isPractice) {
            await createNewAttempt(user.id, examWithFormat, examWithFormat.exam_type !== "practice");
            setExamInitialized(true);
            setLoading(false);
            return;
          } else {
            // For live exams that expired, show results
            setAlreadyAttempted(true);
            setExam(examWithFormat);
            setExamInitialized(true);
            setLoading(false);
            return;
          }
        }

        // Resume existing attempt - time still valid
        setConfirmedStart(true);
        const existingAnswers = (existingAttempt.answers as Record<string, string>) || {};
        setAttempt({
          ...existingAttempt,
          answers: existingAnswers,
        });
        setAnswers(existingAnswers);
        // Lock all existing answers (they were already submitted)
        const locks: Record<string, boolean> = {};
        Object.keys(existingAnswers).forEach(qId => { locks[qId] = true; });
        setLockedAnswers(locks);
      } else {
        // Check if already submitted
        // For live exams during time window - block retakes (unless in practice mode from URL)
        // For expired live exams - allow retakes (but exclude from leaderboard)
        // For practice exams - always allow retakes
        const isLiveExamExpired = examWithFormat.exam_type === "live" && examWithFormat.end_time 
          ? new Date(examWithFormat.end_time) < new Date() 
          : false;

        // If URL has status=practice, allow retakes and exclude from leaderboard
        if (isPracticeMode) {
          await createNewAttempt(user.id, examWithFormat, true);
          setExamInitialized(true);
          setLoading(false);
          return;
        }

        if (examWithFormat.exam_type === "live" && !isLiveExamExpired) {
          // Live exam still running - check for existing submission
          const { data: submittedAttempt } = await supabase
            .from("exam_attempts")
            .select("id")
            .eq("user_id", user.id)
            .eq("exam_id", examWithFormat.id)
            .eq("is_submitted", true)
            .maybeSingle();

          if (submittedAttempt) {
            // Show "already attempted" message instead of redirecting
            setAlreadyAttempted(true);
            setExam(examWithFormat);
            setExamInitialized(true);
            setLoading(false);
            return;
          }

          // Start live exam directly - no info screen or popup
          await createNewAttempt(user.id, examWithFormat, false);
          setExamInitialized(true);
          setLoading(false);
          return;
        }

        // For practice exams or expired live exams - create new attempt
        await createNewAttempt(user.id, examWithFormat, isLiveExamExpired);
      }

      setExamInitialized(true);
      setLoading(false);
    };

    fetchExamData();
  }, [authLoading, banLoading, user, coursename, examname, navigate, profileCompletionPercent, isBannedForCourse, isPracticeMode]);

  const createNewAttempt = async (userId: string, examData: Exam, excludeFromLeaderboard = false) => {
    const { data: newAttempt, error } = await supabase
      .from("exam_attempts")
      .insert({
        user_id: userId,
        exam_id: examData.id,
        time_remaining_seconds: examData.duration_minutes * 60,
        answers: {},
        is_excluded_from_leaderboard: excludeFromLeaderboard,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating exam attempt:", error);
      toast.error("পরীক্ষা শুরু করতে সমস্যা হয়েছে");
      setLoading(false);
      return;
    }

    // Start the exam directly
    setConfirmedStart(true);
    setAttempt({
      ...newAttempt,
      answers: {},
    });
    setLockedAnswers({});
    setLoading(false);
  };

  if (loading || authLoading || banLoading) {
    return <FullPageLoader />;
  }

  // Show ban warning if user is banned for this course
  if (exam && isBannedForCourse(exam.course_id)) {
    const ban = getBanForCourse(exam.course_id);
    const courseBans = ban ? [ban] : [];
    
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-xl mx-auto text-center">
            <CardContent className="pt-8 pb-8 space-y-6">
              <div className="w-20 h-20 mx-auto rounded-full bg-destructive/20 flex items-center justify-center">
                <Ban className="w-10 h-10 text-destructive" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2 text-destructive">পরীক্ষায় অংশগ্রহণ করতে পারবেন না</h2>
                <p className="text-muted-foreground">
                  ATC নিয়মিত submit না করায় আপনাকে সাময়িকভাবে এই কোর্সের পরীক্ষা থেকে ব্যান করা হয়েছে।
                </p>
              </div>
              
              <ATCBanWarning bans={courseBans} variant="full" />

              <Button variant="outline" onClick={() => navigate("/examportal")}>
                পোর্টালে ফিরুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Show "already attempted" message for live exams
  if (alreadyAttempted && exam) {
    const timeLeft = exam.end_time ? new Date(exam.end_time).getTime() - Date.now() : 0;
    const hoursLeft = Math.max(0, Math.floor(timeLeft / (1000 * 60 * 60)));
    const minsLeft = Math.max(0, Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60)));

    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-xl mx-auto text-center">
            <CardContent className="pt-8 pb-8 space-y-6">
              <div className="w-20 h-20 mx-auto rounded-full bg-warning/20 flex items-center justify-center">
                <AlertCircle className="w-10 h-10 text-warning" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">পরীক্ষা ইতিমধ্যে দিয়েছেন</h2>
                <p className="text-muted-foreground">
                  আপনি এই লাইভ পরীক্ষায় ইতিমধ্যে অংশগ্রহণ করেছেন। পরীক্ষার সময়সীমা শেষ হলে প্র্যাকটিস করতে পারবেন।
                </p>
              </div>
              
              {timeLeft > 0 && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-1">প্র্যাকটিস করতে পারবেন</p>
                  <p className="text-xl font-bold text-primary">
                    {hoursLeft > 0 ? `${hoursLeft} ঘন্টা ` : ""}{minsLeft} মিনিট পরে
                  </p>
                </div>
              )}

              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => navigate("/examportal")}>
                  পোর্টালে ফিরুন
                </Button>
                <Button onClick={() => navigate(`/courses/${coursename}/exams/${exam.exam_type}/${examname}/results?status=live`)}>
                  ফলাফল দেখুন
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Live exams now start directly without info screen

  if (!exam || !attempt) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">পরীক্ষা লোড করতে সমস্যা হয়েছে</h2>
            <p className="text-muted-foreground mb-4">পরীক্ষার তথ্য পাওয়া যায়নি</p>
            <Link to="/dashboard">
              <Button>ড্যাশবোর্ডে ফিরে যান</Button>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  if (questions.length === 0) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 mx-auto text-warning mb-4" />
            <h2 className="text-2xl font-bold mb-2">এই পরীক্ষায় কোনো প্রশ্ন নেই</h2>
            <p className="text-muted-foreground mb-4">অ্যাডমিন এখনও এই পরীক্ষায় প্রশ্ন যোগ করেননি</p>
            <Link to="/examportal">
              <Button>পরীক্ষা পোর্টালে ফিরে যান</Button>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  // Use sequential exam format if exam_format is "exam"
  if (exam.exam_format === "exam") {
    return (
      <ExamFormatSequential
        exam={exam}
        questions={questions}
        attempt={attempt}
        initialAnswers={answers}
        initialTimeRemaining={timeRemaining}
        coursename={coursename || ""}
        examname={examname || ""}
      />
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = (answeredCount / questions.length) * 100;

  const handleAnswerChange = (value: string) => {
    const currentQuestionId = currentQuestion.id;
    
    // If answer is already locked, don't allow changes
    if (lockedAnswers[currentQuestionId]) {
      return;
    }
    
    // Save time for current question before changing answer
    const timeSpent = Math.round((Date.now() - questionStartTimeRef.current) / 1000);
    setTimePerQuestion(prev => ({
      ...prev,
      [currentQuestionId]: (prev[currentQuestionId] || 0) + timeSpent,
    }));
    questionStartTimeRef.current = Date.now();
    
    // Set the answer
    setAnswers((prev) => ({
      ...prev,
      [currentQuestionId]: value,
    }));
    
    // Lock the answer immediately after selection
    setLockedAnswers((prev) => ({
      ...prev,
      [currentQuestionId]: true,
    }));
    
    // Save to database immediately
    if (attempt) {
      supabase
        .from("exam_attempts")
        .update({
          answers: { ...answers, [currentQuestionId]: value },
          time_remaining_seconds: timeRemaining,
        })
        .eq("id", attempt.id)
        .then(({ error }) => {
          if (error) {
            toast.error("উত্তর সেভ হয়নি! আবার চেষ্টা করুন।");
            // Unlock the answer so user can retry
            setLockedAnswers((prev) => {
              const next = { ...prev };
              delete next[currentQuestionId];
              return next;
            });
            setAnswers((prev) => {
              const next = { ...prev };
              delete next[currentQuestionId];
              return next;
            });
          }
        });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-semibold">{exam.name}</h1>
              <p className="text-sm text-muted-foreground">
                প্রশ্ন {currentIndex + 1}/{questions.length}
              </p>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
              {/* Leave Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowLeaveDialog(true)}
                className="hidden md:flex"
              >
                <LogOut className="w-4 h-4 mr-1" />
                বের হন
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowLeaveDialog(true)}
                className="md:hidden"
              >
                <LogOut className="w-4 h-4" />
              </Button>

              {/* Timer */}
              <div
                className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg ${
                  timeRemaining < 300 ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                }`}
              >
                <Clock className="w-4 md:w-5 h-4 md:h-5" />
                <span className="font-mono font-bold text-sm md:text-base">{formatTime(timeRemaining)}</span>
              </div>

              {/* Submit */}
              <Button
                onClick={() => setShowSubmitDialog(true)}
                className="bg-gradient-primary hover:opacity-90"
                disabled={submitting}
              >
                {submitting ? <LoadingSpinner size="sm" /> : "সাবমিট"}
              </Button>
            </div>
          </div>

          {/* Progress */}
          <Progress value={progressPercent} className="h-1 mt-3" />
        </div>
      </div>

      {/* Content */}
      <div className="pt-28 pb-24">
        <div className="mx-auto px-1 md:px-4 max-w-3xl w-[98%] md:w-[95%]">
          <Card>
            <CardContent className="p-4 md:p-8">
              {/* Question */}
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <Badge variant="secondary">প্রশ্ন {currentIndex + 1}</Badge>
                  <Badge variant="outline">{currentQuestion.marks} মার্কস</Badge>
                </div>
                <div className="min-w-0 overflow-hidden">
                  <MathText text={currentQuestion.question_text} className="text-base md:text-lg leading-relaxed" />
                </div>
                {/* Question Image */}
                {currentQuestion.image_url && (
                  <div className="mt-4">
                    <img 
                      src={currentQuestion.image_url} 
                      alt="Question image" 
                      className="max-w-full h-auto rounded-lg border"
                      style={{ maxHeight: '300px' }}
                    />
                  </div>
                )}
              </div>

              {/* Options */}
              <RadioGroup
                value={answers[currentQuestion.id] || ""}
                onValueChange={handleAnswerChange}
                className="grid grid-cols-1 md:grid-cols-2 gap-3"
                disabled={lockedAnswers[currentQuestion.id]}
              >
                {currentQuestion.options.map((option, i) => {
                  const isLocked = lockedAnswers[currentQuestion.id];
                  const isSelected = answers[currentQuestion.id] === option.key;
                  
                  return (
                    <div
                      key={option.key}
                      className={`flex items-start gap-3 p-4 rounded-lg border transition-all ${
                        isLocked 
                          ? isSelected 
                            ? "border-success bg-success/10 cursor-not-allowed" 
                            : "border-border bg-muted/30 cursor-not-allowed opacity-60"
                          : isSelected
                            ? "border-primary bg-primary/10 shadow-sm cursor-pointer"
                            : "border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer"
                      }`}
                      onClick={() => !isLocked && handleAnswerChange(option.key)}
                    >
                      <RadioGroupItem value={option.key} id={`option-${option.key}`} className="mt-0.5" disabled={isLocked} />
                      <span className={`w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-sm font-bold ${
                        isSelected
                          ? isLocked ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}>
                        {option.key.toUpperCase()}
                      </span>
                      <Label htmlFor={`option-${option.key}`} className={`flex-1 pt-0.5 ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`} style={{ overflowWrap: 'anywhere' }}>
                        <MathText text={option.value} />
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </CardContent>
          </Card>

          {/* Question Navigator */}
          <div className="mt-6 flex flex-wrap gap-2 justify-center">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(i)}
                className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${
                  i === currentIndex
                    ? "bg-primary text-primary-foreground"
                    : answers[q.id]
                    ? "bg-success/20 text-success border border-success/50"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-border">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              পূর্ববর্তী
            </Button>

            <p className="text-sm text-muted-foreground">
              উত্তর দেওয়া হয়েছে: {answeredCount}/{questions.length}
            </p>

            <Button
              onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
              disabled={currentIndex === questions.length - 1}
            >
              পরবর্তী
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </div>

      {/* Submit Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>পরীক্ষা সাবমিট করুন</AlertDialogTitle>
            <AlertDialogDescription>
              আপনি {answeredCount}/{questions.length} টি প্রশ্নের উত্তর দিয়েছেন।
              {answeredCount < questions.length && (
                <span className="block mt-2 text-warning">
                  সতর্কতা: {questions.length - answeredCount} টি প্রশ্নের উত্তর দেওয়া হয়নি!
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => submitExam(false)}
              className="bg-gradient-primary hover:opacity-90"
            >
              সাবমিট করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Leave Dialog */}
      <LeaveExamDialog
        open={showLeaveDialog}
        onOpenChange={setShowLeaveDialog}
        onConfirmLeave={handleLeaveExam}
        answeredCount={answeredCount}
        totalQuestions={questions.length}
      />
    </div>
  );
};

export default ExamPage;
