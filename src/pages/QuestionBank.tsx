import { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllQuestionIdsByType } from "@/lib/supabaseHelpers";
import { useAuth } from "@/hooks/useAuth";
import { useATCBan } from "@/hooks/useATCBan";
import { useBookmarks } from "@/hooks/useBookmarks";
import { useQBCache } from "@/hooks/useQBCache";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import LoadingSpinner from "@/components/ui/loading-spinner";
import MathText from "@/components/MathText";
import ATCBanWarning from "@/components/dashboard/ATCBanWarning";
import { BookmarkButton } from "@/components/BookmarkButton";
import { EyeToggleButton } from "@/components/EyeToggleButton";
import { Search, Filter, X, BookOpen, Lock, ChevronDown, FileText, CheckCircle, XCircle, Eye, EyeOff, ArrowLeft, Ban, Bookmark, Download, RefreshCw, Database, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeOptionKey, normalizeQuestionOptions } from "@/lib/questionOptions";
import { useNavigate, useParams, Link } from "react-router-dom";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

interface Subject {
  id: string;
  name: string;
}

interface Paper {
  id: string;
  name: string;
  subject_id: string;
}

interface Unit {
  id: string;
  name: string;
  paper_id: string;
}

interface QuestionOptions {
  a: string;
  b: string;
  c: string;
  d: string;
}

interface Question {
  id: string;
  question_text: string;
  options: QuestionOptions | string[];
  correct_answer: string;
  explanation: string | null;
  is_latex: boolean;
  difficulty: string;
  subject_id: string | null;
  paper_id: string | null;
  unit_id: string | null;
  question_bank_type_id: string | null;
  image_url: string | null;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

const QUESTIONS_PER_PAGE = 20;

const QuestionBank = () => {
  const { user, cachedSession, loading: authLoading } = useAuth();
  const { activeBans, loading: banLoading } = useATCBan();
  const { isBookmarked, toggleBookmark, count: bookmarkCount } = useBookmarks();
  const navigate = useNavigate();
  const { typeSlug } = useParams<{ typeSlug: string }>();
  
  // Filter for bookmarked only
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false);

  const [questionBankType, setQuestionBankType] = useState<QuestionBankType | null>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [accessLoading, setAccessLoading] = useState(true);
  const [accessChecked, setAccessChecked] = useState(false);
  const [accessCourseId, setAccessCourseId] = useState<string | null>(null);

