import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllQuestionIdsByType } from "@/lib/supabaseHelpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Search, Shuffle, X, CheckCircle, AlertCircle, ChevronDown, CheckSquare } from "lucide-react";
import MathText from "@/components/MathText";

interface Question {
  id: string;
  question_text: string;
  paper_id: string | null;
  unit_id: string | null;
  difficulty: string | null;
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

interface QuestionBankType {
  id: string;
  name: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: string;
  subjectId: string;
  subjectName: string;
  requiredCount: number;
  marksPerQuestion: number;
  onSave: () => void;
}

const BATCH_SIZE = 1000;

const TestExamQuestionSelector = ({
  open,
  onOpenChange,
  examId,
  subjectId,
  subjectName,
  requiredCount,
  marksPerQuestion,
  onSave,
}: Props) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [qbTypes, setQbTypes] = useState<QuestionBankType[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Pagination state
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPaperId, setFilterPaperId] = useState("");
  const [filterUnitId, setFilterUnitId] = useState("");
  const [filterQBTypeId, setFilterQBTypeId] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("");

  // Matching subject IDs (for cross-QB-type)
  const [matchingSubjectIds, setMatchingSubjectIds] = useState<string[]>([]);

  // QB type question IDs for filtering
  const [qbTypeQuestionIds, setQbTypeQuestionIds] = useState<string[] | null>(null);

  useEffect(() => {
    if (open) {
      // Reset state when opening
      setQuestions([]);
      setSearchQuery("");
      setFilterPaperId("");
      setFilterUnitId("");
      setFilterQBTypeId("");
      setFilterDifficulty("");
      fetchData();
    }
  }, [open, subjectId]);

  const fetchData = async () => {
    setLoading(true);

    // First get the subject name to find questions across all QB types with same subject name
    const { data: subjectData } = await supabase
      .from("subjects")
      .select("name, question_bank_type_id")
      .eq("id", subjectId)
      .maybeSingle();

    if (!subjectData) {
      setLoading(false);
      return;
    }

    // Find all subjects with the same name (for cross-QB-type compatibility)
    const { data: allMatchingSubjects } = await supabase
      .from("subjects")
      .select("id")
      .eq("name", subjectData.name);

    const subjectIds = allMatchingSubjects?.map(s => s.id) || [subjectId];
    setMatchingSubjectIds(subjectIds);

    // Fetch total count first
    const { count: total } = await supabase
      .from("questions")
      .select("*", { count: "exact", head: true })
      .in("subject_id", subjectIds);

    setTotalCount(total || 0);

    // Fetch ALL questions in batches to bypass 1000 row limit
    const allQuestions: Question[] = [];
    let from = 0;
    let hasMoreToFetch = true;

    while (hasMoreToFetch) {
      const { data: questionsData } = await supabase
        .from("questions")
        .select("id, question_text, paper_id, unit_id, difficulty")
        .in("subject_id", subjectIds)
        .order("created_at", { ascending: false })
        .range(from, from + BATCH_SIZE - 1);

      if (questionsData && questionsData.length > 0) {
        allQuestions.push(...questionsData);
        from += BATCH_SIZE;
        hasMoreToFetch = questionsData.length === BATCH_SIZE;
      } else {
        hasMoreToFetch = false;
      }
    }

    // Fetch papers for all matching subjects
    const { data: papersData } = await supabase
      .from("papers")
      .select("id, name, subject_id")
      .in("subject_id", subjectIds)
      .order("name");

    // Fetch units
    const { data: unitsData } = await supabase.from("units").select("id, name, paper_id").order("name");

    // Fetch QB types
    const { data: qbTypesData } = await supabase
      .from("question_bank_types")
      .select("id, name")
      .eq("is_active", true)
      .order("display_order");

    // Fetch already selected questions for this exam/subject
    const { data: existingData } = await supabase
      .from("test_exam_subject_questions")
      .select("question_id")
      .eq("exam_id", examId)
      .eq("subject_id", subjectId);

    setQuestions(allQuestions);
    setHasMore(false); // All questions loaded at once
    setPapers(papersData || []);
    setUnits(unitsData || []);
    setQbTypes(qbTypesData || []);
    setSelectedIds(existingData?.map((e) => e.question_id) || []);
    setLoading(false);
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    const startIndex = questions.length;

    const { data: moreQuestions } = await supabase
      .from("questions")
      .select("id, question_text, paper_id, unit_id, difficulty")
      .in("subject_id", matchingSubjectIds)
      .order("created_at", { ascending: false })
      .range(startIndex, startIndex + BATCH_SIZE - 1);

    if (moreQuestions && moreQuestions.length > 0) {
      const newQuestions = [...questions, ...moreQuestions];
      setQuestions(newQuestions);
      setHasMore(moreQuestions.length >= BATCH_SIZE && newQuestions.length < totalCount);
    } else {
      setHasMore(false);
    }

    setLoadingMore(false);
  };

