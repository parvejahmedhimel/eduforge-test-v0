import { useEffect, useState } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import { Skeleton } from "@/components/ui/skeleton";
import SubjectPerformanceChart from "@/components/charts/SubjectPerformanceChart";
import AnswerReviewTabs from "@/components/exam/AnswerReviewTabs";
import ExamLeaderboard from "@/components/exam/ExamLeaderboard";
import AttemptHistory from "@/components/exam/AttemptHistory";
import { isCorrectAnswer, normalizeQuestionOptions } from "@/lib/questionOptions";
import {
  Trophy,
  CheckCircle,
  XCircle,
  Target,
  Clock,
  ArrowLeft,
  Medal,
  BarChart3,
  FileText,
  Users,
  RefreshCw,
} from "lucide-react";

interface ExamResult {
  id: string;
  score: number;
  correct_count: number;
  wrong_count: number;
  skipped_count: number;
  started_at: string;
  ended_at: string;
  answers: Record<string, string>;
  time_per_question: Record<string, number>;
}

interface Exam {
  id: string;
  name: string;
  total_marks: number;
  show_leaderboard: boolean;
  exam_type: string;
  end_time: string | null;
  merit_public: boolean;
}

interface AttemptForHistory {
  id: string;
  score: number;
  correct_count: number;
  wrong_count: number;
  ended_at: string;
}

interface Question {
  id: string;
  question_text: string;
  options: { key: string; value: string }[];
  correct_answer: string;
  explanation: string | null;
  is_latex: boolean;
  subjects: { name: string } | null;
  image_url?: string | null;
}

interface LeaderboardEntry {
  rank: number;
  unicode_id: string;
  full_name: string | null;
  score: number;
  correct_count: number;
  profile_photo_url?: string | null;
}

interface SubjectScore {
  subject: string;
  score: number;
  total: number;
  percentage: number;
}

