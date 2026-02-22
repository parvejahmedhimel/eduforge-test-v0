import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import TestExamSubjectSelection from "@/components/exam/TestExamSubjectSelection";
import ExamFormatSequential from "@/components/exam/ExamFormatSequential";
import { toast } from "sonner";
import { normalizeQuestionOptions, isCorrectAnswer } from "@/lib/questionOptions";
import { ArrowLeft, AlertCircle, BookOpen } from "lucide-react";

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
  subject_id: string;
  subject_name: string;
}

interface ExamAttempt {
  id: string;
  answers: Record<string, string>;
  time_remaining_seconds: number | null;
  started_at: string;
}

const TestExamPage = () => {
  const { coursename, examname } = useParams<{ coursename: string; examname: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  // Support both old format (practice=1) and new format (status=practice)
  const isPractice = searchParams.get("status") === "practice" || searchParams.get("practice") === "1";
  const { user, profileCompletionPercent, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  
  // Subject selection phase
  const [showSubjectSelection, setShowSubjectSelection] = useState(false);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [examStarted, setExamStarted] = useState(false);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [examInitialized, setExamInitialized] = useState(false);

  // Fetch exam data
  useEffect(() => {
    if (examInitialized) return;
    if (authLoading) return;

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

      // Check enrollment
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id, course_id")
        .eq("user_id", user.id)
        .eq("course_id", courseData.id)
        .maybeSingle();

      // Fetch exam
      const { data: examData } = await supabase
        .from("exams")
        .select("id, name, slug, duration_minutes, total_marks, negative_marking, exam_type, exam_format, course_id, start_time, end_time")
        .eq("slug", examname)
        .eq("exam_type", "test")
        .eq("is_active", true)
        .maybeSingle();

      if (!examData) {
        toast.error("পরীক্ষা পাওয়া যায়নি");
        navigate("/dashboard");
        return;
      }

      // Check access
      let hasAccess = false;
      if (enrollment && examData.course_id === courseData.id) {
        hasAccess = true;
      }

      if (!hasAccess) {
        const { data: examCourses } = await supabase
          .from("exam_courses")
          .select("course_id")
          .eq("exam_id", examData.id);

        if (examCourses && examCourses.length > 0) {
          const linkedCourseIds = examCourses.map((ec: any) => ec.course_id);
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

      const examWithFormat = {
        ...examData,
        exam_format: (examData as any).exam_format || "quiz",
      } as Exam;

      // Check if test exam time window is valid
      const now = new Date();
      const isInTimeWindow = examWithFormat.start_time && examWithFormat.end_time &&
        now >= new Date(examWithFormat.start_time) && 
        now <= new Date(examWithFormat.end_time);

      // Block if hasn't started
      if (examWithFormat.start_time && now < new Date(examWithFormat.start_time)) {
        toast.error("এই পরীক্ষা এখনও শুরু হয়নি");
        navigate("/examportal");
        return;
      }

      // Check for existing submitted attempt during time window
      if (isInTimeWindow && !isPractice) {
        const { data: submittedAttempt } = await supabase
          .from("exam_attempts")
          .select("id")
          .eq("user_id", user.id)
          .eq("exam_id", examWithFormat.id)
          .eq("is_submitted", true)
          .maybeSingle();

        if (submittedAttempt) {
          setAlreadyAttempted(true);
          setExam(examWithFormat);
          setExamInitialized(true);
          setLoading(false);
          return;
        }
      }

      // Check for existing unsubmitted attempt - use limit(1) to handle multiple rows gracefully
      const { data: existingAttempts } = await supabase
        .from("exam_attempts")
        .select("*")
        .eq("user_id", user.id)
        .eq("exam_id", examWithFormat.id)
        .eq("is_submitted", false)
        .order("created_at", { ascending: false })
        .limit(1);

      const existingAttempt = existingAttempts?.[0];

      setExam(examWithFormat);

      if (existingAttempt) {
        // Check if this attempt's time has already expired
        const started = new Date(existingAttempt.started_at).getTime();
        const endTime = started + examWithFormat.duration_minutes * 60 * 1000;
        const isTimeExpired = Date.now() > endTime;

        if (isTimeExpired) {
          // Auto-submit the expired attempt with calculated scores
          const { data: questionData } = await supabase
            .from("test_exam_subject_questions")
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

          // For practice mode, show subject selection for a fresh attempt
          if (isPractice) {
            setShowSubjectSelection(true);
            setExamInitialized(true);
            setLoading(false);
            return;
          } else {
            // Show already attempted for non-practice
            setAlreadyAttempted(true);
            setExamInitialized(true);
            setLoading(false);
            return;
          }
        }

        // Resume existing attempt - time still valid
        setAttempt({
          ...existingAttempt,
          answers: (existingAttempt.answers as Record<string, string>) || {},
        });
        setAnswers((existingAttempt.answers as Record<string, string>) || {});
        setTimeRemaining(existingAttempt.time_remaining_seconds || examWithFormat.duration_minutes * 60);
        
        // Fetch questions for this attempt
        await fetchQuestionsForResume(examWithFormat.id);
        setExamStarted(true);
        
        // Update URL with exam-status
        setSearchParams((prev) => {
          prev.set("exam-status", "true");
          return prev;
        });
      } else {
        // New attempt - show subject selection
        setShowSubjectSelection(true);
      }

      setExamInitialized(true);
      setLoading(false);
    };

    fetchExamData();
  }, [authLoading, user, coursename, examname, navigate, profileCompletionPercent, isPractice, setSearchParams]);

  const fetchQuestionsForResume = async (examId: string) => {
    const { data: questionsData } = await supabase
      .from("test_exam_subject_questions")
      .select("question_id, marks, question_order, subject_id, subjects(name), questions(id, question_text, options, is_latex, image_url)")
      .eq("exam_id", examId)
      .order("subject_id")
      .order("question_order");

    if (questionsData) {
      const formattedQuestions = questionsData.map((q: any) => ({
        id: q.questions.id,
        question_text: q.questions.question_text,
        options: normalizeQuestionOptions(q.questions?.options),
        is_latex: q.questions.is_latex,
        marks: q.marks,
        order: q.question_order,
        image_url: q.questions.image_url,
        subject_id: q.subject_id,
        subject_name: q.subjects?.name || "Unknown",
      }));
      
      setQuestions(formattedQuestions);
      setSelectedSubjects([...new Set(formattedQuestions.map(q => q.subject_id))]);
    }
  };

  const handleSubjectSelectionProceed = async (
    selected: string[],
    skipped: string[],
    replacements: Record<string, string>
  ) => {
    if (!exam || !user) return;

    setSelectedSubjects(selected);

    // Fetch questions for selected subjects
    const { data: questionsData } = await supabase
      .from("test_exam_subject_questions")
      .select("question_id, marks, question_order, subject_id, subjects(name), questions(id, question_text, options, is_latex, image_url)")
      .eq("exam_id", exam.id)
      .in("subject_id", selected)
      .order("subject_id")
      .order("question_order");

    if (!questionsData || questionsData.length === 0) {
      toast.error("এই পরীক্ষায় কোনো প্রশ্ন নেই");
      return;
    }

    const formattedQuestions = questionsData.map((q: any) => ({
      id: q.questions.id,
      question_text: q.questions.question_text,
      options: normalizeQuestionOptions(q.questions?.options),
      is_latex: q.questions.is_latex,
      marks: q.marks,
      order: q.question_order,
      image_url: q.questions.image_url,
      subject_id: q.subject_id,
      subject_name: q.subjects?.name || "Unknown",
    }));

    setQuestions(formattedQuestions);

    // Create new attempt
    const isExpired = exam.end_time && new Date(exam.end_time) < new Date();
    
    const { data: newAttempt, error } = await supabase
      .from("exam_attempts")
      .insert({
        user_id: user.id,
        exam_id: exam.id,
        time_remaining_seconds: exam.duration_minutes * 60,
        answers: {},
        is_excluded_from_leaderboard: isPractice || isExpired,
      })
      .select()
      .single();

    if (error || !newAttempt) {
      toast.error("পরীক্ষা শুরু করতে সমস্যা হয়েছে");
      return;
    }

    setAttempt({
      ...newAttempt,
      answers: {},
    });
    setTimeRemaining(exam.duration_minutes * 60);
    setShowSubjectSelection(false);
    setExamStarted(true);
    
    // Add exam-status=true to URL
    setSearchParams((prev) => {
      prev.set("exam-status", "true");
      return prev;
    });
  };

  const handleSubjectSelectionCancel = () => {
    navigate("/examportal");
  };

  if (authLoading || loading) {
    return <FullPageLoader />;
  }

  // Already attempted message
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
                  আপনি এই পরীক্ষায় ইতিমধ্যে অংশগ্রহণ করেছেন। পরীক্ষার সময়সীমা শেষ হলে প্র্যাকটিস করতে পারবেন।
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
                <Button onClick={() => navigate(`/courses/${coursename}/exams/test/${examname}/results?status=live`)}>
                  ফলাফল দেখুন
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Subject selection phase
  if (showSubjectSelection && exam) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-6 max-w-4xl">
          <div className="mb-6">
            <Button variant="ghost" size="sm" onClick={() => navigate("/examportal")}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              ফিরে যান
            </Button>
          </div>
          
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <BookOpen className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{exam.name}</h1>
                  <p className="text-sm text-muted-foreground">
                    {exam.duration_minutes} মিনিট • {exam.total_marks} মার্কস • নেগেটিভ {exam.negative_marking || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <TestExamSubjectSelection
            examId={exam.id}
            onProceed={handleSubjectSelectionProceed}
            onCancel={handleSubjectSelectionCancel}
          />
        </div>
      </Layout>
    );
  }

  if (!exam || !attempt || questions.length === 0) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12 text-center">
          <p className="text-muted-foreground">পরীক্ষা লোড হচ্ছে না...</p>
          <Button variant="outline" onClick={() => navigate("/examportal")} className="mt-4">
            পোর্টালে ফিরুন
          </Button>
        </div>
      </Layout>
    );
  }

  // Use Sequential format - all questions on one page
  return (
    <ExamFormatSequential
      exam={{
        id: exam.id,
        name: exam.name,
        duration_minutes: exam.duration_minutes,
        total_marks: exam.total_marks,
        negative_marking: exam.negative_marking,
        course_id: exam.course_id,
      }}
      questions={questions.map(q => ({
        id: q.id,
        question_text: q.question_text,
        options: q.options,
        is_latex: q.is_latex,
        marks: q.marks,
        order: q.order,
        image_url: q.image_url,
      }))}
      attempt={{
        id: attempt.id,
        answers: answers,
        time_remaining_seconds: timeRemaining,
        started_at: attempt.started_at,
      }}
      initialAnswers={answers}
      initialTimeRemaining={timeRemaining}
      coursename={coursename || ""}
      examname={examname || ""}
      examType="test"
      selectedSubjects={selectedSubjects}
    />
  );
};

export default TestExamPage;
