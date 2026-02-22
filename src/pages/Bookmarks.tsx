import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBookmarks } from "@/hooks/useBookmarks";
import Layout from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import MathText from "@/components/MathText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { EyeToggleButton } from "@/components/EyeToggleButton";
import { Bookmark, FileText, Eye, EyeOff, CheckCircle, Lock, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeOptionKey, normalizeQuestionOptions } from "@/lib/questionOptions";
import { useNavigate, Link } from "react-router-dom";

interface QuestionOptions {
  a: string;
  b: string;
  c: string;
  d: string;
}

interface BookmarkedQuestion {
  id: string;
  question_text: string;
  options: QuestionOptions | string[];
  correct_answer: string;
  explanation: string | null;
  is_latex: boolean;
  difficulty: string;
  image_url: string | null;
  subject?: { name: string } | null;
}

const Bookmarks = () => {
  const { user, loading: authLoading } = useAuth();
  const { bookmarkedIds, isBookmarked, toggleBookmark, loading: bookmarksLoading } = useBookmarks();
  const navigate = useNavigate();
  
  const [questions, setQuestions] = useState<BookmarkedQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [visibleAnswers, setVisibleAnswers] = useState<Record<string, boolean>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  // Fetch bookmarked questions - load ALL bookmarks without pagination
  useEffect(() => {
    const fetchBookmarkedQuestions = async () => {
      if (!user) {
        setQuestions([]);
        setLoading(false);
        return;
      }

      // Wait for bookmarks to load
      if (bookmarksLoading) {
        return;
      }

      // If no bookmarks, set empty
      if (bookmarkedIds.size === 0) {
        setQuestions([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const bookmarkIdArray = Array.from(bookmarkedIds);
        
        // Supabase has a limit of 1000 rows by default, fetch all without limit
        const { data, error } = await supabase
          .from("questions")
          .select(`
            id,
            question_text,
            options,
            correct_answer,
            explanation,
            is_latex,
            difficulty,
            image_url,
            subject:subjects(name)
          `)
          .in("id", bookmarkIdArray)
          .order("created_at", { ascending: false })
          .limit(bookmarkIdArray.length); // Ensure we get all bookmarks

        if (error) throw error;

        setQuestions(
          (data || []).map((q) => ({
            ...q,
            options: q.options as QuestionOptions | string[],
            subject: q.subject as { name: string } | null,
          }))
        );
      } catch (error) {
        console.error("Error fetching bookmarked questions:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookmarkedQuestions();
  }, [user, bookmarkedIds, bookmarksLoading]);

  const toggleAnswerVisibility = (questionId: string) => {
    setVisibleAnswers((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const isAnswerVisible = (questionId: string) => {
    return showAllAnswers || visibleAnswers[questionId];
  };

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

  if (authLoading || bookmarksLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">লগইন প্রয়োজন</h2>
              <p className="text-muted-foreground mb-6">
                বুকমার্ক দেখতে লগইন করুন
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

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 pb-40 md:pb-24">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-primary/10">
              <Bookmark className="w-6 h-6 text-primary fill-primary" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold gradient-text">বুকমার্ক করা প্রশ্ন</h1>
          </div>
          <p className="text-muted-foreground">
            আপনার সংরক্ষিত সকল প্রশ্ন এখানে দেখুন
          </p>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-muted-foreground">
            মোট {questions.length} টি বুকমার্ক করা প্রশ্ন
          </p>
        </div>

        {/* Questions List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : questions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Bookmark className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">কোনো বুকমার্ক নেই</h3>
              <p className="text-muted-foreground mb-6">
                প্রশ্ন ব্যাংক থেকে প্রশ্ন বুকমার্ক করুন
              </p>
              <Link to="/question-bank">
                <Button className="bg-gradient-primary">
                  প্রশ্ন ব্যাংক দেখুন
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {questions.map((question, index) => {
              const normalizedOptions = normalizeQuestionOptions(question.options);
              const correctKey = normalizeOptionKey(question.correct_answer);
              const answerVisible = isAnswerVisible(question.id);

              return (
                <Card key={question.id} className="overflow-hidden">
                  <CardContent className="p-4">
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          #{index + 1}
                        </Badge>
                        {question.difficulty && (
                          <Badge variant="outline" className={cn("text-xs", getDifficultyColor(question.difficulty))}>
                            {getDifficultyLabel(question.difficulty)}
                          </Badge>
                        )}
                        {question.subject?.name && (
                          <Badge variant="secondary" className="text-xs">
                            {question.subject.name}
                          </Badge>
                        )}
                        {question.is_latex && (
                          <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-500">
                            LaTeX
                          </Badge>
                        )}
                      </div>
                      <BookmarkButton
                        isBookmarked={isBookmarked(question.id)}
                        onToggle={() => toggleBookmark(question.id)}
                      />
                    </div>

                    {/* Question Text */}
                    <div className="font-medium text-base mb-4 leading-relaxed">
                      <MathText text={question.question_text} />
                    </div>

                    {/* Question Image */}
                    {question.image_url && (
                      <div className="mb-4">
                        <img 
                          src={question.image_url} 
                          alt="Question image" 
                          className="max-w-full h-auto rounded-lg border"
                          style={{ maxHeight: '300px' }}
                        />
                      </div>
                    )}

                    {/* Options */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                      {normalizedOptions.map(({ key, value }) => {
                        const isCorrect = !!correctKey && key === correctKey;
                        return (
                          <div
                            key={key}
                            className={cn(
                              "flex items-start gap-3 p-3 rounded-lg border transition-colors",
                              answerVisible && isCorrect
                                ? "bg-green-500/10 border-green-500/50"
                                : "bg-muted/30 border-border"
                            )}
                          >
                            <span
                              className={cn(
                                "w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-medium",
                                answerVisible && isCorrect
                                  ? "bg-green-500 text-white"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {getOptionLabel(key)}
                            </span>
                            <span className="flex-1 text-sm pt-0.5">
                              <MathText text={value} />
                            </span>
                            {answerVisible && isCorrect && (
                              <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Toggle Answer Button */}
                    <EyeToggleButton
                      isOpen={answerVisible}
                      onToggle={() => toggleAnswerVisibility(question.id)}
                      size="default"
                    />

                    {/* Explanation */}
                    {answerVisible && question.explanation && (
                      <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
                        <p className="text-xs font-medium text-primary mb-1">ব্যাখ্যা:</p>
                        <div className="text-sm text-muted-foreground">
                          <MathText text={question.explanation} />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Fixed Bottom Show All Answers Button */}
        {questions.length > 0 && (
          <div className="fixed bottom-20 md:bottom-6 right-4 z-40">
            <button
              onClick={() => setShowAllAnswers(!showAllAnswers)}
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

export default Bookmarks;
