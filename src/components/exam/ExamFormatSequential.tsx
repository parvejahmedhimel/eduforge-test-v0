import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useExamTimer } from "@/hooks/useExamTimer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import LoadingSpinner from "@/components/ui/loading-spinner";
import LeaveExamDialog from "@/components/exam/LeaveExamDialog";
import MathText from "@/components/MathText";
import { toast } from "sonner";
import { Clock, CheckCircle, LogOut, Lock } from "lucide-react";
import { isCorrectAnswer } from "@/lib/questionOptions";
import { getExamResultsUrl } from "@/lib/examUrls";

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

interface ExamFormatSequentialProps {
  exam: {
    id: string;
    name: string;
    duration_minutes: number;
    total_marks: number;
    negative_marking: number;
    course_id: string;
  };
  questions: Question[];
  attempt: {
    id: string;
    answers: Record<string, string>;
    time_remaining_seconds: number | null;
    started_at: string;
  };
  initialAnswers: Record<string, string>;
  initialTimeRemaining: number;
  coursename: string;
  examname: string;
  examType?: "live" | "practice" | "test";
  selectedSubjects?: string[];
}

const ExamFormatSequential = ({
  exam,
  questions,
  attempt,
  initialAnswers,
  initialTimeRemaining,
  coursename,
  examname,
  examType = "practice",
  selectedSubjects = [],
}: ExamFormatSequentialProps) => {
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers);
  const [lockedAnswers, setLockedAnswers] = useState<Record<string, boolean>>(() => {
    // Lock all existing answers from resume
    const locks: Record<string, boolean> = {};
    Object.keys(initialAnswers).forEach(qId => { locks[qId] = true; });
    return locks;
  });
  const [timePerQuestion, setTimePerQuestion] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [currentViewedQuestion, setCurrentViewedQuestion] = useState<string | null>(null);

  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);
  const questionStartTimeRef = useRef<number>(Date.now());
  const isSubmittingRef = useRef<boolean>(false);
  const submitExamRef = useRef<(isAuto: boolean) => void>(() => {});
  
  // Server-authoritative timer - use ref to avoid stale closure
  const handleTimeUp = useCallback(() => {
    if (!isSubmittingRef.current) {
      submitExamRef.current(true);
    }
  }, []);

  const {
    timeRemaining,
    clearTimers,
  } = useExamTimer({
    attemptId: attempt?.id || null,
    startedAt: attempt?.started_at || null,
    durationMinutes: exam.duration_minutes,
    onTimeUp: handleTimeUp,
    enabled: true,
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const saveProgress = useCallback(async () => {
    if (!attempt) return;
    await supabase
      .from("exam_attempts")
      .update({
        answers,
        time_remaining_seconds: timeRemaining,
        time_per_question: timePerQuestion,
      })
      .eq("id", attempt.id);
  }, [attempt, answers, timeRemaining, timePerQuestion]);

  const submitExam = async (isAutoSubmit = false) => {
    if (!exam || !attempt || submitting || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    
    // Clear timers
    clearTimers();
    if (autoSaveRef.current) {
      clearInterval(autoSaveRef.current);
      autoSaveRef.current = null;
    }

    let score = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    // Fetch correct answers based on exam type
    let questionData: any[] | null = null;

    if (examType === "test" && selectedSubjects.length > 0) {
      // For test exams, use test_exam_subject_questions table
      const { data } = await supabase
        .from("test_exam_subject_questions")
        .select("question_id, marks, questions(correct_answer, options)")
        .eq("exam_id", exam.id)
        .in("subject_id", selectedSubjects);
      questionData = data;
    } else {
      // For regular exams, use exam_questions table
      const { data } = await supabase
        .from("exam_questions")
        .select("question_id, marks, questions(correct_answer, options)")
        .eq("exam_id", exam.id);
      questionData = data;
    }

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
      // Don't clear timers on failure - let user retry
      // Restart auto-save so progress isn't lost
      if (!autoSaveRef.current) {
        autoSaveRef.current = setInterval(saveProgress, 30000);
      }
      return;
    }

    toast.success(isAutoSubmit ? "সময় শেষ! পরীক্ষা স্বয়ংক্রিয়ভাবে সাবমিট হয়েছে" : "পরীক্ষা সাবমিট হয়েছে!");
    
    // Use proper redirect URL based on exam type
    const resultsUrl = getExamResultsUrl(coursename, examname, examType);
    navigate(resultsUrl, { replace: true });
  };

  // Keep submitExamRef in sync
  useEffect(() => {
    submitExamRef.current = submitExam;
  });


  // Auto-save effect
  useEffect(() => {
    if (!attempt) return;
    autoSaveRef.current = setInterval(saveProgress, 30000);
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [attempt, saveProgress]);

  // Save on page unload with confirmation
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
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

  // Handle leave exam
  const handleLeaveExam = () => {
    saveProgress();
    navigate("/examportal");
  };

  const handleAnswerChange = (questionId: string, value: string) => {
    // If answer is already locked, don't allow changes
    if (lockedAnswers[questionId]) {
      return;
    }
    
    // Set the answer
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    
    // Lock the answer immediately
    setLockedAnswers((prev) => ({ ...prev, [questionId]: true }));
    
    // Save to database immediately
    if (attempt) {
      supabase
        .from("exam_attempts")
        .update({
          answers: { ...answers, [questionId]: value },
          time_remaining_seconds: timeRemaining,
        })
        .eq("id", attempt.id)
        .then(({ error }) => {
          if (error) {
            toast.error("উত্তর সেভ হয়নি! আবার চেষ্টা করুন।");
            // Unlock the answer so user can retry
            setLockedAnswers((prev) => {
              const next = { ...prev };
              delete next[questionId];
              return next;
            });
            setAnswers((prev) => {
              const next = { ...prev };
              delete next[questionId];
              return next;
            });
          }
        });
    }
  };

  const answeredCount = Object.keys(answers).length;
  const progressPercent = (answeredCount / questions.length) * 100;

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Sticky Header */}
      <div className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-semibold">{exam.name}</h1>
              <p className="text-sm text-muted-foreground">
                উত্তর দেওয়া হয়েছে: {answeredCount}/{questions.length}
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
              
              <div
                className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg ${
                  timeRemaining < 300 ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                }`}
              >
                <Clock className="w-4 md:w-5 h-4 md:h-5" />
                <span className="font-mono font-bold text-sm md:text-base">{formatTime(timeRemaining)}</span>
              </div>
            </div>
          </div>
          <Progress value={progressPercent} className="h-1 mt-3" />
        </div>
      </div>

      {/* Questions List */}
      <div className="pt-28 px-1 md:px-4">
        <div className="mx-auto max-w-3xl space-y-6 w-[98%] md:w-[95%]">
          {questions.map((question, index) => (
            <Card 
              key={question.id} 
              className={`transition-all overflow-hidden ${answers[question.id] ? "border-success/50 bg-success/5" : ""}`}
            >
              <CardContent className="p-3 md:p-6 overflow-hidden">
                {/* Question Header */}
                <div className="flex items-start gap-4 mb-4 overflow-hidden">
                  <div className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center font-bold text-lg ${
                    answers[question.id] 
                      ? "bg-success text-success-foreground" 
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline">{question.marks} মার্কস</Badge>
                      {answers[question.id] && (
                        <CheckCircle className="w-4 h-4 text-success" />
                      )}
                    </div>
                    <div className="overflow-hidden">
                      <MathText text={question.question_text} className="text-sm md:text-base leading-relaxed break-all whitespace-pre-wrap" />
                    </div>
                    {/* Question Image */}
                    {question.image_url && (
                      <div className="mt-3">
                        <img 
                          src={question.image_url} 
                          alt="Question image" 
                          className="max-w-full h-auto rounded-lg border"
                          style={{ maxHeight: '300px' }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Options */}
                <RadioGroup
                  value={answers[question.id] || ""}
                  onValueChange={(value) => handleAnswerChange(question.id, value)}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 ml-0 md:ml-14"
                  disabled={lockedAnswers[question.id]}
                >
                  {question.options.map((option) => {
                    const isLocked = lockedAnswers[question.id];
                    const isSelected = answers[question.id] === option.key;
                    
                    return (
                      <div
                        key={option.key}
                        className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                          isLocked 
                            ? isSelected 
                              ? "border-success bg-success/10 cursor-not-allowed" 
                              : "border-border bg-muted/30 cursor-not-allowed opacity-60"
                            : isSelected
                              ? "border-primary bg-primary/10 shadow-sm cursor-pointer"
                              : "border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer"
                        }`}
                        onClick={() => !isLocked && handleAnswerChange(question.id, option.key)}
                      >
                        <RadioGroupItem value={option.key} id={`q${question.id}-opt${option.key}`} className="mt-0.5" disabled={isLocked} />
                        <span className={`w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-sm font-bold ${
                          isSelected
                            ? isLocked ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {option.key.toUpperCase()}
                        </span>
                        <Label htmlFor={`q${question.id}-opt${option.key}`} className={`flex-1 pt-0.5 ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`} style={{ overflowWrap: 'anywhere' }}>
                          <MathText text={option.value} />
                        </Label>
                        {isLocked && isSelected && (
                          <Lock className="w-4 h-4 text-success shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </RadioGroup>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Fixed Submit Button */}
      <div className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-border">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between max-w-3xl mx-auto">
            <p className="text-sm text-muted-foreground">
              {answeredCount}/{questions.length} উত্তর দেওয়া হয়েছে
            </p>
            <Button
              onClick={() => submitExam(false)}
              className="bg-gradient-primary hover:opacity-90 px-8"
              disabled={submitting}
            >
              {submitting ? <LoadingSpinner size="sm" /> : "সাবমিট করুন"}
            </Button>
          </div>
        </div>
      </div>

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

export default ExamFormatSequential;
