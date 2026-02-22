import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useATCBan } from "@/hooks/useATCBan";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import PendingPayments from "@/components/dashboard/PendingPayments";
import ExamTabsSection from "@/components/dashboard/ExamTabsSection";
import LiveExamWarningDialog from "@/components/exam/LiveExamWarningDialog";
import ActiveRoutineCard from "@/components/ActiveRoutineCard";
import ATCProgressCard from "@/components/dashboard/ATCProgressCard";
import ATCBanWarning from "@/components/dashboard/ATCBanWarning";
import InstallPromptBanner from "@/components/pwa/InstallPromptBanner";
import SecureYouTubeEmbed from "@/components/course/SecureYouTubeEmbed";
import WelcomeTour from "@/components/WelcomeTour";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { PullToRefreshIndicator } from "@/components/ui/pull-to-refresh";
import {
  BookOpen,
  Trophy,
  Target,
  ArrowRight,
  AlertCircle,
  CheckCircle,
  Eye,
  History,
  RefreshCw,
  GraduationCap,
  Sparkles,
  Crown,
  Video,
  Radio,
  PlayCircle,
} from "lucide-react";

interface Enrollment {
  id: string;
  course_id: string;
  enrolled_at: string;
  courses: {
    id: string;
    name: string;
    slug: string;
    thumbnail_url: string | null;
  };
}

interface LiveVideo {
  id: string;
  title: string;
  youtube_url: string;
  video_type: string;
  course_id: string;
  subjects?: { id: string; name: string } | null;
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

interface ExamAttempt {
  id: string;
  exam_id: string;
  score: number | null;
  correct_count: number;
  wrong_count: number;
  is_submitted: boolean;
  exams: {
    name: string;
    slug: string;
    total_marks: number;
    exam_type: string;
    end_time: string | null;
    course_id: string;
    courses: {
      name: string;
      slug: string;
    };
  };
}

const Dashboard = () => {
  const { user, profile, profileCompletionPercent, loading: authLoading } = useAuth();
  const { activeBans, isBanned } = useATCBan();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [examCourseMap, setExamCourseMap] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedLiveExam, setSelectedLiveExam] = useState<Exam | null>(null);
  const [showLiveWarning, setShowLiveWarning] = useState(false);
  const [liveVideos, setLiveVideos] = useState<LiveVideo[]>([]);

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    
    // Fetch enrollments
    const { data: enrollmentData } = await supabase
      .from("enrollments")
      .select("id, course_id, enrolled_at, courses(id, name, slug, thumbnail_url)")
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

        // Fetch live videos for enrolled courses
        const { data: videosData } = await supabase
          .from("course_videos")
          .select(`
            id, title, youtube_url, video_type, course_id,
            subjects(id, name)
          `)
          .in("course_id", courseIds)
          .eq("is_active", true)
          .eq("video_type", "live")
          .order("display_order");
        
