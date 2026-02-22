import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getExamUrl, getExamResultsUrl, getExamLeaderboardUrl } from "@/lib/examUrls";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import LiveExamCountdown from "@/components/exam/LiveExamCountdown";
import LiveExamWarningDialog from "@/components/exam/LiveExamWarningDialog";
import ActiveRoutineCard from "@/components/ActiveRoutineCard";
import InstallPromptBanner from "@/components/pwa/InstallPromptBanner";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { PullToRefreshIndicator } from "@/components/ui/pull-to-refresh";
import { StatsGridSkeleton, ExamListSkeleton, RecentResultsSkeleton } from "@/components/skeletons/ExamListSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BookOpen,
  Trophy,
  Target,
  Clock,
  PlayCircle,
  CheckCircle,
  XCircle,
  TrendingUp,
  Award,
  BarChart3,
  Calendar,
  Timer,
  ChevronRight,
  Star,
  Zap,
  Eye,
  MinusCircle,
  History,
  RefreshCw,
  Sparkles,
  FileText,
  Crown,
} from "lucide-react";

interface Enrollment {
  id: string;
  course_id: string;
  courses: {
    id: string;
    name: string;
    slug: string;
    thumbnail_url: string | null;
  };
}

interface Exam {
  id: string;
  name: string;
  slug: string;
  exam_type: string;
  duration_minutes: number;
  total_marks: number;
  start_time: string | null;
  end_time: string | null;
  course_id: string;
  courses: {
    name: string;
    slug: string;
  };
}

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  score: number;
}

interface ExamAttempt {
  id: string;
  exam_id: string;
  score: number | null;
  correct_count: number;
  wrong_count: number;
  is_submitted: boolean;
  started_at: string;
  ended_at: string | null;
  exams: {
    name: string;
    slug: string;
    total_marks: number;
    course_id: string;
    exam_type: string;
    negative_marking: number;
    end_time: string | null;
    courses: {
      name: string;
      slug: string;
    };
  };
}