  // Fetch QB type question IDs - uses helper to bypass 1000 row limit
  useEffect(() => {
    const fetchQBTypeQuestions = async () => {
      if (!filterQBTypeId) {
        setQbTypeQuestionIds(null);
        return;
      }

      // Use helper function to fetch ALL question IDs (bypasses 1000 limit)
      const allIds = await fetchAllQuestionIdsByType(filterQBTypeId);
      setQbTypeQuestionIds(allIds);
    };

    fetchQBTypeQuestions();
  }, [filterQBTypeId]);

  // Client-side filtered questions
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      // QB Type filter
      if (qbTypeQuestionIds !== null && !qbTypeQuestionIds.includes(q.id)) return false;
      // Paper filter
      if (filterPaperId && q.paper_id !== filterPaperId) return false;
      // Unit filter
      if (filterUnitId && q.unit_id !== filterUnitId) return false;
      // Difficulty filter
      if (filterDifficulty && q.difficulty !== filterDifficulty) return false;
      // Search filter
      if (searchQuery && !q.question_text.toLowerCase().includes(searchQuery.toLowerCase()))
        return false;
      return true;
    });
  }, [questions, qbTypeQuestionIds, filterPaperId, filterUnitId, filterDifficulty, searchQuery]);

  const toggleQuestion = (questionId: string) => {
    setSelectedIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  };

  const autoSelectRandom = () => {
    // Get random questions from filtered list
    const availableQuestions = filteredQuestions.filter((q) => !selectedIds.includes(q.id));
    const needed = requiredCount - selectedIds.length;

    if (needed <= 0) {
      toast.info("প্রয়োজনীয় সংখ্যক প্রশ্ন ইতিমধ্যে নির্বাচিত");
      return;
    }

    if (availableQuestions.length < needed) {
      toast.warning(`শুধু ${availableQuestions.length} টি প্রশ্ন পাওয়া গেছে`);
    }

    // Shuffle and pick
    const shuffled = [...availableQuestions].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, Math.min(needed, shuffled.length));
    setSelectedIds([...selectedIds, ...picked.map((q) => q.id)]);
    toast.success(`${picked.length} টি প্রশ্ন র‍্যান্ডমলি যোগ হয়েছে`);
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  // Select all filtered questions
  const selectAllFiltered = () => {
    const filteredIds = filteredQuestions.map((q) => q.id);
    const newIds = filteredIds.filter((id) => !selectedIds.includes(id));
    setSelectedIds([...selectedIds, ...newIds]);
    toast.success(`${newIds.length} টি প্রশ্ন সিলেক্ট হয়েছে`);
  };

  // Check if all filtered are selected
  const allFilteredSelected = filteredQuestions.length > 0 && 
    filteredQuestions.every((q) => selectedIds.includes(q.id));

  const clearFilters = () => {
    setSearchQuery("");
    setFilterPaperId("");
    setFilterUnitId("");
    setFilterQBTypeId("");
    setFilterDifficulty("");
  };

  const handleSave = async () => {
    if (selectedIds.length !== requiredCount) {
      toast.error(`ঠিক ${requiredCount} টি প্রশ্ন নির্বাচন করুন (বর্তমানে ${selectedIds.length} টি)`);
      return;
    }

    setSaving(true);

    try {
      // Delete existing questions for this exam/subject
      await supabase
        .from("test_exam_subject_questions")
        .delete()
        .eq("exam_id", examId)
        .eq("subject_id", subjectId);

      // Insert new questions
      const insertData = selectedIds.map((qId, index) => ({
        exam_id: examId,
        subject_id: subjectId,
        question_id: qId,
        marks: marksPerQuestion,
        question_order: index,
      }));

      const { error } = await supabase.from("test_exam_subject_questions").insert(insertData);

      if (error) throw error;

      toast.success(`${selectedIds.length} টি প্রশ্ন সংরক্ষিত হয়েছে`);
      onSave();
    } catch (error) {
      toast.error("সংরক্ষণে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const getPaperName = (paperId: string | null) => {
    return papers.find((p) => p.id === paperId)?.name || "";
  };

  const getUnitName = (unitId: string | null) => {
    return units.find((u) => u.id === unitId)?.name || "";
  };

  const getDifficultyBadge = (difficulty: string | null) => {
    switch (difficulty) {
      case "easy":
        return <Badge variant="secondary" className="text-xs">সহজ</Badge>;
      case "medium":
        return <Badge variant="outline" className="text-xs">মাঝারি</Badge>;
      case "hard":
        return <Badge variant="destructive" className="text-xs">কঠিন</Badge>;
      default:
        return null;
    }
  };

  // All papers from matching subjects
  const allPapers = papers;
  // Filter units based on selected paper
  const paperUnits = filterPaperId ? units.filter((u) => u.paper_id === filterPaperId) : [];

  const isComplete = selectedIds.length === requiredCount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>
              {subjectName} এর জন্য প্রশ্ন নির্বাচন
            </span>
            <Badge
              variant={isComplete ? "default" : "destructive"}
              className={isComplete ? "bg-green-600" : ""}
            >
              {selectedIds.length}/{requiredCount} টি নির্বাচিত
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="space-y-3 pb-3 border-b">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="প্রশ্ন অনুসন্ধান করুন..."
                    className="pl-10"
                  />
                </div>
                <Badge variant="outline" className="whitespace-nowrap">
                  মোট: {totalCount} টি
                </Badge>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {/* QB Type */}
                <Select
                  value={filterQBTypeId || "all"}
                  onValueChange={(val) => setFilterQBTypeId(val === "all" ? "" : val)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="QB Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">সব টাইপ</SelectItem>
                    {qbTypes.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Paper */}
                <Select
                  value={filterPaperId || "all"}
                  onValueChange={(val) => {
                    setFilterPaperId(val === "all" ? "" : val);
                    setFilterUnitId("");
                  }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="পেপার" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">সব পেপার</SelectItem>
                    {allPapers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Unit */}
                <Select
                  value={filterUnitId || "all"}
                  onValueChange={(val) => setFilterUnitId(val === "all" ? "" : val)}
                  disabled={!filterPaperId}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="ইউনিট" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">সব ইউনিট</SelectItem>
                    {paperUnits.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Difficulty */}
                <Select
                  value={filterDifficulty || "all"}
                  onValueChange={(val) => setFilterDifficulty(val === "all" ? "" : val)}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="কঠিনতা" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">সব</SelectItem>
                    <SelectItem value="easy">সহজ</SelectItem>
                    <SelectItem value="medium">মাঝারি</SelectItem>
                    <SelectItem value="hard">কঠিন</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2 flex-wrap">
                <Button 
                  size="sm" 
                  variant={allFilteredSelected ? "secondary" : "default"}
                  onClick={selectAllFiltered}
                  disabled={filteredQuestions.length === 0 || allFilteredSelected}
                  className={!allFilteredSelected ? "bg-green-600 hover:bg-green-700" : ""}
                >
                  <CheckSquare className="w-4 h-4 mr-1" />
                  সব সিলেক্ট ({filteredQuestions.length})
                </Button>
                <Button size="sm" variant="outline" onClick={autoSelectRandom}>
                  <Shuffle className="w-4 h-4 mr-1" />
                  র‍্যান্ডম {requiredCount - selectedIds.length} টি
                </Button>
                <Button size="sm" variant="outline" onClick={clearSelection}>
                  <X className="w-4 h-4 mr-1" />
                  সব বাদ
                </Button>
                {(searchQuery || filterPaperId || filterUnitId || filterQBTypeId || filterDifficulty) && (
                  <Button size="sm" variant="ghost" onClick={clearFilters}>
                    ফিল্টার ক্লিয়ার
                  </Button>
                )}
                <span className="text-sm text-muted-foreground ml-auto">
                  {filteredQuestions.length} টি দেখাচ্ছে (লোড: {questions.length}/{totalCount})
                </span>
              </div>
            </div>

            {/* Questions List */}
            <ScrollArea className="flex-1 min-h-0 pr-4 w-full">
              <div className="space-y-2 py-2">
                {filteredQuestions.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    কোনো প্রশ্ন পাওয়া যায়নি
                  </p>
                ) : (
                  <>
                    {filteredQuestions.map((q) => {
                      const isSelected = selectedIds.includes(q.id);
                      return (
                        <div
                          key={q.id}
                          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-primary/10 border-primary"
                              : "hover:bg-muted/50"
                          }`}
                          onClick={() => toggleQuestion(q.id)}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleQuestion(q.id)}
                            className="mt-1"
                          />
                          <div className="flex-1 min-w-0">
                            <MathText
                              text={q.question_text.substring(0, 200) + (q.question_text.length > 200 ? "..." : "")}
                              className="text-sm"
                            />
                            <div className="flex gap-2 mt-1 flex-wrap">
                              {getPaperName(q.paper_id) && (
                                <Badge variant="outline" className="text-xs">
                                  {getPaperName(q.paper_id)}
                                </Badge>
                              )}
                              {getUnitName(q.unit_id) && (
                                <Badge variant="outline" className="text-xs">
                                  {getUnitName(q.unit_id)}
                                </Badge>
                              )}
                              {getDifficultyBadge(q.difficulty)}
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle className="w-5 h-5 text-primary shrink-0" />
                          )}
                        </div>
                      );
                    })}

                    {/* Load More Button */}
                    {hasMore && (
                      <div className="flex justify-center pt-4 pb-2">
                        <Button
                          variant="outline"
                          onClick={loadMore}
                          disabled={loadingMore}
                          className="w-full max-w-xs"
                        >
                          {loadingMore ? (
                            <LoadingSpinner size="sm" />
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4 mr-2" />
                              আরো {Math.min(BATCH_SIZE, totalCount - questions.length)} টি লোড করুন
                            </>
                          )}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </ScrollArea>

            <DialogFooter className="border-t pt-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                বাতিল
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving || !isComplete}
                className="bg-gradient-primary"
              >
                {saving ? (
                  <LoadingSpinner size="sm" />
                ) : isComplete ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-1" />
                    সংরক্ষণ
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 mr-1" />
                    {requiredCount - selectedIds.length} টি বাকি
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TestExamQuestionSelector;