        if (videosData) {
          setLiveVideos(videosData as unknown as LiveVideo[]);
        }
      }
    }

    // Fetch exam attempts with exam details
    const { data: attemptData } = await supabase
      .from("exam_attempts")
      .select(`
        id, exam_id, score, correct_count, wrong_count, is_submitted,
        exams(name, slug, total_marks, exam_type, end_time, course_id, courses(name, slug))
      `)
      .eq("user_id", user.id)
      .eq("is_submitted", true)
      .order("created_at", { ascending: false });

    if (attemptData) {
      setAttempts(attemptData as unknown as ExamAttempt[]);
    }

    setLoading(false);
  }, [user]);

  // Pull to refresh
  const { containerRef, isRefreshing, pullDistance, pullProgress } = usePullToRefresh({
    onRefresh: fetchDashboardData,
    enabled: true,
  });

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    fetchDashboardData();
  }, [user, authLoading, navigate, fetchDashboardData]);

  if (authLoading || loading) {
    return <FullPageLoader />;
  }

  if (!user || !profile) return null;

  const totalMarks = attempts.reduce((sum, a) => sum + (a.score || 0), 0);
  const totalPossibleMarks = attempts.reduce((sum, a) => sum + (a.exams?.total_marks || 0), 0);
  const accuracy = attempts.length > 0
    ? Math.round((attempts.reduce((sum, a) => sum + a.correct_count, 0) /
        (attempts.reduce((sum, a) => sum + a.correct_count + a.wrong_count, 0) || 1)) * 100)
    : 0;

  // Live and Test exams with scheduling
  const liveExams = exams.filter((e) => {
    if (e.exam_type !== "live" && e.exam_type !== "test") return false;
    if (!e.start_time || !e.end_time) return false;
    const now = new Date();
    return new Date(e.start_time) <= now && new Date(e.end_time) >= now;
  });

  const practiceExams = exams.filter((e) => {
    // Practice exams or Test exams without scheduling
    if (e.exam_type === "practice") return true;
    if (e.exam_type === "test" && (!e.start_time || !e.end_time)) return true;
    return false;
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

  const isExamAvailable = (exam: Exam) => {
    if (exam.exam_type === "live") {
      if (!exam.start_time || !exam.end_time) return false;
      const now = new Date();
      return new Date(exam.start_time) <= now && new Date(exam.end_time) >= now;
    }
    return true;
  };

  const canTakeExam = profileCompletionPercent >= 50;

  const handleLiveExamClick = (exam: Exam) => {
    setSelectedLiveExam(exam);
    setShowLiveWarning(true);
  };

  const handleConfirmLiveExam = () => {
    if (selectedLiveExam) {
      // Use new unified URL format
      const url = `/courses/${selectedLiveExam.courses.slug}/exams/${selectedLiveExam.exam_type}/${selectedLiveExam.slug}?status=live`;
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
        
        {/* Welcome Tour */}
        <WelcomeTour />

        {/* Hero Header Section */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-primary/5 border-b border-border/50" data-tour="profile-section">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-primary/5 rounded-full blur-2xl" />
          
          <div className="container mx-auto px-4 py-6 md:py-8 relative z-10">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Profile Avatar */}
                <div className="relative" data-tour="profile-avatar">
                  <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden border-2 border-primary/30 shadow-lg shadow-primary/20">
                    <img
                      src={profile.profile_photo_url || `https://api.dicebear.com/7.x/initials/svg?seed=${profile.full_name || 'User'}`}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-2 border-background flex items-center justify-center">
                    <CheckCircle className="w-3 h-3 text-white" />
                  </div>
                </div>
                
                <div>
                  <p className="text-sm text-muted-foreground mb-1">স্বাগতম 👋</p>
                  <h1 className="text-2xl md:text-3xl font-bold">
                    <span className="gradient-text">{profile.full_name || "শিক্ষার্থী"}</span>
                  </h1>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Roll: {profile.roll_number} • {profile.class || "ক্লাস নির্বাচন করুন"}
                  </p>
                </div>
              </div>
              
              <div className="flex gap-2 w-full md:w-auto">
                <Link to="/profile" className="flex-1 md:flex-none">
                  <Button variant="outline" size="sm" className="w-full md:w-auto gap-2">
                    <Eye className="w-4 h-4" />
                    প্রোফাইল
                  </Button>
                </Link>
                <Link to="/examportal" className="flex-1 md:flex-none" data-tour="exam-portal-btn">
                  <Button className="w-full md:w-auto bg-gradient-primary gap-2">
                    <Target className="w-4 h-4" />
                    পরীক্ষা পোর্টাল
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
        
        <div className="container mx-auto px-4 py-6">
          {/* PWA Install Prompt */}
          <InstallPromptBanner />

          {/* Pending Payments */}
          {user && <PendingPayments userId={user.id} />}

          {/* ATC Ban Warning */}
          {isBanned && (
            <div className="mb-6">
              <ATCBanWarning bans={activeBans} variant="full" />
            </div>
          )}

          {/* Profile Completion Warning */}
          {profileCompletionPercent < 50 && (
            <Card className="border-warning/50 bg-gradient-to-r from-warning/10 to-warning/5 mb-6 overflow-hidden relative">
              <div className="absolute right-0 top-0 w-32 h-32 bg-warning/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-4 flex items-start gap-4 relative z-10">
                <div className="p-2.5 rounded-xl bg-warning/20">
                  <AlertCircle className="w-5 h-5 text-warning" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-warning">প্রোফাইল সম্পূর্ণ করুন</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    পরীক্ষায় অংশগ্রহণ করতে প্রোফাইল কমপক্ষে ৫০% সম্পূর্ণ করতে হবে
                  </p>
                  <div className="flex items-center gap-3 mt-3">
                    <Progress value={profileCompletionPercent} className="h-2 flex-1" />
                    <span className="text-sm font-medium text-warning">{profileCompletionPercent}%</span>
                  </div>
                </div>
                <Link to="/profile">
                  <Button size="sm" className="bg-warning hover:bg-warning/90 text-warning-foreground">
                    আপডেট করুন
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8" data-tour="stats-section">
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 p-4 group hover:border-blue-500/40 transition-all duration-300">
              <div className="absolute -top-4 -right-4 w-16 h-16 bg-blue-500/10 rounded-full blur-xl group-hover:bg-blue-500/20 transition-all" />
              <div className="relative z-10">
                <div className="p-2 rounded-lg bg-blue-500/20 w-fit mb-3">
                  <BookOpen className="w-5 h-5 text-blue-500" />
                </div>
                <p className="text-2xl md:text-3xl font-bold text-blue-500">{enrollments.length}</p>
                <p className="text-sm text-muted-foreground">মোট কোর্স</p>
              </div>
            </div>
            
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 p-4 group hover:border-purple-500/40 transition-all duration-300">
              <div className="absolute -top-4 -right-4 w-16 h-16 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all" />
              <div className="relative z-10">
                <div className="p-2 rounded-lg bg-purple-500/20 w-fit mb-3">
                  <Target className="w-5 h-5 text-purple-500" />
                </div>
                <p className="text-2xl md:text-3xl font-bold text-purple-500">{attempts.length}</p>
                <p className="text-sm text-muted-foreground">মোট পরীক্ষা</p>
              </div>
            </div>
            
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/10 to-amber-600/5 border border-amber-500/20 p-4 group hover:border-amber-500/40 transition-all duration-300">
              <div className="absolute -top-4 -right-4 w-16 h-16 bg-amber-500/10 rounded-full blur-xl group-hover:bg-amber-500/20 transition-all" />
              <div className="relative z-10">
                <div className="p-2 rounded-lg bg-amber-500/20 w-fit mb-3">
                  <Trophy className="w-5 h-5 text-amber-500" />
                </div>
                <p className="text-2xl md:text-3xl font-bold text-amber-500">{totalMarks}<span className="text-lg text-muted-foreground">/{totalPossibleMarks}</span></p>
                <p className="text-sm text-muted-foreground">মোট নম্বর</p>
              </div>
            </div>
            
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 p-4 group hover:border-green-500/40 transition-all duration-300">
              <div className="absolute -top-4 -right-4 w-16 h-16 bg-green-500/10 rounded-full blur-xl group-hover:bg-green-500/20 transition-all" />
              <div className="relative z-10">
                <div className="p-2 rounded-lg bg-green-500/20 w-fit mb-3">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
                <p className="text-2xl md:text-3xl font-bold text-green-500">{accuracy}%</p>
                <p className="text-sm text-muted-foreground">সঠিকতা</p>
              </div>
            </div>
          </div>

          {/* ATC Progress Card */}
          <div className="mb-8">
            <ATCProgressCard />
          </div>

          {/* Active Routine Section */}
          {enrollments.length > 0 && (
            <div className="mb-8">
              <ActiveRoutineCard 
                courseIds={enrollments.map(e => e.course_id)} 
                showTitle={true}
              />
            </div>
          )}

          {/* Live Videos Section */}
          {liveVideos.length > 0 && (
            <Card className="mb-8 overflow-hidden border-destructive/20">
              <CardHeader className="bg-gradient-to-r from-destructive/10 via-destructive/5 to-transparent border-b border-border/50">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="p-2.5 rounded-xl bg-gradient-to-br from-destructive/20 to-destructive/10">
                      <Radio className="w-5 h-5 text-destructive" />
                    </div>
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full animate-pulse" />
                  </div>
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      লাইভ ভিডিও
                      <Badge className="bg-destructive text-destructive-foreground">LIVE</Badge>
                    </CardTitle>
                    <CardDescription>চলমান লাইভ ক্লাসগুলো দেখুন</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 md:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {liveVideos.map((video) => (
                    <div key={video.id} className="rounded-xl border border-border overflow-hidden">
                      <SecureYouTubeEmbed 
                        videoUrl={video.youtube_url} 
                        title={video.title}
                        requireAuth={true}
                      />
                      <div className="p-3 bg-card">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className="bg-destructive text-destructive-foreground text-xs">
                            <Radio className="w-3 h-3 mr-1" />
                            LIVE
                          </Badge>
                          {video.subjects && (
                            <Badge variant="outline" className="text-xs">{video.subjects.name}</Badge>
                          )}
                        </div>
                        <h3 className="font-semibold text-sm line-clamp-1">{video.title}</h3>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Exam Tabs Section - Moved Up */}
          <ExamTabsSection
            liveExams={liveExams}
            practiceExams={practiceExams}
            canTakeExam={canTakeExam}
            onLiveExamClick={handleLiveExamClick}
          />

          {/* Enrolled Courses - Moved to Bottom */}
          <Card className="mb-8 overflow-hidden border-primary/10" data-tour="courses-section">
            <CardHeader className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
                      <GraduationCap className="w-5 h-5 text-primary" />
                    </div>
                  </div>
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      আমার কোর্সসমূহ
                      <Sparkles className="w-4 h-4 text-primary/60" />
                    </CardTitle>
                    <CardDescription>আপনি যে কোর্সগুলোতে এনরোল করেছেন</CardDescription>
                  </div>
                </div>
                {enrollments.length > 0 && (
                  <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                    {enrollments.length} কোর্স
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-4 md:p-6">
              {enrollments.length === 0 ? (
                <div className="text-center py-12">
                  <div className="relative inline-block mb-4">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-muted/80 to-muted flex items-center justify-center">
                      <BookOpen className="w-10 h-10 text-muted-foreground/50" />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                      <span className="text-lg">📖</span>
                    </div>
                  </div>
                  <h3 className="font-semibold text-lg mb-2">কোনো কোর্স নেই</h3>
                  <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                    আপনি এখনো কোনো কোর্সে এনরোল করেননি। নতুন কোর্স দেখুন এবং শিখতে শুরু করুন!
                  </p>
                  <Link to="/courses">
                    <Button className="bg-gradient-primary gap-2">
                      <BookOpen className="w-4 h-4" />
                      কোর্স দেখুন
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {enrollments.map((enrollment, index) => (
                    <div
                      key={enrollment.id}
                      className="group rounded-xl border border-border hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 overflow-hidden animate-fade-in bg-gradient-to-br from-card to-muted/10"
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <img
                          src={enrollment.courses.thumbnail_url || "/placeholder.svg"}
                          alt={enrollment.courses.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                        <div className="absolute bottom-3 left-3 right-3">
                          <Badge className="bg-primary/90 text-primary-foreground text-xs mb-1.5">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            এনরোল্ড
                          </Badge>
                          <h3 className="font-semibold text-white line-clamp-2 text-sm">
                            {enrollment.courses.name}
                          </h3>
                        </div>
                      </div>
                      <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-muted-foreground">
                            {new Date(enrollment.enrolled_at).toLocaleDateString("bn-BD")}
                          </span>
                        </div>
                        <Link to={`/course/${enrollment.courses.slug}/details/premium=true`}>
                          <Button size="sm" className="w-full gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90 text-white">
                            <Crown className="w-3 h-3" />
                            প্রিমিয়াম কন্টেন্ট
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Course Exams Section */}
          {examsByCourse.length > 0 && examsByCourse.some(c => c.exams.length > 0) && (
            <Card className="mt-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-primary" />
                  কোর্স পরীক্ষা
                </CardTitle>
                <CardDescription>আপনার কোর্সের সকল পরীক্ষা</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {examsByCourse.filter(c => c.exams.length > 0).map(({ course, exams: courseExams, attempts: courseAttempts }) => (
                    <div key={course.id} className="rounded-lg border border-border overflow-hidden">
                      <div className="bg-gradient-primary p-4">
                        <div className="flex items-center justify-between text-white">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/20">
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
                      <div className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {courseExams.map((exam) => {
                            const attempt = courseAttempts.find((a) => a.exam_id === exam.id);
                            const isLive = exam.exam_type === "live" && exam.start_time && exam.end_time &&
                              new Date(exam.start_time) <= new Date() && new Date(exam.end_time) >= new Date();
                            const isPastLive = exam.exam_type === "live" && exam.end_time && 
                              new Date(exam.end_time) < new Date();
                            const isUpcomingLive = exam.exam_type === "live" && exam.start_time && 
                              new Date(exam.start_time) > new Date();
                            
                            return (
                              <Card 
                                key={exam.id}
                                className={`hover:border-primary/50 transition-colors ${isLive ? "border-destructive/50 bg-destructive/5" : isPastLive ? "border-warning/30" : ""}`}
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
                                    <div className="flex gap-2 mt-2">
                                      <Link to={`/courses/${course.slug}/${exam.slug}/details`} className="flex-1">
                                        <Button variant="outline" size="sm" className="w-full gap-1">
                                          <Eye className="w-3 h-3" />
                                          লাইভ ফলাফল
                                        </Button>
                                      </Link>
                                      <Link to={`/courses/${course.slug}/${exam.slug}`}>
                                        <Button variant="secondary" size="sm" className="gap-1">
                                          <RefreshCw className="w-3 h-3" />
                                        </Button>
                                      </Link>
                                    </div>
                                  ) : isPastLive && !attempt ? (
                                    <Link to={`/courses/${course.slug}/${exam.slug}`}>
                                      <Button variant="secondary" size="sm" className="w-full mt-2">
                                        প্র্যাকটিস হিসেবে দিন
                                      </Button>
                                    </Link>
                                  ) : attempt ? (
                                    <div className="flex gap-2 mt-2">
                                      <Link to={`/courses/${course.slug}/${exam.slug}/details`} className="flex-1">
                                        <Button variant="outline" size="sm" className="w-full gap-1">
                                          <Eye className="w-3 h-3" />
                                          ফলাফল দেখুন
                                        </Button>
                                      </Link>
                                      {exam.exam_type === "practice" && (
                                        <Link to={`/courses/${course.slug}/${exam.slug}`}>
                                          <Button variant="secondary" size="sm" className="gap-1">
                                            <RefreshCw className="w-3 h-3" />
                                          </Button>
                                        </Link>
                                      )}
                                    </div>
                                  ) : (
                                    <Link to={`/courses/${course.slug}/${exam.slug}`}>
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
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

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
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