const ExamPortal = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [attemptRanks, setAttemptRanks] = useState<Record<string, number>>({});
  const [examCourseMap, setExamCourseMap] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedLiveExam, setSelectedLiveExam] = useState<Exam | null>(null);
  const [showLiveWarning, setShowLiveWarning] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;
    
    // Fetch enrollments
    const { data: enrollmentData } = await supabase
      .from("enrollments")
      .select("id, course_id, courses(id, name, slug, thumbnail_url)")
      .eq("user_id", user.id);

    if (enrollmentData) {
      setEnrollments(enrollmentData as unknown as Enrollment[]);

      // Fetch exams for enrolled courses (both direct course_id and via exam_courses junction)
      const courseIds = enrollmentData.map((e: any) => e.course_id);
      if (courseIds.length > 0) {
        // Fetch exams directly linked to courses
        const { data: directExams } = await supabase
          .from("exams")
          .select("id, name, slug, exam_type, duration_minutes, total_marks, start_time, end_time, course_id, courses(name, slug)")
          .in("course_id", courseIds)
          .eq("is_active", true);
        
        // Fetch exams via exam_courses junction table with course mapping
        const { data: junctionData } = await supabase
          .from("exam_courses")
          .select("exam_id, course_id")
          .in("course_id", courseIds);
        
        // Build exam -> courses mapping
        const examCourses: Record<string, string[]> = {};
        if (junctionData) {
          junctionData.forEach((j: any) => {
            if (!examCourses[j.exam_id]) {
              examCourses[j.exam_id] = [];
            }
            examCourses[j.exam_id].push(j.course_id);
          });
        }
        setExamCourseMap(examCourses);
        
        let allExams = directExams || [];
        
        if (junctionData && junctionData.length > 0) {
          const examIds = [...new Set(junctionData.map((j: any) => j.exam_id))];
          const existingExamIds = allExams.map(e => e.id);
          const newExamIds = examIds.filter(id => !existingExamIds.includes(id));
          
          if (newExamIds.length > 0) {
            const { data: junctionExams } = await supabase
              .from("exams")
              .select("id, name, slug, exam_type, duration_minutes, total_marks, start_time, end_time, course_id, courses(name, slug)")
              .in("id", newExamIds)
              .eq("is_active", true);
            
            if (junctionExams) {
              allExams = [...allExams, ...junctionExams];
            }
          }
        }
        
        // Sort by start_time descending
        allExams.sort((a, b) => {
          const aTime = a.start_time ? new Date(a.start_time).getTime() : 0;
          const bTime = b.start_time ? new Date(b.start_time).getTime() : 0;
          return bTime - aTime;
        });
        
        setExams(allExams as unknown as Exam[]);
      }
    }

    // Fetch exam attempts with course info and exam type
    const { data: attemptData } = await supabase
      .from("exam_attempts")
      .select(`
        id, exam_id, score, correct_count, wrong_count, is_submitted, started_at, ended_at,
        exams(name, slug, total_marks, course_id, exam_type, negative_marking, end_time, courses(name, slug))
      `)
      .eq("user_id", user.id)
      .eq("is_submitted", true)
      .order("ended_at", { ascending: false });

    if (attemptData) {
      setAttempts(attemptData as unknown as ExamAttempt[]);

      // Batch-fetch ranks: single query for all exam scores instead of N+1
      const ranks: Record<string, number> = {};
      const uniqueExamIds = [...new Set(attemptData.map((a: any) => a.exam_id))];
      
      if (uniqueExamIds.length > 0) {
        const { data: allScores } = await supabase
          .from("exam_attempts")
          .select("exam_id, user_id, score")
          .in("exam_id", uniqueExamIds)
          .eq("is_submitted", true)
          .order("score", { ascending: false });

        if (allScores) {
          const scoresByExam: Record<string, any[]> = {};
          allScores.forEach((s: any) => {
            if (!scoresByExam[s.exam_id]) scoresByExam[s.exam_id] = [];
            scoresByExam[s.exam_id].push(s);
          });

          for (const examId of uniqueExamIds) {
            const examScores = scoresByExam[examId] || [];
            const userRank = examScores.findIndex((r: any) => r.user_id === user.id) + 1;
            if (userRank > 0) {
              ranks[examId] = userRank;
            }
          }
        }
      }
      setAttemptRanks(ranks);
    }

    setLoading(false);
  }, [user]);

  // Pull to refresh
  const { containerRef, isRefreshing, pullDistance, pullProgress } = usePullToRefresh({
    onRefresh: fetchData,
    enabled: true,
  });

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    fetchData();
  }, [user, authLoading, navigate, fetchData]);

  // Auth loading check first
  if (authLoading) {
    return (
      <Layout showFooter={false}>
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30 pb-20 md:pb-4">
          {/* Skeleton Header */}
          <div className="bg-gradient-primary text-white py-6 px-4">
            <div className="container mx-auto flex items-center gap-4">
              <Skeleton className="w-14 h-14 rounded-full bg-white/20" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-16 bg-white/20" />
                <Skeleton className="h-5 w-32 bg-white/20" />
              </div>
            </div>
          </div>
          <div className="container mx-auto px-4 py-6 space-y-6">
            <StatsGridSkeleton />
            <ExamListSkeleton count={3} />
          </div>
        </div>
      </Layout>
    );
  }

  // Show skeleton while data loading
  const showSkeleton = loading;

  if (!user || !profile) return null;

  // Stats calculations
  const totalExams = attempts.length;
  const totalCorrect = attempts.reduce((sum, a) => sum + (a.correct_count || 0), 0);
  const totalWrong = attempts.reduce((sum, a) => sum + (a.wrong_count || 0), 0);
  const totalMarks = attempts.reduce((sum, a) => sum + (a.score || 0), 0);
  const totalPossible = attempts.reduce((sum, a) => sum + (a.exams?.total_marks || 0), 0);
  const totalNegative = attempts.reduce((sum, a) => {
    const negPerQuestion = a.exams?.negative_marking || 0;
    return sum + (a.wrong_count || 0) * negPerQuestion;
  }, 0);
  const accuracy = totalCorrect + totalWrong > 0
    ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
    : 0;

  // Live and Test exams (both show in Live section when scheduled)
  const liveExams = exams.filter((e) => {
    if (e.exam_type !== "live" && e.exam_type !== "test") return false;
    if (!e.start_time || !e.end_time) return false;
    const now = new Date();
    return new Date(e.start_time) <= now && new Date(e.end_time) >= now;
  });

  // Upcoming live and test exams
  const upcomingExams = exams.filter((e) => {
    if (e.exam_type !== "live" && e.exam_type !== "test") return false;
    if (!e.start_time) return false;
    return new Date(e.start_time) > new Date();
  });

  // Group exams by course - check both direct course_id AND exam_courses junction
  const examsByCourse = enrollments.map((enrollment) => ({
    course: enrollment.courses,
    exams: exams.filter((e) => 
      e.course_id === enrollment.course_id || 
      (examCourseMap[e.id] && examCourseMap[e.id].includes(enrollment.course_id))
    ),
    attempts: attempts.filter((a) => 
      a.exams?.course_id === enrollment.course_id ||
      (a.exam_id && examCourseMap[a.exam_id] && examCourseMap[a.exam_id].includes(enrollment.course_id))
    ),
  }));

  const getTimeUntilExam = (startTime: string) => {
    const diff = new Date(startTime).getTime() - Date.now();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) return `${days} দিন ${hours} ঘন্টা`;
    if (hours > 0) return `${hours} ঘন্টা ${minutes} মিনিট`;
    return `${minutes} মিনিট`;
  };

  const handleLiveExamClick = (exam: Exam) => {
    setSelectedLiveExam(exam);
    setShowLiveWarning(true);
  };

  const handleConfirmLiveExam = () => {
    if (selectedLiveExam) {
      const url = getExamUrl(selectedLiveExam.courses.slug, selectedLiveExam.slug, selectedLiveExam.exam_type);
      navigate(url);
    }
    setShowLiveWarning(false);
  };

  return (
    <Layout showFooter={false}>
      <div ref={containerRef} className="min-h-screen pb-20 md:pb-8 relative">
        {/* Pull to Refresh Indicator */}
        <PullToRefreshIndicator 
          pullDistance={pullDistance} 
          isRefreshing={isRefreshing} 
          pullProgress={pullProgress} 
        />
        
        {/* Hero Header Section - Dashboard Style */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-primary/5 border-b border-border/50">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-primary/5 rounded-full blur-2xl" />
          
          <div className="container mx-auto px-4 py-6 md:py-8 relative z-10">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Profile Avatar */}
                <div className="relative">
                  <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden border-2 border-primary/30 shadow-lg shadow-primary/20">
                    <img
                      src={profile.profile_photo_url || `https://api.dicebear.com/7.x/initials/svg?seed=${profile.full_name || 'User'}`}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-primary rounded-full border-2 border-background flex items-center justify-center">
                    <Target className="w-3 h-3 text-white" />
                  </div>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground mb-1">পরীক্ষা পোর্টাল 🎯</p>
                  <h1 className="text-2xl md:text-3xl font-bold">
                    <span className="gradient-text">{profile.full_name || "শিক্ষার্থী"}</span>
                  </h1>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    ID: {profile.unicode_id} • {enrollments.length} কোর্স
                  </p>
                </div>
              </div>
              
              <div className="flex gap-2 w-full md:w-auto">
                <Link to="/dashboard" className="flex-1 md:flex-none">
                  <Button variant="outline" size="sm" className="w-full md:w-auto gap-2">
                    <BarChart3 className="w-4 h-4" />
                    ড্যাশবোর্ড
                  </Button>
                </Link>
                <Link to="/your-courses" className="flex-1 md:flex-none">
                  <Button className="w-full md:w-auto bg-gradient-to-r from-amber-500 to-orange-600 text-white gap-2">
                    <Crown className="w-4 h-4" />
                    প্রিমিয়াম কন্টেন্ট
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs - Enhanced */}
        <div className="sticky top-16 z-40 bg-background/95 backdrop-blur-sm border-b">
          <div className="container mx-auto">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="w-full justify-start h-12 bg-transparent border-0 p-0 gap-0 overflow-x-auto">
                <TabsTrigger 
                  value="overview" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-primary/5 rounded-none h-12 px-4 gap-2 transition-all"
                >
                  <Zap className="w-4 h-4" />
                  ওভারভিউ
                </TabsTrigger>
                <TabsTrigger 
                  value="live" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-destructive data-[state=active]:bg-destructive/5 rounded-none h-12 px-4 gap-2 transition-all"
                >
                  <PlayCircle className="w-4 h-4" />
                  লাইভ পরীক্ষা
                  {liveExams.length > 0 && (
                    <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px] h-5">
                      {liveExams.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger 
                  value="results" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-success data-[state=active]:bg-success/5 rounded-none h-12 px-4 gap-2 transition-all"
                >
                  <Trophy className="w-4 h-4" />
                  ফলাফল
                </TabsTrigger>
                <TabsTrigger 
                  value="courses" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-info data-[state=active]:bg-info/5 rounded-none h-12 px-4 gap-2 transition-all"
                >
                  <BookOpen className="w-4 h-4" />
                  কোর্স পরীক্ষা
                </TabsTrigger>
              </TabsList>

              <div className="py-4 px-1 md:py-6 md:px-4 w-[95%] mx-auto md:w-full">
                {/* PWA Install Prompt */}
                <InstallPromptBanner />

                {/* Active Routine - Show in Overview */}
                {enrollments.length > 0 && (
                  <div className="mb-6">
                    <ActiveRoutineCard 
                      courseIds={enrollments.map(e => e.course_id)}
                      compact={true}
                    />
                  </div>
                )}

                {/* Overview Tab */}
                <TabsContent value="overview" className="mt-0 space-y-6">
                  {/* Stats Grid - Enhanced */}
                  <div className="grid grid-cols-2 gap-2 md:gap-4">
                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 p-3 md:p-4 group hover:border-blue-500/40 transition-all duration-300">
                      <div className="absolute -top-4 -right-4 w-16 h-16 bg-blue-500/10 rounded-full blur-xl group-hover:bg-blue-500/20 transition-all" />
                      <div className="relative z-10">
                        <div className="p-1.5 md:p-2 rounded-lg bg-blue-500/20 w-fit mb-2 md:mb-3">
                          <Target className="w-4 h-4 md:w-5 md:h-5 text-blue-500" />
                        </div>
                        <p className="text-2xl md:text-3xl font-bold text-blue-500">{totalExams}</p>
                        <p className="text-xs md:text-sm text-muted-foreground">মোট পরীক্ষা</p>
                      </div>
                    </div>

                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 p-3 md:p-4 group hover:border-green-500/40 transition-all duration-300">
                      <div className="absolute -top-4 -right-4 w-16 h-16 bg-green-500/10 rounded-full blur-xl group-hover:bg-green-500/20 transition-all" />
                      <div className="relative z-10">
                        <div className="p-1.5 md:p-2 rounded-lg bg-green-500/20 w-fit mb-2 md:mb-3">
                          <CheckCircle className="w-4 h-4 md:w-5 md:h-5 text-green-500" />
                        </div>
                        <p className="text-2xl md:text-3xl font-bold text-green-500">{totalCorrect}</p>
                        <p className="text-xs md:text-sm text-muted-foreground">সঠিক উত্তর</p>
                      </div>
                    </div>

                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-red-500/10 to-red-600/5 border border-red-500/20 p-3 md:p-4 group hover:border-red-500/40 transition-all duration-300">
                      <div className="absolute -top-4 -right-4 w-16 h-16 bg-red-500/10 rounded-full blur-xl group-hover:bg-red-500/20 transition-all" />
                      <div className="relative z-10">
                        <div className="p-1.5 md:p-2 rounded-lg bg-red-500/20 w-fit mb-2 md:mb-3">
                          <XCircle className="w-4 h-4 md:w-5 md:h-5 text-red-500" />
                        </div>
                        <p className="text-2xl md:text-3xl font-bold text-red-500">{totalWrong}</p>
                        <p className="text-xs md:text-sm text-muted-foreground">ভুল উত্তর</p>
                      </div>
                    </div>

                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 p-3 md:p-4 group hover:border-purple-500/40 transition-all duration-300">
                      <div className="absolute -top-4 -right-4 w-16 h-16 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all" />
                      <div className="relative z-10">
                        <div className="p-1.5 md:p-2 rounded-lg bg-purple-500/20 w-fit mb-2 md:mb-3">
                          <TrendingUp className="w-4 h-4 md:w-5 md:h-5 text-purple-500" />
                        </div>
                        <p className="text-2xl md:text-3xl font-bold text-purple-500">{accuracy}%</p>
                        <p className="text-xs md:text-sm text-muted-foreground">সঠিকতা</p>
                      </div>
                    </div>
                  </div>

                  {/* Performance Summary - Enhanced */}
                  <Card className="overflow-hidden border-primary/10">
                    <CardHeader className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border/50 pb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
                          <BarChart3 className="w-5 h-5 text-primary" />
                        </div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          পারফরম্যান্স সামারি
                          <Sparkles className="w-4 h-4 text-primary/60" />
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="p-3 md:p-6">
                      <div className="grid grid-cols-2 gap-2 md:gap-4">
                        <div className="relative overflow-hidden p-3 md:p-4 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 text-center group hover:border-primary/40 transition-all">
                          <div className="absolute -top-4 -right-4 w-12 h-12 bg-primary/10 rounded-full blur-xl group-hover:bg-primary/20 transition-all" />
                          <Trophy className="w-6 h-6 md:w-8 md:h-8 mx-auto text-primary mb-1 md:mb-2" />
                          <p className="text-xl md:text-3xl font-bold text-primary">{totalMarks.toFixed(1)}</p>
                          <p className="text-xs md:text-sm text-muted-foreground">মোট প্রাপ্ত নম্বর</p>
                        </div>
                        <div className="relative overflow-hidden p-3 md:p-4 rounded-xl bg-gradient-to-br from-success/10 to-success/5 border border-success/20 text-center group hover:border-success/40 transition-all">
                          <div className="absolute -top-4 -right-4 w-12 h-12 bg-success/10 rounded-full blur-xl group-hover:bg-success/20 transition-all" />
                          <Award className="w-6 h-6 md:w-8 md:h-8 mx-auto text-success mb-1 md:mb-2" />
                          <p className="text-xl md:text-3xl font-bold text-success">{totalPossible}</p>
                          <p className="text-xs md:text-sm text-muted-foreground">মোট নম্বর</p>
                        </div>
                        <div className="relative overflow-hidden p-3 md:p-4 rounded-xl bg-gradient-to-br from-destructive/10 to-destructive/5 border border-destructive/20 text-center group hover:border-destructive/40 transition-all">
                          <div className="absolute -top-4 -right-4 w-12 h-12 bg-destructive/10 rounded-full blur-xl group-hover:bg-destructive/20 transition-all" />
                          <MinusCircle className="w-6 h-6 md:w-8 md:h-8 mx-auto text-destructive mb-1 md:mb-2" />
                          <p className="text-xl md:text-3xl font-bold text-destructive">-{totalNegative.toFixed(1)}</p>
                          <p className="text-xs md:text-sm text-muted-foreground">মোট নেগেটিভ</p>
                        </div>
                        <div className="relative overflow-hidden p-3 md:p-4 rounded-xl bg-gradient-to-br from-warning/10 to-warning/5 border border-warning/20 text-center group hover:border-warning/40 transition-all">
                          <div className="absolute -top-4 -right-4 w-12 h-12 bg-warning/10 rounded-full blur-xl group-hover:bg-warning/20 transition-all" />
                          <Star className="w-6 h-6 md:w-8 md:h-8 mx-auto text-warning mb-1 md:mb-2" />
                          <p className="text-xl md:text-3xl font-bold text-warning">
                            {totalPossible > 0 ? Math.round((totalMarks / totalPossible) * 100) : 0}%
                          </p>
                          <p className="text-xs md:text-sm text-muted-foreground">গড় স্কোর</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Recent Results */}
                  {attempts.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg">সাম্প্রতিক ফলাফল</CardTitle>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-primary"
                            onClick={() => (document.querySelector('[data-value="results"]') as HTMLElement)?.click()}
                          >
                            সব দেখুন
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {attempts.slice(0, 5).map((attempt) => {
                            const percentage = attempt.exams?.total_marks 
                              ? Math.round((attempt.score || 0) / attempt.exams.total_marks * 100) 
                              : 0;
                            const rank = attemptRanks[attempt.exam_id];
                            const isLiveExam = attempt.exams?.exam_type === "live";
                            const isExpiredLive =
                              isLiveExam &&
                              attempt.exams?.end_time &&
                              new Date(attempt.exams.end_time) < new Date();
                            const canRetake = !isLiveExam || isExpiredLive;
                            
                            return (
                              <div
                                key={attempt.id}
                                className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <div className={`p-2 rounded-lg flex-shrink-0 ${isLiveExam ? "bg-destructive/10" : "bg-primary/10"}`}>
                                    <Target className={`w-4 h-4 ${isLiveExam ? "text-destructive" : "text-primary"}`} />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <p className="font-medium text-sm truncate">{attempt.exams?.name}</p>
                                      {isLiveExam ? (
                                        <Badge variant="outline" className="text-[10px] px-1.5 border-destructive text-destructive flex-shrink-0">
                                          লাইভ
                                        </Badge>
                                      ) : (
                                        <Badge variant="secondary" className="text-[10px] px-1.5 flex-shrink-0">
                                          প্র্যাকটিস
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">
                                      {attempt.exams?.courses?.name}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0">
                                  <div className="text-left sm:text-right">
                                    <div className="flex items-center gap-2">
                                      <p className="font-bold text-primary text-sm">
                                        {attempt.score}/{attempt.exams?.total_marks}
                                      </p>
                                      <Badge variant={percentage >= 80 ? "default" : percentage >= 50 ? "secondary" : "destructive"} className="text-[10px] px-1.5">
                                        {percentage}%
                                      </Badge>
                                    </div>
                                    {rank && (
                                      <div className="flex items-center gap-1 text-xs text-warning">
                                        <Trophy className="w-3 h-3" />
                                        <span>#{rank}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Link to={getExamResultsUrl(attempt.exams?.courses?.slug || '', attempt.exams?.slug || '', attempt.exams?.exam_type || 'practice')}>
                                      <Button size="sm" variant="outline" className="gap-1 text-xs whitespace-nowrap">
                                        <Eye className="w-3 h-3" />
                                        <span className="hidden xs:inline">{isLiveExam ? "লাইভ ফলাফল" : "ফলাফল"}</span>
                                        <span className="xs:hidden">দেখুন</span>
                                      </Button>
                                    </Link>
                                    {canRetake && (
                                      <Link
                                        to={getExamUrl(attempt.exams?.courses?.slug || '', attempt.exams?.slug || '', attempt.exams?.exam_type || 'practice', { practice: true })}
                                      >
                                        <Button size="sm" variant="secondary" className="gap-1 text-xs whitespace-nowrap">
                                          <RefreshCw className="w-3 h-3" />
                                          <span className="hidden xs:inline">{isLiveExam ? "প্র্যাকটিস" : "রিটেক"}</span>
                                          <span className="xs:hidden">আবার</span>
                                        </Button>
                                      </Link>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                {/* Live Exams Tab */}
                <TabsContent value="live" className="mt-0 space-y-6">
                  {/* Currently Running */}
                  {liveExams.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-destructive" />
                        চলমান পরীক্ষা
                      </h3>
                      <div className="space-y-4">
                        {liveExams.map((exam) => {
                          const isTestExam = exam.exam_type === "test";
                          return (
                            <Card key={exam.id} className={`overflow-hidden ${
                              isTestExam 
                                ? "border-info/30 bg-info/5" 
                                : "border-destructive/30 bg-destructive/5"
                            }`}>
                              <div className={`h-1 animate-pulse ${isTestExam ? "bg-info" : "bg-destructive"}`} />
                              <CardContent className="p-4">
                                <div className="flex items-start justify-between mb-3">
                                  <div>
                                    <Badge variant={isTestExam ? "secondary" : "destructive"} className={`mb-2 ${isTestExam ? "bg-info text-white" : ""}`}>
                                      {isTestExam ? "TEST NOW" : "LIVE NOW"}
                                    </Badge>
                                    <h4 className="font-bold text-lg">{exam.name}</h4>
                                    <p className="text-sm text-muted-foreground">{exam.courses.name}</p>
                                  </div>
                                  <div className="text-right">
                                    <p className={`text-2xl font-bold ${isTestExam ? "text-info" : "text-destructive"}`}>{exam.total_marks}</p>
                                    <p className="text-xs text-muted-foreground">মার্কস</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-4 mb-2 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-4 h-4" />
                                    {exam.duration_minutes} মিনিট
                                  </span>
                                </div>
                                {exam.end_time && (
                                  <div className="mb-4">
                                    <LiveExamCountdown endTime={exam.end_time} variant="full" />
                                  </div>
                                )}
                                <Button 
                                  onClick={() => handleLiveExamClick(exam)}
                                  className={`w-full ${isTestExam ? "bg-info hover:bg-info/90" : "bg-gradient-primary"}`}
                                >
                                  {isTestExam ? <FileText className="w-4 h-4 mr-2" /> : <PlayCircle className="w-4 h-4 mr-2" />}
                                  পরীক্ষা দিন
                                </Button>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Upcoming Exams */}
                  {upcomingExams.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <Timer className="w-5 h-5 text-warning" />
                        আসন্ন পরীক্ষা
                      </h3>
                      <div className="space-y-3">
                        {upcomingExams.map((exam) => {
                          const isTestExam = exam.exam_type === "test";
                          return (
                            <Card key={exam.id} className={isTestExam ? "border-info/30" : "border-warning/30"}>
                              <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <Badge variant="outline" className={`text-xs mb-1 ${isTestExam ? "border-info text-info" : "border-warning text-warning"}`}>
                                      {isTestExam ? "TEST" : "LIVE"}
                                    </Badge>
                                    <h4 className="font-semibold">{exam.name}</h4>
                                    <p className="text-sm text-muted-foreground">{exam.courses.name}</p>
                                    <div className={`flex items-center gap-2 mt-1 text-xs ${isTestExam ? "text-info" : "text-warning"}`}>
                                      <Clock className="w-3 h-3" />
                                      {exam.start_time && getTimeUntilExam(exam.start_time)} বাকি
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <Badge variant="outline" className={isTestExam ? "border-info text-info" : "border-warning text-warning"}>
                                      {exam.duration_minutes} মিনিট
                                    </Badge>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {liveExams.length === 0 && upcomingExams.length === 0 && (
                    <div className="text-center py-12">
                      <PlayCircle className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">বর্তমানে কোনো লাইভ বা আসন্ন পরীক্ষা নেই</p>
                    </div>
                  )}
                </TabsContent>

                {/* Results Tab */}
                <TabsContent value="results" className="mt-0 space-y-6">
                  {attempts.length === 0 ? (
                    <div className="text-center py-12">
                      <Trophy className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">আপনি এখনো কোনো পরীক্ষা দেননি</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {attempts.map((attempt) => {
                        const percentage = attempt.exams?.total_marks 
                          ? Math.round((attempt.score || 0) / attempt.exams.total_marks * 100) 
                          : 0;
                        const isLiveExam = attempt.exams?.exam_type === "live";
                        const isTestExam = attempt.exams?.exam_type === "test";
                        const isExpiredLive = isLiveExam && attempt.exams?.end_time && 
                          new Date(attempt.exams.end_time) < new Date();
                        const isExpiredTest = isTestExam && attempt.exams?.end_time && 
                          new Date(attempt.exams.end_time) < new Date();
                        const canRetake = (!isLiveExam && !isTestExam) || isExpiredLive || isExpiredTest;
                        
                        // Determine badge and text
                        const getBadgeInfo = () => {
                          if (isLiveExam) return { label: "লাইভ", variant: "outline" as const, className: "border-destructive text-destructive" };
                          if (isTestExam) return { label: "টেস্ট", variant: "outline" as const, className: "border-info text-info" };
                          return { label: "প্র্যাকটিস", variant: "secondary" as const, className: "" };
                        };
                        const badgeInfo = getBadgeInfo();
                        
                        const getResultLabel = () => {
                          if (isLiveExam) return "লাইভ ফলাফল দেখুন";
                          if (isTestExam) return "টেস্ট ফলাফল দেখুন";
                          return "প্র্যাকটিস ফলাফল দেখুন";
                        };
                        
                        const getRetakeLabel = () => {
                          if (isLiveExam || isTestExam) return "প্র্যাকটিস করুন";
                          return "আবার দিন";
                        };
                        
                        return (
                          <Card key={attempt.id} className={`hover:border-primary/50 transition-colors ${isTestExam ? "border-info/30" : ""}`}>
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between mb-2">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <Badge variant={badgeInfo.variant} className={`text-xs ${badgeInfo.className}`}>
                                      {isTestExam && <FileText className="w-3 h-3 mr-1" />}
                                      {badgeInfo.label}
                                    </Badge>
                                  </div>
                                  <h4 className="font-semibold">{attempt.exams?.name}</h4>
                                  <p className="text-sm text-muted-foreground">{attempt.exams?.courses?.name}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-xl font-bold text-primary">
                                    {attempt.score}/{attempt.exams?.total_marks}
                                  </p>
                                  <Badge variant={percentage >= 80 ? "default" : percentage >= 50 ? "secondary" : "destructive"}>
                                    {percentage}%
                                  </Badge>
                                </div>
                              </div>
                              <Progress value={percentage} className="h-2" />
                              <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <CheckCircle className="w-3 h-3 text-success" />
                                  {attempt.correct_count} সঠিক
                                </span>
                                <span className="flex items-center gap-1">
                                  <XCircle className="w-3 h-3 text-destructive" />
                                  {attempt.wrong_count} ভুল
                                </span>
                                <span>
                                  {attempt.ended_at && new Date(attempt.ended_at).toLocaleDateString("bn-BD")}
                                </span>
                              </div>
                              
                              {/* Action Buttons */}
                              <div className="flex gap-2 mt-3 flex-wrap">
                                <Link to={getExamResultsUrl(attempt.exams?.courses?.slug || '', attempt.exams?.slug || '', attempt.exams?.exam_type || 'practice')} className="flex-1 min-w-fit">
                                  <Button variant="outline" size="sm" className="w-full gap-1">
                                    <Eye className="w-3 h-3" />
                                    {getResultLabel()}
                                  </Button>
                                </Link>
                                {/* Leaderboard button - only for live/test exams */}
                                {(isLiveExam || isTestExam) && (
                                  <Link to={getExamLeaderboardUrl(attempt.exams?.courses?.slug || '', attempt.exams?.slug || '', attempt.exams?.exam_type || 'live')}>
                                    <Button variant="secondary" size="sm" className="gap-1">
                                      <Trophy className="w-3 h-3" />
                                      মেরিট
                                    </Button>
                                  </Link>
                                )}
                                 {canRetake && (
                                   <Link to={getExamUrl(attempt.exams?.courses?.slug || '', attempt.exams?.slug || '', attempt.exams?.exam_type || 'practice', { practice: true })}>
                                     <Button variant="ghost" size="sm" className="gap-1">
                                       <RefreshCw className="w-3 h-3" />
                                       {getRetakeLabel()}
                                     </Button>
                                   </Link>
                                 )}
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </TabsContent>

                {/* Course Exams Tab */}
                <TabsContent value="courses" className="mt-0 space-y-6">
                  {examsByCourse.length === 0 ? (
                    <div className="text-center py-12">
                      <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground mb-4">কোনো কোর্সে এনরোল করা নেই</p>
                      <Link to="/courses">
                        <Button>কোর্স দেখুন</Button>
                      </Link>
                    </div>
                  ) : (
                    examsByCourse.map(({ course, exams: courseExams, attempts: courseAttempts }) => (
                      <Card key={course.id} className="overflow-hidden">
                        <div className="bg-gradient-primary p-4">
                          <div className="flex items-center justify-between text-white">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg overflow-hidden bg-white/20">
                                <img
                                  src={course.thumbnail_url || "/placeholder.svg"}
                                  alt={course.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <h3 className="font-bold">{course.name}</h3>
                                <p className="text-sm text-white/80">
                                  {courseExams.length} পরীক্ষা • {courseAttempts.length} সম্পন্ন
                                </p>
                              </div>
                            </div>
                            <Badge variant="secondary" className="bg-white/20 text-white border-0">
                              {courseAttempts.reduce((sum, a) => sum + (a.score || 0), 0)} পয়েন্ট
                            </Badge>
                          </div>
                        </div>
                        <CardContent className="p-4">
                          {courseExams.length === 0 ? (
                            <p className="text-center text-muted-foreground py-4">কোনো পরীক্ষা নেই</p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {courseExams.map((exam) => {
                                const attempt = courseAttempts.find((a) => a.exam_id === exam.id);
                                const isLive = exam.exam_type === "live" && exam.start_time && exam.end_time &&
                                  new Date(exam.start_time) <= new Date() && new Date(exam.end_time) >= new Date();
                                const isPastLive = exam.exam_type === "live" && exam.end_time && 
                                  new Date(exam.end_time) < new Date();
                                const isUpcomingLive = exam.exam_type === "live" && exam.start_time && 
                                  new Date(exam.start_time) > new Date();
                                
                                // Determine link destination using helper
                                const examUrl = getExamUrl(course.slug, exam.slug, exam.exam_type);
                                const resultsUrl = getExamResultsUrl(course.slug, exam.slug, exam.exam_type);
                                const practiceUrl = getExamUrl(course.slug, exam.slug, exam.exam_type, { practice: true });
                                
                                return (
                                  <Card 
                                    key={exam.id}
                                    className={`hover:border-primary/50 transition-colors ${isLive ? "border-destructive/50 bg-destructive/5" : isPastLive ? "border-warning/30" : exam.exam_type === "test" ? "border-info/30" : ""}`}
                                  >
                                    <CardContent className="p-3">
                                      <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                          {isLive && (
                                            <Badge variant="destructive" className="mb-1 text-xs">LIVE</Badge>
                                          )}
                                          {isPastLive && !isLive && (
                                            <Badge variant="outline" className="mb-1 text-xs border-warning text-warning">
                                              <History className="w-3 h-3 mr-1" />
                                              সম্পন্ন
                                            </Badge>
                                          )}
                                          {exam.exam_type === "practice" && (
                                            <Badge variant="secondary" className="mb-1 text-xs">প্র্যাকটিস</Badge>
                                          )}
                                          {exam.exam_type === "test" && (
                                            <Badge variant="outline" className="mb-1 text-xs border-info text-info">
                                              <FileText className="w-3 h-3 mr-1" />
                                              টেস্ট
                                            </Badge>
                                          )}
                                          <h4 className="font-medium text-sm line-clamp-2">{exam.name}</h4>
                                        </div>
                                        {attempt && (
                                          <Badge variant="outline" className="ml-2">
                                            {attempt.score}/{exam.total_marks}
                                          </Badge>
                                        )}
                                      </div>
                                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span>{exam.duration_minutes} মিনিট</span>
                                        <span>{exam.total_marks} মার্কস</span>
                                      </div>
                                      
                                      {/* Show different buttons based on exam state */}
                                      {isUpcomingLive ? (
                                        <Button variant="outline" size="sm" className="w-full mt-2" disabled>
                                          শীঘ্রই শুরু হবে
                                        </Button>
                                      ) : isPastLive && attempt ? (
                                        <Link to={resultsUrl}>
                                          <Button variant="outline" size="sm" className="w-full mt-2 gap-1">
                                            <Eye className="w-3 h-3" />
                                            লাইভ ফলাফল দেখুন
                                          </Button>
                                        </Link>
                                      ) : isPastLive && !attempt ? (
                                        <Link to={practiceUrl}>
                                          <Button variant="secondary" size="sm" className="w-full mt-2">
                                            প্র্যাকটিস হিসেবে দিন
                                          </Button>
                                        </Link>
                                      ) : attempt ? (
                                        <Link to={resultsUrl}>
                                          <Button variant="outline" size="sm" className="w-full mt-2">
                                            বিস্তারিত দেখুন
                                          </Button>
                                        </Link>
                                      ) : (
                                        <Link to={examUrl}>
                                          <Button
                                            variant={isLive ? "destructive" : "default"}
                                            size="sm"
                                            className="w-full mt-2"
                                          >
                                            {isLive ? "এখনই দিন" : "শুরু করুন"}
                                          </Button>
                                        </Link>
                                      )}
                                    </CardContent>
                                  </Card>
                                );
                              })}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))
                  )}
                </TabsContent>
              </div>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Live Exam Warning Dialog */}
      {selectedLiveExam && (
        <LiveExamWarningDialog
          open={showLiveWarning}
          onOpenChange={setShowLiveWarning}
          onConfirm={handleConfirmLiveExam}
          examName={selectedLiveExam.name}
          duration={selectedLiveExam.duration_minutes}
          totalMarks={selectedLiveExam.total_marks}
          endTime={selectedLiveExam.end_time}
        />
      )}
    </Layout>
  );
};

export default ExamPortal;
