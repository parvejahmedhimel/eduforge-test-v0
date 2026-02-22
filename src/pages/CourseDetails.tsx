import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import LoadingSpinner from "@/components/ui/loading-spinner";
import DiscountTimer from "@/components/DiscountTimer";
import SecureYouTubeEmbed from "@/components/course/SecureYouTubeEmbed";
import {
  BookOpen,
  Clock,
  Users,
  CheckCircle,
  PlayCircle,
  FileText,
  Award,
  ArrowRight,
  Star,
  Download,
  Library,
  Sparkles,
  Trophy,
  Target,
  Crown,
} from "lucide-react";
import { toast } from "sonner";

interface Course {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discounted_price: number | null;
  discount_end_time: string | null;
  thumbnail_url: string | null;
  features: string[];
  routine_pdf_url: string | null;
  youtube_video_url: string | null;
}

interface Mentor {
  id: string;
  name: string;
  designation: string | null;
  bio: string | null;
  photo_url: string | null;
}

interface Exam {
  id: string;
  name: string;
  exam_type: string;
  duration_minutes: number;
  total_marks: number;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

interface ATCSettings {
  id: string;
  course_id: string;
  is_enabled: boolean;
  min_weekly_submissions: number;
  ban_duration_days: number;
}

const CourseDetails = () => {
  const { coursename } = useParams<{ coursename: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [questionBankTypes, setQuestionBankTypes] = useState<QuestionBankType[]>([]);
  const [atcSettings, setAtcSettings] = useState<ATCSettings | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourseData = async () => {
      if (!coursename) return;

      // Fetch course
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", coursename)
        .eq("is_active", true)
        .maybeSingle();

      if (courseError || !courseData) {
        toast.error("কোর্স পাওয়া যায়নি");
        navigate("/courses");
        return;
      }

      setCourse({
        ...courseData,
        features: Array.isArray(courseData.features) 
          ? (courseData.features as unknown[]).map(f => String(f)) 
          : [],
        discount_end_time: (courseData as any).discount_end_time || null,
        routine_pdf_url: (courseData as any).routine_pdf_url || null,
        youtube_video_url: (courseData as any).youtube_video_url || null,
      });

      // Fetch mentors
      const { data: mentorData } = await supabase
        .from("course_mentors")
        .select("mentor_id, mentors(*)")
        .eq("course_id", courseData.id);

      if (mentorData) {
        setMentors(mentorData.map((m: any) => m.mentors).filter(Boolean));
      }

      // Fetch exams - both direct and via exam_courses junction
      const { data: directExamData } = await supabase
        .from("exams")
        .select("id, name, exam_type, duration_minutes, total_marks")
        .eq("course_id", courseData.id)
        .eq("is_active", true);

      // Fetch exams via exam_courses junction table
      const { data: junctionExams } = await supabase
        .from("exam_courses")
        .select("exam_id")
        .eq("course_id", courseData.id);

      let allExams = directExamData || [];

      if (junctionExams && junctionExams.length > 0) {
        const junctionExamIds = junctionExams.map((j: any) => j.exam_id);
        const existingIds = allExams.map(e => e.id);
        const newExamIds = junctionExamIds.filter(id => !existingIds.includes(id));

        if (newExamIds.length > 0) {
          const { data: additionalExams } = await supabase
            .from("exams")
            .select("id, name, exam_type, duration_minutes, total_marks")
            .in("id", newExamIds)
            .eq("is_active", true);

          if (additionalExams) {
            allExams = [...allExams, ...additionalExams];
          }
        }
      }

      setExams(allExams);

      // Fetch Question Bank Types for this course
      const { data: qbAccessData } = await supabase
        .from("course_question_bank_access")
        .select("question_bank_type_id, question_bank_types(*)")
        .eq("course_id", courseData.id);

      if (qbAccessData) {
        const types = qbAccessData
          .map((a: any) => a.question_bank_types)
          .filter(Boolean) as QuestionBankType[];
        setQuestionBankTypes(types);
      }

      // Fetch ATC Settings for this course
      const { data: atcData } = await supabase
        .from("atc_settings")
        .select("*")
        .eq("course_id", courseData.id)
        .eq("is_enabled", true)
        .maybeSingle();

      if (atcData) {
        setAtcSettings(atcData);
      }

      // Check enrollment
      if (user) {
        const { data: enrollment } = await supabase
          .from("enrollments")
          .select("id")
          .eq("user_id", user.id)
          .eq("course_id", courseData.id)
          .maybeSingle();

        setIsEnrolled(!!enrollment);
      }

      setLoading(false);
    };

    fetchCourseData();
  }, [coursename, user, navigate]);

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!course) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">কোর্স পাওয়া যায়নি</h2>
            <Link to="/courses">
              <Button>সকল কোর্স দেখুন</Button>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  const hasDiscount = course.discounted_price && course.discounted_price < course.price;
  const discountPercent = hasDiscount
    ? Math.round(((course.price - course.discounted_price!) / course.price) * 100)
    : 0;
  const finalPrice = hasDiscount ? course.discounted_price : course.price;
  
  // Check if course is free (price is 0)
  const isFree = finalPrice === 0;

  // Check if discount is still valid
  const isDiscountValid = hasDiscount && course.discount_end_time && new Date(course.discount_end_time) > new Date();

  const courseIncludes = [
    { icon: PlayCircle, text: `${exams.length}+ পরীক্ষা` },
    { icon: FileText, text: "বিস্তারিত সমাধান" },
    { icon: Award, text: "সার্টিফিকেট" },
    { icon: Clock, text: "আজীবন অ্যাক্সেস" },
    ...(questionBankTypes.length > 0 
      ? [{ icon: Library, text: `${questionBankTypes.length}টি প্রশ্ন ব্যাংক` }]
      : []
    ),
    ...(atcSettings 
      ? [{ icon: Trophy, text: "ATC সিস্টেম" }]
      : []
    ),
  ];

  return (
    <Layout>
      <div className="min-h-screen pb-28 md:pb-24 lg:pb-12 py-8 md:py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Course Header */}
              <div className="space-y-4">
                {hasDiscount && (
                  <Badge className="bg-destructive text-destructive-foreground">
                    {discountPercent}% ছাড়!
                  </Badge>
                )}
                <h1 className="text-3xl md:text-4xl font-bold">{course.name}</h1>
                {course.description && (
                  <p className="text-lg text-muted-foreground">{course.description}</p>
                )}

                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <span>{mentors.length} মেন্টর</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary" />
                    <span>{exams.length} পরীক্ষা</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-warning" />
                    <span>4.8 রেটিং</span>
                  </div>
                </div>
              </div>

              {/* YouTube Video */}
              {course.youtube_video_url && (
                <div className="space-y-3">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <PlayCircle className="w-5 h-5 text-primary" />
                    কোর্স ভিডিও
                  </h2>
                  <SecureYouTubeEmbed 
                    videoUrl={course.youtube_video_url} 
                    title={`${course.name} - প্রোমোশনাল ভিডিও`}
                    requireAuth={false}
                  />
                </div>
              )}

              {/* Thumbnail (only show if no video) */}
              {!course.youtube_video_url && course.thumbnail_url && (
                <div className="rounded-xl overflow-hidden aspect-video">
                  <img
                    src={course.thumbnail_url}
                    alt={course.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Discount Timer */}
              {isDiscountValid && course.discount_end_time && (
                <DiscountTimer endTime={course.discount_end_time} />
              )}

              {/* Features */}
              {course.features.length > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-xl font-semibold mb-4">এই কোর্সে যা আছে</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {course.features.map((feature, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Question Bank Access - Premium Section */}
              {questionBankTypes.length > 0 && (
                <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-transparent to-accent/5">
                  <CardContent className="p-0">
                    {/* Header with gradient */}
                    <div className="relative p-6 pb-4">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-primary/10 to-transparent rounded-bl-full" />
                      <div className="relative flex items-center gap-3">
                        <div className="p-3 rounded-xl bg-gradient-primary shadow-lg shadow-primary/25">
                          <Library className="w-6 h-6 text-primary-foreground" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-xl font-semibold">প্রশ্ন ব্যাংক অ্যাক্সেস</h2>
                            <Badge className="bg-gradient-primary text-primary-foreground border-0">
                              <Sparkles className="w-3 h-3 mr-1" />
                              Premium
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            এই কোর্সের সাথে পাচ্ছেন {questionBankTypes.length}টি প্রশ্ন ব্যাংক
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* QB Types Grid */}
                    <div className="px-6 pb-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {questionBankTypes.map((qbType, index) => (
                          <div
                            key={qbType.id}
                            className="group relative p-4 rounded-xl bg-card/80 border border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300"
                          >
                            {/* Numbered badge */}
                            <div className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-gradient-primary flex items-center justify-center text-xs font-bold text-primary-foreground shadow-md">
                              {index + 1}
                            </div>
                            
                            <div className="flex items-start gap-3 pl-2">
                              <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                                <BookOpen className="w-5 h-5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold group-hover:text-primary transition-colors">
                                  {qbType.name}
                                </h3>
                                {qbType.description && (
                                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                    {qbType.description}
                                  </p>
                                )}
                              </div>
                              <CheckCircle className="w-5 h-5 text-primary/60 group-hover:text-primary transition-colors flex-shrink-0" />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Info text */}
                      <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border/50">
                        <p className="text-xs text-muted-foreground flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                          কোর্সে ভর্তি হলেই এই প্রশ্ন ব্যাংকগুলোতে সম্পূর্ণ অ্যাক্সেস পাবেন
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* ATC (Attendance Tracking Compliance) Section */}
              {atcSettings && (
                <Card className="overflow-hidden border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-transparent to-orange-500/5">
                  <CardContent className="p-0">
                    {/* Header with gradient */}
                    <div className="relative p-6 pb-4">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-amber-500/10 to-transparent rounded-bl-full" />
                      <div className="relative flex items-center gap-3">
                        <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg shadow-amber-500/25">
                          <Trophy className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-xl font-semibold">ATC সিস্টেম</h2>
                            <Badge className="bg-gradient-to-r from-amber-500 to-orange-600 text-white border-0">
                              <Target className="w-3 h-3 mr-1" />
                              Active
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            প্রতিদিনের অগ্রগতি ট্র্যাকিং ও লিডারবোর্ড
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* ATC Features */}
                    <div className="px-6 pb-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Daily Progress Tracking */}
                        <div className="group relative p-4 rounded-xl bg-card/80 border border-border/50 hover:border-amber-500/30 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-amber-500/10 group-hover:bg-amber-500/20 transition-colors">
                              <Target className="w-5 h-5 text-amber-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold group-hover:text-amber-500 transition-colors">
                                প্রতিদিনের অগ্রগতি
                              </h3>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                প্রতিদিন কতটুকু পড়লেন তা জমা দিন
                              </p>
                            </div>
                            <CheckCircle className="w-5 h-5 text-amber-500/60 group-hover:text-amber-500 transition-colors flex-shrink-0" />
                          </div>
                        </div>

                        {/* Leaderboard */}
                        <div className="group relative p-4 rounded-xl bg-card/80 border border-border/50 hover:border-amber-500/30 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-amber-500/10 group-hover:bg-amber-500/20 transition-colors">
                              <Trophy className="w-5 h-5 text-amber-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold group-hover:text-amber-500 transition-colors">
                                লিডারবোর্ড
                              </h3>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                সেরা শিক্ষার্থীদের সাথে প্রতিযোগিতা
                              </p>
                            </div>
                            <CheckCircle className="w-5 h-5 text-amber-500/60 group-hover:text-amber-500 transition-colors flex-shrink-0" />
                          </div>
                        </div>
                      </div>

                      {/* Info text */}
                      <div className="mt-4 p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                        <p className="text-xs text-muted-foreground flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                          সপ্তাহে ন্যূনতম {atcSettings.min_weekly_submissions} দিন অগ্রগতি জমা দিতে হবে
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
              {course.routine_pdf_url && (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-lg bg-primary/10">
                          <FileText className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold">কোর্স রুটিন</h3>
                          <p className="text-sm text-muted-foreground">ক্লাস এবং পরীক্ষার সময়সূচী</p>
                        </div>
                      </div>
                      <a href={course.routine_pdf_url} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" className="gap-2">
                          <Download className="w-4 h-4" />
                          ডাউনলোড
                        </Button>
                      </a>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mentors */}
              {mentors.length > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-xl font-semibold mb-4">মেন্টরগণ</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {mentors.map((mentor) => (
                        <div
                          key={mentor.id}
                          className="flex items-start gap-4 p-4 rounded-lg bg-muted/50"
                        >
                          <Avatar className="w-14 h-14">
                            <AvatarImage src={mentor.photo_url || undefined} />
                            <AvatarFallback className="bg-primary/20 text-primary">
                              {mentor.name.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-semibold">{mentor.name}</h3>
                            {mentor.designation && (
                              <p className="text-sm text-muted-foreground">{mentor.designation}</p>
                            )}
                            {mentor.bio && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                {mentor.bio}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Exams Preview */}
              {exams.length > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-xl font-semibold mb-4">পরীক্ষাসমূহ</h2>
                    <div className="space-y-3">
                      {exams.slice(0, 5).map((exam) => (
                        <div
                          key={exam.id}
                          className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-primary/10">
                              <BookOpen className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-medium">{exam.name}</h3>
                              <p className="text-xs text-muted-foreground">
                                {exam.duration_minutes} মিনিট • {exam.total_marks} মার্কস
                              </p>
                            </div>
                          </div>
                          <Badge variant="secondary">
                            {exam.exam_type === "live" ? "লাইভ" : exam.exam_type === "practice" ? "প্র্যাক্টিস" : "টেস্ট"}
                          </Badge>
                        </div>
                      ))}
                      {exams.length > 5 && (
                        <p className="text-center text-muted-foreground text-sm">
                          +{exams.length - 5} আরও পরীক্ষা
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar - Purchase Card */}
            <div className="lg:col-span-1">
              <Card className="sticky top-24 border-primary/20 hidden lg:block">
                <CardContent className="p-6 space-y-6">
                  {/* Price */}
                  <div className="text-center">
                    {isFree ? (
                      <div className="space-y-1">
                        <div className="text-4xl font-bold text-primary">ফ্রি!</div>
                        {course.price > 0 && (
                          <div className="text-lg text-muted-foreground line-through">৳{course.price}</div>
                        )}
                      </div>
                    ) : hasDiscount ? (
                      <div className="space-y-1">
                        <div className="text-4xl font-bold text-primary">৳{finalPrice}</div>
                        <div className="text-lg text-muted-foreground line-through">৳{course.price}</div>
                      </div>
                    ) : (
                      <div className="text-4xl font-bold text-primary">৳{finalPrice}</div>
                    )}
                  </div>

                  {/* Course Includes */}
                  <div className="space-y-3">
                    <h3 className="font-semibold">এই কোর্সে আছে:</h3>
                    {courseIncludes.map((item, i) => (
                      <div key={i} className="flex items-center gap-3 text-sm">
                        <item.icon className="w-4 h-4 text-primary" />
                        <span>{item.text}</span>
                      </div>
                    ))}
                  </div>

                  {/* CTA Button */}
                  {isEnrolled ? (
                    <div className="space-y-3">
                      <Link to={`/course/${course.slug}/details/premium=true`} className="block">
                        <Button className="w-full h-12 text-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90 text-white">
                          <Crown className="mr-2 w-5 h-5" />
                          প্রিমিয়াম কন্টেন্ট
                        </Button>
                      </Link>
                      <Link to="/dashboard" className="block">
                        <Button variant="outline" className="w-full h-11">
                          ড্যাশবোর্ডে যান
                          <ArrowRight className="ml-2 w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  ) : isFree ? (
                    <Link to={`/course/${course.slug}/access=free`} className="block">
                      <Button className="w-full h-12 text-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:opacity-90 text-white">
                        ফ্রি অ্যাক্সেস নিন
                        <ArrowRight className="ml-2 w-5 h-5" />
                      </Button>
                    </Link>
                  ) : (
                    <Link to={`/course/${course.slug}/buy-now`} className="block">
                      <Button className="w-full h-12 text-lg bg-gradient-primary hover:opacity-90">
                        এখনই কিনুন
                        <ArrowRight className="ml-2 w-5 h-5" />
                      </Button>
                    </Link>
                  )}

                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Fixed Bottom CTA for Mobile - positioned above bottom nav */}
        <div className="fixed bottom-16 left-0 right-0 p-3 bg-card/95 backdrop-blur-xl border-t border-border/50 lg:hidden z-40 safe-area-bottom">
          <div className="flex items-center justify-between gap-3">
            <div className="flex-shrink-0">
              {isFree ? (
                <div className="flex flex-col">
                  <span className="text-xl font-bold text-green-500">ফ্রি!</span>
                  {course.price > 0 && (
                    <span className="text-xs text-muted-foreground line-through">৳{course.price}</span>
                  )}
                </div>
              ) : hasDiscount ? (
                <div className="flex flex-col">
                  <span className="text-xl font-bold text-primary">৳{finalPrice}</span>
                  <span className="text-xs text-muted-foreground line-through">৳{course.price}</span>
                </div>
              ) : (
                <span className="text-xl font-bold text-primary">৳{finalPrice}</span>
              )}
            </div>
            {isEnrolled ? (
              <Link to={`/course/${course.slug}/details/premium=true`} className="flex-1">
                <Button className="w-full h-11 text-base bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90 text-white rounded-xl shadow-lg shadow-amber-500/25">
                  <Crown className="mr-2 w-4 h-4" />
                  প্রিমিয়াম কন্টেন্ট
                </Button>
              </Link>
            ) : isFree ? (
              <Link to={`/course/${course.slug}/access=free`} className="flex-1">
                <Button className="w-full h-11 text-base bg-gradient-to-r from-green-500 to-emerald-600 hover:opacity-90 text-white rounded-xl shadow-lg shadow-green-500/25">
                  ফ্রি অ্যাক্সেস নিন
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <Link to={`/course/${course.slug}/buy-now`} className="flex-1">
                <Button className="w-full h-11 text-base bg-gradient-primary hover:opacity-90 rounded-xl shadow-lg shadow-primary/25">
                  এখনই কিনুন
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default CourseDetails;