const ExamResults = () => {
  const { coursename, examname } = useParams<{ coursename: string; examname: string }>();
  const [searchParams] = useSearchParams();
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Exam | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [subjectScores, setSubjectScores] = useState<SubjectScore[]>([]);
  const [allAttempts, setAllAttempts] = useState<AttemptForHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [canRetake, setCanRetake] = useState(false);
  
  // URL param for default tab
  const meritParam = searchParams.get("merit");
  const resultParam = searchParams.get("result");
  const defaultTab = meritParam === "leaderboard" ? "leaderboard" 
    : resultParam === "answer" ? "answers" 
    : "performance";

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    const fetchResults = async () => {
      // Fetch course
      const { data: courseData } = await supabase
        .from("courses")
        .select("id")
        .eq("slug", coursename)
        .maybeSingle();

      if (!courseData) {
        navigate("/courses");
        return;
      }

      // Fetch exam by slug (don't filter by course_id because of multi-course support)
      const { data: examData } = await supabase
        .from("exams")
        .select("id, name, total_marks, show_leaderboard, exam_type, end_time, merit_public")
        .eq("slug", examname)
        .maybeSingle();

      if (!examData) {
        navigate("/dashboard");
        return;
      }

      const examWithMerit = examData as unknown as Exam;
      setExam(examWithMerit);

      // Determine if retake is allowed
      const isLiveExamExpired = examWithMerit.exam_type === "live" && examWithMerit.end_time 
        ? new Date(examWithMerit.end_time) < new Date() 
        : false;
      const isPracticeOrTest = examWithMerit.exam_type === "practice";
      setCanRetake(isPracticeOrTest || isLiveExamExpired);

      // Fetch ALL user's attempts for history
      const { data: allAttemptsData } = await supabase
        .from("exam_attempts")
        .select("id, score, correct_count, wrong_count, ended_at")
        .eq("user_id", user.id)
        .eq("exam_id", examData.id)
        .eq("is_submitted", true)
        .order("ended_at", { ascending: false });

      if (allAttemptsData && allAttemptsData.length > 0) {
        setAllAttempts(allAttemptsData.map((a: any) => ({
          id: a.id,
          score: a.score || 0,
          correct_count: a.correct_count || 0,
          wrong_count: a.wrong_count || 0,
          ended_at: a.ended_at,
        })));
      }

      // Fetch most recent result for display
      const { data: resultData } = await supabase
        .from("exam_attempts")
        .select("*")
        .eq("user_id", user.id)
        .eq("exam_id", examData.id)
        .eq("is_submitted", true)
        .order("ended_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!resultData) {
        navigate(`/courses/${coursename}/${examname}`);
        return;
      }

      setResult({
        ...resultData,
        answers: (resultData.answers as Record<string, string>) || {},
        time_per_question: (resultData as any).time_per_question as Record<string, number> || {},
        skipped_count: (resultData as any).skipped_count || 0,
      });

      // Fetch exam questions with subject info
      const { data: examQuestions } = await supabase
        .from("exam_questions")
        .select(`
          question_id,
          marks,
          question_order,
          questions!inner(
            id,
            question_text,
            options,
            correct_answer,
            explanation,
            is_latex,
            image_url,
            subject_id,
            subjects(name)
          )
        `)
        .eq("exam_id", examData.id)
        .order("question_order");

      if (examQuestions && resultData) {
        const answers = (resultData.answers as Record<string, string>) || {};
        const subjectMap: Record<string, { correct: number; total: number }> = {};
        const questionsList: Question[] = [];

        examQuestions.forEach((eq: any) => {
          const question = eq.questions;
          const subjectName = question.subjects?.name || "অন্যান্য";
          const normalizedOptions = normalizeQuestionOptions(question.options);
          
          // Build questions list - keep original options format
          questionsList.push({
            id: question.id,
            question_text: question.question_text,
            options: normalizedOptions,
            correct_answer: question.correct_answer,
            explanation: question.explanation,
            is_latex: question.is_latex,
            subjects: question.subjects,
            image_url: question.image_url,
          });
          
          // Calculate subject scores
          if (!subjectMap[subjectName]) {
            subjectMap[subjectName] = { correct: 0, total: 0 };
          }
          
          subjectMap[subjectName].total += eq.marks || 1;
          if (isCorrectAnswer(answers[question.id], question.correct_answer, question.options)) {
            subjectMap[subjectName].correct += eq.marks || 1;
          }
        });

        setQuestions(questionsList);

        const scores: SubjectScore[] = Object.entries(subjectMap).map(([subject, data]) => ({
          subject,
          score: data.correct,
          total: data.total,
          percentage: Math.round((data.correct / data.total) * 100),
        }));

        setSubjectScores(scores);
      }

      // Fetch leaderboard if applicable - for Live/Test exams when merit_public OR exam has ended
      const isExamEnded = examData.end_time && new Date(examData.end_time) < new Date();
      const shouldFetchLeaderboard = (examData.exam_type === "live" || examData.exam_type === "test") 
        && (examData.merit_public || isExamEnded);
      
      if (shouldFetchLeaderboard) {
        // Fetch all attempts to build leaderboard with first non-excluded attempt per user
        // Note: is_excluded_from_leaderboard can be NULL (treat as false) or true
        const { data: leaderboardData } = await supabase
          .from("exam_attempts")
          .select(`
            score,
            correct_count,
            user_id,
            started_at,
            is_excluded_from_leaderboard
          `)
          .eq("exam_id", examData.id)
          .eq("is_submitted", true)
          .order("started_at", { ascending: true }); // Get first attempts

        if (leaderboardData && leaderboardData.length > 0) {
          // Group by user_id and take only the first NON-EXCLUDED attempt per user
          // Exclude attempts where is_excluded_from_leaderboard is true
          const firstAttemptPerUser = new Map<string, any>();
          leaderboardData.forEach((entry: any) => {
            // Skip if already have attempt for this user OR if this attempt is excluded
            if (firstAttemptPerUser.has(entry.user_id)) return;
            if (entry.is_excluded_from_leaderboard === true) return;
            // is_excluded_from_leaderboard is null or false - include it
            firstAttemptPerUser.set(entry.user_id, entry);
          });

          // Convert to array and sort by score
          const sortedAttempts = Array.from(firstAttemptPerUser.values())
            .sort((a, b) => b.score - a.score);

          // Fetch profiles separately
          const userIds = sortedAttempts.map((entry: any) => entry.user_id);
          const { data: profilesData } = await supabase
            .from("profiles")
            .select("user_id, unicode_id, full_name, profile_photo_url")
            .in("user_id", userIds);

          const profilesMap = new Map(
            (profilesData || []).map((p: any) => [p.user_id, p])
          );

          const entries: LeaderboardEntry[] = sortedAttempts.map((entry: any, index: number) => {
            const userProfile = profilesMap.get(entry.user_id);
            return {
              rank: index + 1,
              unicode_id: userProfile?.unicode_id || "N/A",
              full_name: userProfile?.full_name || "অজানা",
              score: entry.score || 0,
              correct_count: entry.correct_count || 0,
              profile_photo_url: userProfile?.profile_photo_url || null,
            };
          });

          setLeaderboard(entries);

          // Find user's rank
          const userEntry = entries.find((e) => e.unicode_id === profile?.unicode_id);
          if (userEntry) {
            setUserRank(userEntry.rank);
          }
        }
      }

      setLoading(false);
    };

    fetchResults();
  }, [authLoading, user, coursename, examname, navigate, profile]);

  if (loading || authLoading) {
    return (
      <Layout>
        <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
          <div className="container mx-auto px-4 max-w-5xl space-y-6">
            {/* Back link skeleton */}
            <Skeleton className="h-4 w-40" />
            {/* Result header skeleton */}
            <Card className="border-primary/20 overflow-hidden">
              <div className="h-2 bg-gradient-primary" />
              <div className="p-6 md:p-8 text-center space-y-4">
                <Skeleton className="w-20 h-20 rounded-full mx-auto" />
                <Skeleton className="h-6 w-48 mx-auto" />
                <Skeleton className="h-4 w-24 mx-auto" />
                <Skeleton className="h-12 w-32 mx-auto" />
              </div>
            </Card>
            {/* Stats skeleton */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4">
              {[...Array(5)].map((_, i) => (
                <Card key={i}>
                  <div className="p-4 text-center space-y-2">
                    <Skeleton className="w-8 h-8 mx-auto rounded" />
                    <Skeleton className="h-6 w-12 mx-auto" />
                    <Skeleton className="h-3 w-16 mx-auto" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!exam || !result) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <p>ফলাফল পাওয়া যায়নি</p>
        </div>
      </Layout>
    );
  }

  const accuracy = result.correct_count + result.wrong_count > 0
    ? Math.round((result.correct_count / (result.correct_count + result.wrong_count)) * 100)
    : 0;

  const scorePercent = Math.round((result.score / exam.total_marks) * 100);

  // Check if answers should be shown (for live exams, only when merit_public is true)
  const showAnswers = exam.exam_type !== "live" || exam.merit_public;

  return (
    <Layout>
      <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4 max-w-5xl">
          {/* Back Button */}
          <Link
            to="/examportal"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            পরীক্ষা পোর্টালে ফিরে যান
          </Link>

          {/* Result Header */}
          <Card className="mb-8 border-primary/20 overflow-hidden">
            <div className="h-2 bg-gradient-primary" />
            <CardContent className="p-6 md:p-8 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-4">
                <Trophy className="w-10 h-10 text-primary" />
              </div>
              <h1 className="text-xl md:text-2xl font-bold mb-2">{exam.name}</h1>
              <p className="text-muted-foreground mb-6">আপনার ফলাফল</p>

              <div className="text-4xl md:text-5xl font-bold gradient-text mb-2">
                {result.score}/{exam.total_marks}
              </div>
              <Badge
                variant={scorePercent >= 80 ? "default" : scorePercent >= 50 ? "secondary" : "destructive"}
                className="text-sm px-4 py-1"
              >
                {scorePercent}%
              </Badge>

              {userRank && exam.merit_public && (
                <div className="mt-4 flex items-center justify-center gap-2 text-muted-foreground">
                  <Medal className="w-5 h-5 text-warning" />
                  <span>র‍্যাংক: {userRank}</span>
                </div>
              )}

              {/* Retake Button */}
              {canRetake && (
                <div className="mt-6">
                  <Link to={`/courses/${coursename}/exams/${exam.exam_type}/${examname}?status=practice`}>
                    <Button className="bg-gradient-primary hover:opacity-90 gap-2">
                      <RefreshCw className="w-4 h-4" />
                      আবার পরীক্ষা দিন
                    </Button>
                  </Link>
                  {exam.exam_type === "live" && (
                    <p className="text-xs text-muted-foreground mt-2">
                      * এই প্রচেষ্টা লিডারবোর্ডে গণনা হবে না
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4 mb-8">
            <Card>
              <CardContent className="p-4 text-center">
                <CheckCircle className="w-6 md:w-8 h-6 md:h-8 mx-auto text-success mb-2" />
                <div className="text-xl md:text-2xl font-bold">{result.correct_count}</div>
                <p className="text-xs md:text-sm text-muted-foreground">সঠিক</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <XCircle className="w-6 md:w-8 h-6 md:h-8 mx-auto text-destructive mb-2" />
                <div className="text-xl md:text-2xl font-bold">{result.wrong_count}</div>
                <p className="text-xs md:text-sm text-muted-foreground">ভুল</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Target className="w-6 md:w-8 h-6 md:h-8 mx-auto text-muted-foreground mb-2" />
                <div className="text-xl md:text-2xl font-bold">{result.skipped_count || (questions.length - result.correct_count - result.wrong_count)}</div>
                <p className="text-xs md:text-sm text-muted-foreground">স্কিপ</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Target className="w-6 md:w-8 h-6 md:h-8 mx-auto text-primary mb-2" />
                <div className="text-xl md:text-2xl font-bold">{accuracy}%</div>
                <p className="text-xs md:text-sm text-muted-foreground">সঠিকতা</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Clock className="w-6 md:w-8 h-6 md:h-8 mx-auto text-info mb-2" />
                <div className="text-xl md:text-2xl font-bold">
                  {result.started_at && result.ended_at
                    ? Math.round(
                        (new Date(result.ended_at).getTime() - new Date(result.started_at).getTime()) / 60000
                      )
                    : 0}
                </div>
                <p className="text-xs md:text-sm text-muted-foreground">মিনিট</p>
              </CardContent>
            </Card>
          </div>

          {/* Tabs for different sections */}
          <Tabs defaultValue={defaultTab} className="space-y-6">
            <TabsList className="w-full grid grid-cols-3">
              <TabsTrigger value="performance" className="gap-2">
                <BarChart3 className="w-4 h-4 hidden md:inline" />
                পারফরম্যান্স
              </TabsTrigger>
              <TabsTrigger value="answers" className="gap-2">
                <FileText className="w-4 h-4 hidden md:inline" />
                উত্তর দেখুন
              </TabsTrigger>
              <TabsTrigger value="leaderboard" className="gap-2">
                <Users className="w-4 h-4 hidden md:inline" />
                মেরিট
              </TabsTrigger>
            </TabsList>

            {/* Performance Tab */}
            <TabsContent value="performance">
              {subjectScores.length > 0 ? (
                <SubjectPerformanceChart data={subjectScores} />
              ) : (
                <Card>
                  <CardContent className="p-8 text-center">
                    <BarChart3 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">বিষয়ভিত্তিক ডেটা পাওয়া যায়নি</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Answers Tab */}
            <TabsContent value="answers">
              {showAnswers ? (
                <AnswerReviewTabs
                  questions={questions}
                  answers={result.answers}
                  showCorrectAnswers={true}
                  timePerQuestion={result.time_per_question}
                />
              ) : (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Clock className="w-12 h-12 mx-auto text-warning mb-4" />
                    <h3 className="text-lg font-semibold mb-2">পরীক্ষা শেষ হওয়ার জন্য অপেক্ষা করুন</h3>
                    <p className="text-muted-foreground">
                      লাইভ পরীক্ষা চলাকালীন সঠিক উত্তর দেখা যাবে না
                    </p>
                    {exam.end_time && (
                      <p className="text-sm text-primary mt-3 font-medium">
                        পরীক্ষা শেষ হবে: {new Date(exam.end_time).toLocaleString("bn-BD")}
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Leaderboard Tab */}
            <TabsContent value="leaderboard">
              {exam.exam_type === "live" || exam.exam_type === "test" ? (
                // Check if exam has ended OR merit_public is true
                (exam.end_time && new Date(exam.end_time) < new Date()) || exam.merit_public ? (
                  <ExamLeaderboard
                    entries={leaderboard}
                    currentUserUnicodeId={profile?.unicode_id}
                    showMerit={true}
                    examType={exam.exam_type}
                    examName={exam.name}
                  />
                ) : (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <Clock className="w-12 h-12 mx-auto text-warning mb-4" />
                      <h3 className="text-lg font-semibold mb-2">পরীক্ষা শেষ হলে মেরিট লিস্ট দেখা যাবে</h3>
                      <p className="text-muted-foreground">
                        পরীক্ষার সময় শেষ হলে এখানে র‍্যাংকিং দেখা যাবে
                      </p>
                      {exam.end_time && (
                        <p className="text-sm text-primary mt-3 font-medium">
                          পরীক্ষা শেষ হবে: {new Date(exam.end_time).toLocaleString("bn-BD")}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                )
              ) : (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      এই পরীক্ষায় লিডারবোর্ড নেই
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>

          {/* Attempt History for Practice/Expired Live Exams */}
          {allAttempts.length > 1 && (
            <div className="mt-8">
              <AttemptHistory
                attempts={allAttempts}
                totalMarks={exam.total_marks}
                currentAttemptId={result.id}
              />
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ExamResults;