  // Prevent stale async responses from earlier renders from overwriting newer state
  const accessReqIdRef = useRef(0);
  
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterPaper, setFilterPaper] = useState("");
  const [filterUnit, setFilterUnit] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Answer visibility state per question
  const [visibleAnswers, setVisibleAnswers] = useState<Record<string, boolean>>({});
  // Global show all answers toggle
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  // Offline cache hook - only for downloading, not for reading on this page
  const {
    isCacheValid,
    cacheInfo,
    isDownloading,
    downloadProgress,
    downloadStatus,
    downloadCache,
    refreshCache,
    clearCache,
  } = useQBCache({ typeId: questionBankType?.id || null, typeName: questionBankType?.name, enabled: hasAccess });

  // Filtered papers based on selected subject
  const filteredPapers = useMemo(() => {
    if (!filterSubject) return papers;
    return papers.filter((p) => p.subject_id === filterSubject);
  }, [papers, filterSubject]);

  // Filtered units based on selected paper
  const filteredUnits = useMemo(() => {
    if (!filterPaper) return units;
    return units.filter((u) => u.paper_id === filterPaper);
  }, [units, filterPaper]);

  const fetchCategoriesData = async (typeId: string) => {
    // Always fetch from database - this is the online-only page
    const [subjectsRes, papersRes, unitsRes] = await Promise.all([
      supabase.from("subjects").select("*").eq("question_bank_type_id", typeId).order("name"),
      supabase.from("papers").select("*").eq("question_bank_type_id", typeId).order("name"),
      supabase.from("units").select("*").eq("question_bank_type_id", typeId).order("name"),
    ]);

    if (subjectsRes.data) setSubjects(subjectsRes.data);
    if (papersRes.data) setPapers(papersRes.data);
    if (unitsRes.data) setUnits(unitsRes.data);
  };

  // Check access for specific question bank type - ONLINE ONLY
  const checkTypeAccess = async () => {
    if (!typeSlug) {
      setAccessLoading(false);
      setAccessChecked(true);
      return;
    }

    // Require user to be logged in
    if (!user) {
      setAccessLoading(false);
      setAccessChecked(true);
      return;
    }

    const reqId = ++accessReqIdRef.current;
    setAccessLoading(true);
    setAccessChecked(false);

    try {
      // Get the question bank type by slug
      const { data: typeData } = await supabase
        .from("question_bank_types")
        .select("*")
        .eq("slug", typeSlug)
        .eq("is_active", true)
        .maybeSingle();

      if (!typeData) {
        setQuestionBankType(null);
        if (reqId === accessReqIdRef.current) {
          setHasAccess(false);
          setAccessCourseId(null);
          setAccessLoading(false);
          setAccessChecked(true);
        }
        return;
      }

      // Only apply if this is the latest request
      if (reqId !== accessReqIdRef.current) return;
      setQuestionBankType(typeData);

      // Get user's enrolled courses
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("user_id", user.id);

      if (!enrollments || enrollments.length === 0) {
        if (reqId === accessReqIdRef.current) {
          setHasAccess(false);
          setAccessCourseId(null);
          setAccessLoading(false);
          setAccessChecked(true);
        }
        return;
      }

      const courseIds = enrollments.map((e) => e.course_id);

      // Check if any of these courses have access to this question bank type
      const { data: accessData } = await supabase
        .from("course_question_bank_access")
        .select("id, course_id")
        .eq("question_bank_type_id", typeData.id)
        .in("course_id", courseIds)
        .limit(1);

      if (reqId === accessReqIdRef.current) {
        if (accessData && accessData.length > 0) {
          setHasAccess(true);
          setAccessCourseId(accessData[0].course_id);
        } else {
          setHasAccess(false);
          setAccessCourseId(null);
        }
      }
    } catch (error) {
      console.error("Error checking access:", error);
    } finally {
      // Always end loading only for the latest request
      if (reqId === accessReqIdRef.current) {
        setAccessLoading(false);
        setAccessChecked(true);
      }
    }
  };

  const fetchQuestions = async (reset = true) => {
    if (!questionBankType) return;
    
    if (reset) {
      setLoading(true);
      setQuestions([]);
    } else {
      setLoadingMore(true);
    }

    try {
      const currentCount = reset ? 0 : questions.length;

      // Build query with junction table join - more efficient single query
      let query = supabase
        .from("questions")
        .select(`
          *,
          question_question_bank_types!inner(question_bank_type_id)
        `, { count: "exact" })
        .eq("question_question_bank_types.question_bank_type_id", questionBankType.id)
        .order("created_at", { ascending: false });

      // Apply filters
      if (filterSubject) query = query.eq("subject_id", filterSubject);
      if (filterPaper) query = query.eq("paper_id", filterPaper);
      if (filterUnit) query = query.eq("unit_id", filterUnit);
      if (filterDifficulty) query = query.eq("difficulty", filterDifficulty);
      if (searchQuery) query = query.ilike("question_text", `%${searchQuery}%`);

      // Apply range for pagination
      query = query.range(currentCount, currentCount + QUESTIONS_PER_PAGE - 1);

      const { data, error, count } = await query;

      if (error) {
        console.error("Error fetching questions:", error);
        // Fallback to old method if join fails
        await fetchQuestionsLegacy(reset, currentCount);
        return;
      }

      const mappedQuestions = (data || []).map((q) => ({
        ...q,
        options: q.options as QuestionOptions | string[],
      }));

      if (reset) {
        setQuestions(mappedQuestions);
        setTotalCount(count || 0);
      } else {
        setQuestions((prev) => [...prev, ...mappedQuestions]);
      }

      setHasMore((count || 0) > currentCount + (data?.length || 0));
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Fallback method for older approach - uses helper to bypass 1000 row limit
  const fetchQuestionsLegacy = async (reset: boolean, currentCount: number) => {
    try {
      // First, get ALL question IDs linked to this type via junction table (bypasses 1000 limit)
      const questionIds = await fetchAllQuestionIdsByType(questionBankType!.id);

      if (questionIds.length === 0) {
        setQuestions([]);
        setTotalCount(0);
        setHasMore(false);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      // Build the query with filters
      let query = supabase
        .from("questions")
        .select("*", { count: "exact" })
        .in("id", questionIds)
        .order("created_at", { ascending: false });

      // Apply filters
      if (filterSubject) query = query.eq("subject_id", filterSubject);
      if (filterPaper) query = query.eq("paper_id", filterPaper);
      if (filterUnit) query = query.eq("unit_id", filterUnit);
      if (filterDifficulty) query = query.eq("difficulty", filterDifficulty);
      if (searchQuery) query = query.ilike("question_text", `%${searchQuery}%`);

      // Apply range for pagination
      query = query.range(currentCount, currentCount + QUESTIONS_PER_PAGE - 1);

      const { data, error, count } = await query;

      if (error) {
        console.error("Error fetching questions:", error);
        return;
      }

      const mappedQuestions = (data || []).map((q) => ({
        ...q,
        options: q.options as QuestionOptions | string[],
      }));

      if (reset) {
        setQuestions(mappedQuestions);
        setTotalCount(count || 0);
      } else {
        setQuestions((prev) => [...prev, ...mappedQuestions]);
      }

      setHasMore((count || 0) > currentCount + (data?.length || 0));
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Fetch categories when questionBankType is available
  useEffect(() => {
    if (questionBankType) {
      fetchCategoriesData(questionBankType.id);
    }
  }, [questionBankType]);

  // Check access when user or typeSlug changes
  useEffect(() => {
    if (!typeSlug) {
      setAccessLoading(false);
      setAccessChecked(true);
      return;
    }

    if (!user) {
      setAccessLoading(false);
      setAccessChecked(true);
      return;
    }

    checkTypeAccess();
  }, [user, typeSlug]);

  // Fetch questions when access is granted
  useEffect(() => {
    if (hasAccess && questionBankType) {
      fetchQuestions(true);
    }
  }, [hasAccess, questionBankType, filterSubject, filterPaper, filterUnit, filterDifficulty, searchQuery]);

  // Reset dependent filters when parent changes
  useEffect(() => {
    setFilterPaper("");
    setFilterUnit("");
  }, [filterSubject]);

  useEffect(() => {
    setFilterUnit("");
  }, [filterPaper]);

  const clearFilters = () => {
    setSearchQuery("");
    setFilterSubject("");
    setFilterPaper("");
    setFilterUnit("");
    setFilterDifficulty("");
  };

  const hasActiveFilters = filterSubject || filterPaper || filterUnit || filterDifficulty || searchQuery;

  const toggleAnswerVisibility = (questionId: string) => {
    setVisibleAnswers((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const toggleAllAnswers = () => {
    setShowAllAnswers((prev) => !prev);
  };

  // Check if answer is visible (either globally or individually)
  const isAnswerVisible = (questionId: string) => {
    return showAllAnswers || visibleAnswers[questionId];
  };

  const getSubjectName = (id: string | null) => subjects.find((s) => s.id === id)?.name || "";
  const getPaperName = (id: string | null) => papers.find((p) => p.id === id)?.name || "";
  const getUnitName = (id: string | null) => units.find((u) => u.id === id)?.name || "";

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "easy":
        return "bg-green-500/10 text-green-500 border-green-500/30";
      case "medium":
        return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
      case "hard":
        return "bg-red-500/10 text-red-500 border-red-500/30";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const getDifficultyLabel = (difficulty: string) => {
    switch (difficulty) {
      case "easy":
        return "সহজ";
      case "medium":
        return "মাঝারি";
      case "hard":
        return "কঠিন";
      default:
        return difficulty;
    }
  };

  const getOptionLabel = (key: string) => {
    const labels: Record<string, string> = { a: "ক", b: "খ", c: "গ", d: "ঘ" };
    return labels[key] || key.toUpperCase();
  };

  // Check if user is banned for the course that provides QB access
  const isBannedForQB = accessCourseId ? activeBans.some(ban => ban.course_id === accessCourseId) : false;
  const qbBan = accessCourseId ? activeBans.find(ban => ban.course_id === accessCourseId) : undefined;

  // Loading states
  if (authLoading || accessLoading || banLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  // Not logged in
  if (!user) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">লগইন প্রয়োজন</h2>
              <p className="text-muted-foreground mb-6">
                প্রশ্ন ব্যাংক দেখতে লগইন করুন
              </p>
              <Button onClick={() => navigate("/login")} className="bg-gradient-primary">
                লগইন করুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Type not found
  if (!questionBankType) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">প্রশ্ন ব্যাংক পাওয়া যায়নি</h2>
              <p className="text-muted-foreground mb-6">
                এই প্রশ্ন ব্যাংক বিদ্যমান নেই বা নিষ্ক্রিয় করা হয়েছে
              </p>
              <Link to="/question-bank">
                <Button className="bg-gradient-primary">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  সব প্রশ্ন ব্যাংক দেখুন
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // No access (avoid flashing this while access check is still in-flight)
  if (accessChecked && !accessLoading && !hasAccess) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">{questionBankType.name} অ্যাক্সেস নেই</h2>
              <p className="text-muted-foreground mb-6">
                এই প্রশ্ন ব্যাংক দেখতে একটি কোর্স কিনুন যেখানে এই প্রশ্ন ব্যাংক অ্যাক্সেস আছে
              </p>
              <div className="flex flex-col gap-2">
                <Button onClick={() => navigate("/courses")} className="bg-gradient-primary">
                  কোর্স দেখুন
                </Button>
                <Link to="/question-bank">
                  <Button variant="outline" className="w-full">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    সব প্রশ্ন ব্যাংক
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Banned from QB access
  if (isBannedForQB && qbBan) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-xl mx-auto text-center">
            <CardContent className="pt-8 pb-8 space-y-6">
              <div className="w-20 h-20 mx-auto rounded-full bg-destructive/20 flex items-center justify-center">
                <Ban className="w-10 h-10 text-destructive" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2 text-destructive">প্রশ্ন ব্যাংক অ্যাক্সেস নেই</h2>
                <p className="text-muted-foreground">
                  ATC নিয়মিত submit না করায় আপনাকে সাময়িকভাবে প্রশ্ন ব্যাংক থেকে ব্যান করা হয়েছে।
                </p>
              </div>
              
              <ATCBanWarning bans={[qbBan]} variant="full" />

              <div className="flex flex-col gap-2">
                <Button onClick={() => navigate("/dashboard")} className="bg-gradient-primary">
                  ড্যাশবোর্ডে ফিরুন
                </Button>
                <Link to="/question-bank">
                  <Button variant="outline" className="w-full">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    সব প্রশ্ন ব্যাংক
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 pb-40 md:pb-24">
        {/* Back Link */}
        <Link to="/question-bank" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" />
          সব প্রশ্ন ব্যাংক
        </Link>

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold gradient-text">{questionBankType.name}</h1>
          {questionBankType.description && (
            <p className="text-muted-foreground mt-1">{questionBankType.description}</p>
          )}
        </div>

        {/* Offline Download Card - Simplified */}
        <Card className="mb-4">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              {/* Cache Status */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-primary/10">
                  <Database className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-xs sm:text-sm truncate">
                    অফলাইন সংরক্ষণ
                    {isCacheValid && cacheInfo && (
                      <span className="text-muted-foreground font-normal ml-1">
                        • {cacheInfo.questionCount} প্রশ্ন
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate">
                    {isCacheValid 
                      ? `সর্বশেষ: ${new Date(cacheInfo?.downloadedAt || 0).toLocaleDateString('bn-BD')}` 
                      : "অফলাইনে দেখতে ডাউনলোড করুন"}
                  </p>
                </div>
              </div>

              {/* Cache Actions */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {isDownloading ? (
                  <div className="w-24 sm:w-32 space-y-0.5">
                    <Progress value={downloadProgress} className="h-1.5" />
                    <p className="text-[9px] sm:text-xs text-muted-foreground text-center truncate">{downloadProgress}%</p>
                  </div>
                ) : !isCacheValid ? (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={downloadCache}
                    className="bg-gradient-primary h-8 text-xs px-2 sm:px-3"
                  >
                    <Download className="w-3.5 h-3.5 sm:mr-1" />
                    <span className="hidden sm:inline">ডাউনলোড করুন</span>
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={refreshCache}
                      className="h-8 text-xs px-2 sm:px-3"
                      title="আপডেট করুন"
                    >
                      <RefreshCw className="w-3.5 h-3.5 sm:mr-1" />
                      <span className="hidden sm:inline">আপডেট</span>
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          title="ক্যাশ মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
                        <AlertDialogHeader>
                          <AlertDialogTitle>ক্যাশ মুছে ফেলবেন?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {cacheInfo?.questionCount || 0} টি সংরক্ষিত প্রশ্ন মুছে যাবে। 
                            অফলাইনে দেখতে আবার ডাউনলোড করতে হবে।
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>বাতিল</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={clearCache}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            মুছে ফেলুন
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Search and Filters */}
        <Card className="mb-6">
          <CardContent className="p-4">
            {/* Search Bar */}
            <div className="flex gap-2 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="প্রশ্ন খুঁজুন..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button
                variant={showFilters ? "secondary" : "outline"}
                size="icon"
                onClick={() => setShowFilters(!showFilters)}
                className="shrink-0"
              >
                <Filter className="w-4 h-4" />
              </Button>
            </div>

            {/* Filters */}
            {showFilters && (
              <div className="space-y-3 pt-4 border-t">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Select value={filterSubject || "all"} onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="বিষয়" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সকল বিষয়</SelectItem>
                      {subjects.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterPaper || "all"} onValueChange={(v) => setFilterPaper(v === "all" ? "" : v)} disabled={!filterSubject}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="পত্র" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সকল পত্র</SelectItem>
                      {filteredPapers.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterUnit || "all"} onValueChange={(v) => setFilterUnit(v === "all" ? "" : v)} disabled={!filterPaper}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="অধ্যায়" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সকল অধ্যায়</SelectItem>
                      {filteredUnits.map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterDifficulty || "all"} onValueChange={(v) => setFilterDifficulty(v === "all" ? "" : v)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="কঠিনতা" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সকল</SelectItem>
                      <SelectItem value="easy">সহজ</SelectItem>
                      <SelectItem value="medium">মাঝারি</SelectItem>
                      <SelectItem value="hard">কঠিন</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {hasActiveFilters && (
                  <div className="flex justify-end">
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="text-destructive">
                      <X className="w-4 h-4 mr-1" />
                      ফিল্টার মুছুন
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-muted-foreground">
            {hasActiveFilters 
              ? `${questions.length} / ${totalCount} টি প্রশ্ন` 
              : `মোট ${totalCount} টি প্রশ্ন`}
          </p>
          {bookmarkCount > 0 && (
            <Button
              variant={showBookmarkedOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setShowBookmarkedOnly(!showBookmarkedOnly)}
              className={cn(showBookmarkedOnly && "bg-primary")}
            >
              <Bookmark className={cn("w-4 h-4 mr-1", showBookmarkedOnly && "fill-current")} />
              বুকমার্ক ({bookmarkCount})
            </Button>
          )}
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : questions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                {hasActiveFilters ? "কোনো প্রশ্ন পাওয়া যায়নি" : "কোনো প্রশ্ন নেই"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {questions
              .filter(q => !showBookmarkedOnly || isBookmarked(q.id))
              .map((question, index) => {
              const normalizedOptions = normalizeQuestionOptions(question.options);
              const correctKey = normalizeOptionKey(question.correct_answer);
              const answerVisible = isAnswerVisible(question.id);

              return (
                <div key={question.id} className="bg-card rounded-xl border overflow-hidden">
                  <div className="p-4 md:p-5">
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center font-semibold text-sm">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            {question.difficulty && (
                              <Badge variant="default" className={cn("text-xs", getDifficultyColor(question.difficulty))}>
                                {getDifficultyLabel(question.difficulty)}
                              </Badge>
                            )}
                            {getSubjectName(question.subject_id) && (
                              <Badge variant="secondary" className="text-xs">
                                {getSubjectName(question.subject_id)}
                              </Badge>
                            )}
                            {question.is_latex && (
                              <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-500">
                                LaTeX
                              </Badge>
                            )}
                          </div>
                          <div className="font-medium leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                            <MathText text={question.question_text} />
                          </div>
                        </div>
                      </div>
                      <BookmarkButton
                        isBookmarked={isBookmarked(question.id)}
                        onToggle={() => toggleBookmark(question.id)}
                      />
                    </div>

                    {/* Question Image */}
                    {question.image_url && (
                      <div className="mb-4 ml-11">
                        <img 
                          src={question.image_url} 
                          alt="Question image" 
                          className="max-w-full h-auto rounded-lg border"
                          style={{ maxHeight: '300px' }}
                        />
                      </div>
                    )}

                    {/* Options Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-0 md:ml-11">
                      {normalizedOptions.map(({ key, value }) => {
                        const isCorrect = !!correctKey && key === correctKey;
                        return (
                          <div
                            key={key}
                            className={cn(
                              "flex items-start gap-3 p-3 rounded-lg border transition-all",
                              answerVisible && isCorrect
                                ? "bg-success/10 border-success/50"
                                : "bg-muted/30 border-border hover:bg-muted/50"
                            )}
                          >
                            <span
                              className={cn(
                                "w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-sm font-bold",
                                answerVisible && isCorrect
                                  ? "bg-success text-white"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {key.toUpperCase()}
                            </span>
                            <span className="flex-1 text-sm pt-0.5" style={{ overflowWrap: 'anywhere' }}>
                              <MathText text={value} />
                            </span>
                            {answerVisible && isCorrect && (
                              <CheckCircle className="w-5 h-5 text-success shrink-0 mt-0.5" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Toggle Answer Button */}
                    <div className="mt-4 ml-0 md:ml-11">
                      <EyeToggleButton
                        isOpen={answerVisible}
                        onToggle={() => toggleAnswerVisibility(question.id)}
                        size="default"
                      />
                    </div>

                    {/* Explanation */}
                    {answerVisible && question.explanation && (
                      <div className="mt-4 ml-0 md:ml-11 p-4 rounded-lg bg-primary/5 border border-primary/20">
                        <p className="text-sm font-semibold text-primary mb-2">ব্যাখ্যা:</p>
                        <div className="text-sm text-muted-foreground leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                          <MathText text={question.explanation} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Load More */}
            {hasMore && (
              <div className="flex flex-col items-center gap-2 pt-4">
                <p className="text-sm text-muted-foreground">
                  {questions.length} / {totalCount} প্রশ্ন দেখাচ্ছে
                </p>
                <Button
                  variant="outline"
                  onClick={() => fetchQuestions(false)}
                  disabled={loadingMore}
                  className="w-full md:w-auto"
                >
                  {loadingMore ? (
                    <LoadingSpinner size="sm" className="mr-2" />
                  ) : (
                    <ChevronDown className="w-4 h-4 mr-2" />
                  )}
                  আরো লোড করুন
                </Button>
              </div>
            )}

            {!hasMore && questions.length > 0 && (
              <p className="text-center text-sm text-muted-foreground py-4">
                সকল প্রশ্ন দেখানো হয়েছে ({totalCount} টি)
              </p>
            )}
          </div>
        )}

        {/* Fixed Bottom Show All Answers Button - Above mobile bottom nav */}
        {questions.length > 0 && (
          <div className="fixed bottom-20 md:bottom-6 right-4 z-40">
            <button
              onClick={toggleAllAnswers}
              className={cn(
                "w-14 h-14 rounded-full shadow-lg transition-all duration-300 flex items-center justify-center",
                "border-2 hover:scale-110 active:scale-95",
                showAllAnswers 
                  ? "bg-primary border-primary text-primary-foreground" 
                  : "bg-card border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
              )}
              title={showAllAnswers ? "সব উত্তর লুকান" : "সব উত্তর দেখুন"}
            >
              {showAllAnswers ? (
                <EyeOff className="w-6 h-6" />
              ) : (
                <Eye className="w-6 h-6" />
              )}
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default QuestionBank;
