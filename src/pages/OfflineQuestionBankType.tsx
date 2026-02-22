import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import MathText from "@/components/MathText";
import { EyeToggleButton } from "@/components/EyeToggleButton";
import { qbIndexedDB, CachedQuestion, CachedPaper, CachedSubject, CachedUnit } from "@/lib/qbIndexedDB";
import { BookOpen, ChevronLeft, Database, WifiOff, X, Eye, EyeOff, CheckCircle } from "lucide-react";
import { normalizeQuestionOptions, normalizeOptionKey } from "@/lib/questionOptions";

const QUESTIONS_PER_PAGE = 20;

const OfflineQuestionBankType = () => {
  const { typeSlug } = useParams<{ typeSlug: string }>();
  const [searchParams] = useSearchParams();
  const isOfflineView = searchParams.get("status") === "offline";

  const [loading, setLoading] = useState(true);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [typeName, setTypeName] = useState<string>("অফলাইন প্রশ্ন ব্যাংক");

  const [subjects, setSubjects] = useState<CachedSubject[]>([]);
  const [papers, setPapers] = useState<CachedPaper[]>([]);
  const [units, setUnits] = useState<CachedUnit[]>([]);
  const [allQuestions, setAllQuestions] = useState<CachedQuestion[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterPaper, setFilterPaper] = useState("");
  const [filterUnit, setFilterUnit] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("");

  const [visibleAnswers, setVisibleAnswers] = useState<Record<string, boolean>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  const [page, setPage] = useState(1);

  const filteredPapers = useMemo(() => {
    if (!filterSubject) return papers;
    return papers.filter((p) => p.subject_id === filterSubject);
  }, [papers, filterSubject]);

  const filteredUnits = useMemo(() => {
    if (!filterPaper) return units;
    return units.filter((u) => u.paper_id === filterPaper);
  }, [units, filterPaper]);

  // Resolve slug -> typeId/typeName using localStorage cache written during downloads.
  useEffect(() => {
    const resolveType = () => {
      if (!typeSlug) return;
      try {
        const raw = localStorage.getItem("cached_qb_slugs");
        const parsed = raw ? JSON.parse(raw) : [];
        const hit = parsed.find((x: any) => x.slug === typeSlug);
        if (hit?.typeId) {
          setTypeId(hit.typeId);
          setTypeName(hit.name || "অফলাইন প্রশ্ন ব্যাংক");
          return;
        }
      } catch {
        // ignore
      }
      // Fallback: if they used typeId as slug
      setTypeId(typeSlug);
    };

    resolveType();
  }, [typeSlug]);

  // Load cached hierarchy + questions.
  useEffect(() => {
    const load = async () => {
      if (!typeId) return;
      setLoading(true);
      try {
        const [qs, ss, ps, us] = await Promise.all([
          qbIndexedDB.getQuestionsByType(typeId),
          qbIndexedDB.getSubjectsByType(typeId),
          qbIndexedDB.getPapersByType(typeId),
          qbIndexedDB.getUnitsByType(typeId),
        ]);
        setAllQuestions(qs);
        setSubjects(ss);
        setPapers(ps);
        setUnits(us);
      } catch (e) {
        console.error("Error loading offline QB type:", e);
        setAllQuestions([]);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [typeId]);

  // Reset pagination when filters/search change.
  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterSubject, filterPaper, filterUnit, filterDifficulty]);

  // Reset dependent filters
  useEffect(() => {
    // subject -> paper/unit
    setFilterPaper("");
    setFilterUnit("");
  }, [filterSubject]);
  useEffect(() => {
    // paper -> unit
    setFilterUnit("");
  }, [filterPaper]);

  const filteredAll = useMemo(() => {
    let out = allQuestions;
    if (filterSubject) out = out.filter((q) => q.subject_id === filterSubject);
    if (filterPaper) out = out.filter((q) => q.paper_id === filterPaper);
    if (filterUnit) out = out.filter((q) => q.unit_id === filterUnit);
    if (filterDifficulty) out = out.filter((q) => q.difficulty === filterDifficulty);
    if (searchQuery.trim()) {
      const s = searchQuery.trim().toLowerCase();
      out = out.filter((q) => (q.question_text || "").toLowerCase().includes(s));
    }
    return out;
  }, [allQuestions, filterSubject, filterPaper, filterUnit, filterDifficulty, searchQuery]);

  const visibleCount = page * QUESTIONS_PER_PAGE;
  const pageQuestions = useMemo(() => filteredAll.slice(0, visibleCount), [filteredAll, visibleCount]);
  const hasMore = pageQuestions.length < filteredAll.length;

  const clearSearch = () => setSearchQuery("");

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" className="-ml-3">
                <Link to="/questionbank?status=offline">
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              </Button>
              <h1 className="text-xl md:text-2xl font-bold gradient-text truncate">{typeName}</h1>
            </div>
            <p className="text-sm text-muted-foreground mt-1">শুধু ডাউনলোড করা (cached) প্রশ্ন দেখাবে</p>
          </div>
          <Badge variant="secondary" className="shrink-0">
            <span className="inline-flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5" /> অফলাইন
            </span>
          </Badge>
        </div>

        {isOfflineView && (
          <div className="mb-4">
            <Badge className="bg-primary/10 text-primary border-primary/20" variant="outline">
              Offline mode view
            </Badge>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center min-h-[45vh]">
            <LoadingSpinner size="lg" />
          </div>
        ) : allQuestions.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <Database className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
              <p className="font-semibold">এই প্রশ্ন ব্যাংকটি ডাউনলোড করা নেই</p>
              <p className="text-sm text-muted-foreground mt-1">অনলাইনে গিয়ে ডাউনলোড করে আবার চেষ্টা করুন</p>
              <div className="mt-4">
                <Button asChild className="bg-gradient-primary">
                  <Link to={`/question-bank/${typeSlug}`}>অনলাইন প্রশ্ন ব্যাংকে যান</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-primary" /> প্রশ্ন
                  </span>
                  <Badge variant="secondary">{filteredAll.length} টি</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="relative">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="প্রশ্ন খুঁজুন..."
                    className="pr-10"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-muted"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Select
                    value={filterSubject || "all"}
                    onValueChange={(v) => setFilterSubject(v === "all" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="বিষয়" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব বিষয়</SelectItem>
                      {subjects.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={filterPaper || "all"}
                    onValueChange={(v) => setFilterPaper(v === "all" ? "" : v)}
                    disabled={!filterSubject}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="পত্র" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব পত্র</SelectItem>
                      {filteredPapers.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={filterUnit || "all"}
                    onValueChange={(v) => setFilterUnit(v === "all" ? "" : v)}
                    disabled={!filterPaper}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="অধ্যায়" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব অধ্যায়</SelectItem>
                      {filteredUnits.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={filterDifficulty || "all"}
                    onValueChange={(v) => setFilterDifficulty(v === "all" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="ডিফিকাল্টি" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব</SelectItem>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4 pb-20">
              {pageQuestions.map((q, idx) => {
                const showAnswer = showAllAnswers || !!visibleAnswers[q.id];
                const normalizedOptions = q.options ? normalizeQuestionOptions(q.options) : [];
                const correctKey = normalizeOptionKey(q.correct_answer);
                
                return (
                  <div key={q.id} className="bg-card rounded-xl border overflow-hidden">
                    <div className="p-4 md:p-5">
                      {/* Question Header */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center font-semibold text-sm">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                              <MathText text={q.question_text} />
                            </div>
                          </div>
                        </div>
                        <EyeToggleButton
                          isOpen={showAnswer}
                          onToggle={() => setVisibleAnswers((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                        />
                      </div>

                      {/* Question Image */}
                      {q.image_url && (
                        <div className="mb-4 ml-11">
                          <img 
                            src={q.image_url} 
                            alt="Question image" 
                            className="max-w-full h-auto rounded-lg border"
                            style={{ maxHeight: '250px' }}
                          />
                        </div>
                      )}

                      {/* Options Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-0 md:ml-11">
                        {normalizedOptions.map(({ key, value }) => {
                          const isCorrect = showAnswer && !!correctKey && key === correctKey;
                          return (
                            <div
                              key={key}
                              className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                                isCorrect
                                  ? "bg-success/10 border-success/50"
                                  : "bg-muted/30 border-border hover:bg-muted/50"
                              }`}
                            >
                              <span
                                className={`w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-sm font-bold ${
                                  isCorrect
                                    ? "bg-success text-white"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {key.toUpperCase()}
                              </span>
                              <span className="flex-1 text-sm pt-0.5" style={{ overflowWrap: 'anywhere' }}>
                                <MathText text={value} />
                              </span>
                              {isCorrect && (
                                <CheckCircle className="w-5 h-5 text-success shrink-0 mt-0.5" />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Explanation */}
                      {showAnswer && q.explanation && (
                        <div className="mt-4 ml-0 md:ml-11 p-4 rounded-lg bg-primary/5 border border-primary/20">
                          <p className="text-sm font-semibold text-primary mb-2">ব্যাখ্যা:</p>
                          <div className="text-sm text-muted-foreground leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                            <MathText text={q.explanation} />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center">
                <Button onClick={() => setPage((p) => p + 1)} variant="outline">
                  আরও দেখুন
                </Button>
              </div>
            )}

            {/* Floating Action Button for toggling all answers */}
            {pageQuestions.length > 0 && (
              <div className="fixed bottom-20 right-4 md:bottom-6 z-40">
                <Button
                  onClick={() => setShowAllAnswers(!showAllAnswers)}
                  size="lg"
                  className={`rounded-full shadow-lg h-14 w-14 p-0 ${
                    showAllAnswers
                      ? "bg-primary hover:bg-primary/90"
                      : "bg-muted hover:bg-muted/80 text-muted-foreground"
                  }`}
                  title={showAllAnswers ? "সব উত্তর লুকান" : "সব উত্তর দেখুন"}
                >
                  {showAllAnswers ? (
                    <EyeOff className="w-6 h-6" />
                  ) : (
                    <Eye className="w-6 h-6" />
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default OfflineQuestionBankType;
