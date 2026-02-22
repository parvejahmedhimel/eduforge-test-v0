import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import useSecurityProtection from "@/hooks/useSecurityProtection";
import { getExamUrl } from "@/lib/examUrls";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import SecureYouTubeEmbed from "@/components/course/SecureYouTubeEmbed";
import ActiveRoutineCard from "@/components/ActiveRoutineCard";
import {
  ArrowLeft,
  BookOpen,
  Video,
  ClipboardList,
  FileText,
  Radio,
  PlayCircle,
  Download,
  Lock,
  Crown,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";

interface Course {
  id: string;
  name: string;
  slug: string;
  routine_pdf_url: string | null;
}

interface CourseVideo {
  id: string;
  title: string;
  youtube_url: string;
  subject_id: string | null;
  unit_id: string | null;
  video_type: string;
  is_all_units: boolean;
  pdf_url: string | null;
  subjects?: { id: string; name: string } | null;
  units?: { id: string; name: string } | null;
}

interface Exam {
  id: string;
  name: string;
  slug: string;
  exam_type: string;
  duration_minutes: number;
  total_marks: number;
}

interface Subject {
  id: string;
  name: string;
}

const PremiumCourseDetails = () => {
  const { coursename } = useParams<{ coursename: string }>();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  
  // Enable security protection for video content
  // Enable security protection for video content
  useSecurityProtection(true);

  const [course, setCourse] = useState<Course | null>(null);
  const [videos, setVideos] = useState<CourseVideo[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<CourseVideo | null>(null);
  
  // Filters
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");

  useEffect(() => {
    const fetchData = async () => {
      if (authLoading) return;
      
      if (!user) {
        toast.error("লগইন করুন");
        navigate("/login");
        return;
      }

      if (!coursename) return;

      // Fetch course
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, name, slug, routine_pdf_url")
        .eq("slug", coursename)
        .eq("is_active", true)
        .maybeSingle();

      if (courseError || !courseData) {
        toast.error("কোর্স পাওয়া যায়নি");
        navigate("/courses");
        return;
      }

      // Check enrollment
       const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
         .eq("user_id", userId)
        .eq("course_id", courseData.id)
        .maybeSingle();

      if (!enrollment) {
        toast.error("এই কোর্সে আপনি ভর্তি নন");
        navigate(`/course/details-course/${coursename}`);
        return;
      }

      setIsEnrolled(true);
      setCourse(courseData);

      // Fetch videos, subjects, and exam_courses in parallel
      const [videosRes, linkedExamsRes, primaryExamsRes, subjectsRes] = await Promise.all([
        supabase
          .from("course_videos")
          .select(`
            id, title, youtube_url, subject_id, unit_id, video_type, is_all_units, pdf_url,
            subjects(id, name),
            units(id, name)
          `)
          .eq("course_id", courseData.id)
          .eq("is_active", true)
          .order("display_order"),
        // Exams linked via exam_courses junction table
        supabase
          .from("exam_courses")
          .select(`
            exams!inner(id, name, slug, exam_type, duration_minutes, total_marks, is_active)
          `)
          .eq("course_id", courseData.id),
        // Exams with primary course_id
        supabase
          .from("exams")
          .select("id, name, slug, exam_type, duration_minutes, total_marks")
          .eq("course_id", courseData.id)
          .eq("is_active", true),
        supabase
          .from("subjects")
          .select("id, name")
          .order("name"),
      ]);

      // Combine and deduplicate exams
      const linkedExams = (linkedExamsRes.data || [])
        .map((ec: any) => ec.exams)
        .filter((exam: any) => exam?.is_active);
      const primaryExams = primaryExamsRes.data || [];
      
      const examMap = new Map<string, Exam>();
      [...linkedExams, ...primaryExams].forEach((exam: any) => {
        if (exam && !examMap.has(exam.id)) {
          examMap.set(exam.id, {
            id: exam.id,
            name: exam.name,
            slug: exam.slug,
            exam_type: exam.exam_type,
            duration_minutes: exam.duration_minutes,
            total_marks: exam.total_marks,
          });
        }
      });
      
      setExams(Array.from(examMap.values()));

      if (videosRes.data) {
        setVideos(videosRes.data);
         // Keep the currently selected video if it still exists; otherwise fallback to first
         setSelectedVideo((prev) => {
           if (prev && videosRes.data?.some((v) => v.id === prev.id)) return prev;
           return videosRes.data.length > 0 ? videosRes.data[0] : null;
         });
      }
      if (subjectsRes.data) setSubjects(subjectsRes.data);

      setLoading(false);
    };

    fetchData();
   }, [coursename, userId, authLoading, navigate]);

  // Filter videos
  const filteredVideos = videos.filter(video => {
    if (filterSubject !== "all" && video.subject_id !== filterSubject) return false;
    if (filterType !== "all" && video.video_type !== filterType) return false;
    return true;
  });

  // Group videos by subject
  const groupedVideos = filteredVideos.reduce((acc, video) => {
    const subjectName = video.subjects?.name || "অন্যান্য";
    if (!acc[subjectName]) acc[subjectName] = [];
    acc[subjectName].push(video);
    return acc;
  }, {} as Record<string, CourseVideo[]>);

  // Get unique subjects from videos for filter
  const videoSubjects = [...new Set(videos.map(v => v.subject_id).filter(Boolean))];

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!course || !isEnrolled) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">অ্যাক্সেস নেই</h2>
            <p className="text-muted-foreground mb-4">এই কন্টেন্ট দেখতে কোর্সে ভর্তি হতে হবে</p>
            <Link to={`/course/details-course/${coursename}`}>
              <Button>কোর্স দেখুন</Button>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen pb-28 md:pb-24 lg:pb-12 py-6 md:py-8">
        <div className="container mx-auto px-4">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl md:text-2xl font-bold truncate">{course.name}</h1>
                <Badge className="bg-gradient-to-r from-amber-500 to-orange-600 text-white border-0">
                  <Crown className="w-3 h-3 mr-1" />
                  Premium
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">প্রিমিয়াম কন্টেন্ট</p>
            </div>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="videos" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:inline-grid">
              <TabsTrigger value="videos" className="gap-2">
                <Video className="w-4 h-4" />
                <span className="hidden sm:inline">ভিডিও</span>
                <span className="sm:hidden">ভিডিও</span>
              </TabsTrigger>
              <TabsTrigger value="exams" className="gap-2">
                <ClipboardList className="w-4 h-4" />
                <span className="hidden sm:inline">পরীক্ষা</span>
                <span className="sm:hidden">পরীক্ষা</span>
              </TabsTrigger>
              <TabsTrigger value="routine" className="gap-2">
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">রুটিন</span>
                <span className="sm:hidden">রুটিন</span>
              </TabsTrigger>
            </TabsList>

            {/* Videos Tab */}
            <TabsContent value="videos" className="space-y-6">
              {videos.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Video className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">এই কোর্সে এখনো কোনো ভিডিও যোগ করা হয়নি</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Video Player - Left Side (2 cols on desktop) */}
                  <div className="lg:col-span-2 space-y-4">
                    {selectedVideo ? (
                      <>
                        <SecureYouTubeEmbed
                          videoUrl={selectedVideo.youtube_url}
                          title={selectedVideo.title}
                          className="shadow-lg"
                          requireAuth={true}
                        />
                        {/* Video Info Below Player */}
                        <div className="space-y-3">
                          <h2 className="text-lg font-semibold">{selectedVideo.title}</h2>
                          <div className="flex items-center gap-2 flex-wrap text-sm text-muted-foreground">
                            {selectedVideo.subjects && (
                              <Badge variant="outline">{selectedVideo.subjects.name}</Badge>
                            )}
                            {selectedVideo.is_all_units ? (
                              <Badge variant="secondary">সব ইউনিট</Badge>
                            ) : selectedVideo.units && (
                              <Badge variant="secondary">{selectedVideo.units.name}</Badge>
                            )}
                            {selectedVideo.video_type === "live" && (
                              <Badge className="bg-destructive text-destructive-foreground">
                                <Radio className="w-3 h-3 mr-1" />
                                Live
                              </Badge>
                            )}
                          </div>
                          
                          {/* PDF Download Button */}
                          {selectedVideo.pdf_url && (
                            <div className="flex gap-2">
                              <a
                                href={selectedVideo.pdf_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors text-sm font-medium"
                              >
                                <FileText className="w-4 h-4" />
                                PDF ডাউনলোড করুন
                              </a>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <Card>
                        <CardContent className="py-12 text-center">
                          <PlayCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                          <p className="text-muted-foreground">একটি ভিডিও সিলেক্ট করুন</p>
                        </CardContent>
                      </Card>
                    )}
                  </div>

                  {/* Video List - Right Side (1 col on desktop) */}
                  <div className="space-y-4">
                    {/* Filters */}
                    <div className="flex gap-2">
                      <Select value={filterSubject} onValueChange={setFilterSubject}>
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="বিষয়" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব বিষয়</SelectItem>
                          {subjects
                            .filter(s => videoSubjects.includes(s.id))
                            .map(subject => (
                              <SelectItem key={subject.id} value={subject.id}>
                                {subject.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <Select value={filterType} onValueChange={setFilterType}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="টাইপ" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব</SelectItem>
                          <SelectItem value="recorded">Recorded</SelectItem>
                          <SelectItem value="live">Live</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Video List grouped by subject */}
                    <Card>
                      <CardContent className="p-0 max-h-[500px] overflow-y-auto">
                        {Object.keys(groupedVideos).length === 0 ? (
                          <div className="p-6 text-center text-muted-foreground">
                            কোনো ভিডিও পাওয়া যায়নি
                          </div>
                        ) : (
                          Object.entries(groupedVideos).map(([subjectName, subjectVideos]) => (
                            <div key={subjectName}>
                              <div className="px-4 py-2 bg-muted/50 border-b">
                                <h3 className="font-semibold text-sm">{subjectName}</h3>
                              </div>
                              {subjectVideos.map((video) => (
                                <button
                                  key={video.id}
                                  onClick={() => setSelectedVideo(video)}
                                  className={`w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors border-b last:border-b-0 text-left ${
                                    selectedVideo?.id === video.id ? "bg-primary/10" : ""
                                  }`}
                                >
                                  <div className={`p-2 rounded-lg shrink-0 ${
                                    selectedVideo?.id === video.id 
                                      ? "bg-primary text-primary-foreground" 
                                      : "bg-muted"
                                  }`}>
                                    {video.video_type === "live" ? (
                                      <Radio className="w-4 h-4" />
                                    ) : (
                                      <PlayCircle className="w-4 h-4" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className={`font-medium text-sm truncate ${
                                      selectedVideo?.id === video.id ? "text-primary" : ""
                                    }`}>
                                      {video.title}
                                    </p>
                                    <p className="text-xs text-muted-foreground truncate">
                                      {video.is_all_units ? "সব ইউনিট" : video.units?.name || ""}
                                    </p>
                                  </div>
                                  {video.video_type === "live" && (
                                    <Badge className="bg-destructive text-destructive-foreground text-xs shrink-0">
                                      LIVE
                                    </Badge>
                                  )}
                                </button>
                              ))}
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Exams Tab */}
            <TabsContent value="exams" className="space-y-4">
              {exams.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <ClipboardList className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">এই কোর্সে এখনো কোনো পরীক্ষা যোগ করা হয়নি</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-3">
                  {exams.map((exam) => (
                    <Link
                      key={exam.id}
                      to={getExamUrl(course.slug, exam.slug, exam.exam_type)}
                      className="block"
                    >
                      <Card className="hover:border-primary/30 transition-colors">
                        <CardContent className="p-4 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-lg bg-primary/10">
                              <ClipboardList className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-semibold">{exam.name}</h3>
                              <p className="text-sm text-muted-foreground">
                                {exam.duration_minutes} মিনিট • {exam.total_marks} মার্কস
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge variant={
                              exam.exam_type === "live" ? "destructive" : 
                              exam.exam_type === "test" ? "default" : "secondary"
                            }>
                              {exam.exam_type === "live" ? "লাইভ" : 
                               exam.exam_type === "test" ? "টেস্ট" : "প্র্যাক্টিস"}
                            </Badge>
                            <ChevronRight className="w-5 h-5 text-muted-foreground" />
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Routine Tab */}
            <TabsContent value="routine" className="space-y-6">
              {/* Active Routines */}
              {course && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-primary" />
                    <h3 className="text-lg font-semibold">অ্যাক্টিভ রুটিন</h3>
                  </div>
                  <ActiveRoutineCard courseIds={[course.id]} showTitle={false} />
                </div>
              )}
              
              {/* Course PDF Routine */}
              {course.routine_pdf_url ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="p-4 rounded-xl bg-primary/10">
                          <FileText className="w-8 h-8 text-primary" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold">কোর্স রুটিন PDF</h3>
                          <p className="text-sm text-muted-foreground">
                            ক্লাস এবং পরীক্ষার সময়সূচী
                          </p>
                        </div>
                      </div>
                      <a href={course.routine_pdf_url} target="_blank" rel="noopener noreferrer">
                        <Button className="gap-2">
                          <Download className="w-4 h-4" />
                          ডাউনলোড করুন
                        </Button>
                      </a>
                    </div>
                  </CardContent>
                </Card>
              ) : !course && (
                <Card>
                  <CardContent className="py-12 text-center">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">এই কোর্সে এখনো কোনো রুটিন যোগ করা হয়নি</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </Layout>
  );
};

export default PremiumCourseDetails;
