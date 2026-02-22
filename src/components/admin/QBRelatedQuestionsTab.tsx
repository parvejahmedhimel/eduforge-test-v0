import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import LoadingSpinner from "@/components/ui/loading-spinner";
import MathText from "@/components/MathText";
import { normalizeQuestionOptions } from "@/lib/questionOptions";
import { Link2, Plus, Trash2, CheckCircle, Copy } from "lucide-react";

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

interface QBRelation {
  id: string;
  source_type_id: string;
  related_type_id: string;
}

interface Subject {
  id: string;
  name: string;
  question_bank_type_id: string | null;
}

interface Paper {
  id: string;
  name: string;
  subject_id: string;
  question_bank_type_id: string | null;
}

interface Unit {
  id: string;
  name: string;
  paper_id: string;
  question_bank_type_id: string | null;
}

interface Question {
  id: string;
  question_text: string;
  options: any;
  correct_answer: string;
  subject_id: string | null;
  paper_id: string | null;
  unit_id: string | null;
  is_latex: boolean | null;
}

interface Props {
  currentTypeId: string;
  currentTypeName: string;
  subjects: Subject[];
  papers: Paper[];
  units: Unit[];
  onQuestionsCopied: () => void;
}

const QBRelatedQuestionsTab = ({
  currentTypeId,
  currentTypeName,
  subjects,
  papers,
  units,
  onQuestionsCopied,
}: Props) => {
  const [allQBTypes, setAllQBTypes] = useState<QuestionBankType[]>([]);
  const [relations, setRelations] = useState<QBRelation[]>([]);
  const [selectedRelatedType, setSelectedRelatedType] = useState<string>("");
  const [relatedQuestions, setRelatedQuestions] = useState<Question[]>([]);
  const [relatedSubjects, setRelatedSubjects] = useState<Subject[]>([]);
  const [relatedPapers, setRelatedPapers] = useState<Paper[]>([]);
  const [relatedUnits, setRelatedUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(false);
  const [copying, setCopying] = useState(false);
  const [newRelatedTypeId, setNewRelatedTypeId] = useState("");

  useEffect(() => {
    fetchQBTypes();
    fetchRelations();
  }, [currentTypeId]);

  const fetchQBTypes = async () => {
    const { data } = await supabase
      .from("question_bank_types")
      .select("id, name, slug")
      .eq("is_active", true)
      .neq("id", currentTypeId)
      .order("display_order");
    if (data) setAllQBTypes(data);
  };

  const fetchRelations = async () => {
    const { data } = await supabase
      .from("question_bank_relations")
      .select("*")
      .eq("source_type_id", currentTypeId);
    if (data) setRelations(data);
  };

  const handleAddRelation = async () => {
    if (!newRelatedTypeId) {
      toast.error("সম্পর্কিত QB টাইপ নির্বাচন করুন");
      return;
    }

    const { error } = await supabase.from("question_bank_relations").insert({
      source_type_id: currentTypeId,
      related_type_id: newRelatedTypeId,
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("এই সম্পর্ক আগে থেকেই আছে");
      } else {
        toast.error("সম্পর্ক যোগ করতে সমস্যা হয়েছে");
      }
    } else {
      toast.success("সম্পর্ক যোগ হয়েছে");
      setNewRelatedTypeId("");
      fetchRelations();
    }
  };

  const handleRemoveRelation = async (relationId: string) => {
    const { error } = await supabase
      .from("question_bank_relations")
      .delete()
      .eq("id", relationId);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("সম্পর্ক মুছে ফেলা হয়েছে");
      setSelectedRelatedType("");
      setRelatedQuestions([]);
      fetchRelations();
    }
  };

  const loadRelatedQuestions = async (relatedTypeId: string) => {
    setSelectedRelatedType(relatedTypeId);
    setLoading(true);

    // Fetch related type's data
    const [questionsRes, subjectsRes, papersRes, unitsRes] = await Promise.all([
      supabase
        .from("questions")
        .select("id, question_text, options, correct_answer, subject_id, paper_id, unit_id, is_latex")
        .eq("question_bank_type_id", relatedTypeId)
        .order("created_at", { ascending: false }),
      supabase
        .from("subjects")
        .select("*")
        .eq("question_bank_type_id", relatedTypeId),
      supabase
        .from("papers")
        .select("*")
        .eq("question_bank_type_id", relatedTypeId),
      supabase
        .from("units")
        .select("*")
        .eq("question_bank_type_id", relatedTypeId),
    ]);

    if (questionsRes.data) setRelatedQuestions(questionsRes.data);
    if (subjectsRes.data) setRelatedSubjects(subjectsRes.data);
    if (papersRes.data) setRelatedPapers(papersRes.data);
    if (unitsRes.data) setRelatedUnits(unitsRes.data);

    setLoading(false);
  };

  // Find matching structure between related and current QB
  const findMatchingSubject = (relatedSubjectId: string | null) => {
    if (!relatedSubjectId) return null;
    const relatedSubject = relatedSubjects.find((s) => s.id === relatedSubjectId);
    if (!relatedSubject) return null;
    return subjects.find((s) => s.name.trim().toLowerCase() === relatedSubject.name.trim().toLowerCase());
  };

  const findMatchingPaper = (relatedPaperId: string | null) => {
    if (!relatedPaperId) return null;
    const relatedPaper = relatedPapers.find((p) => p.id === relatedPaperId);
    if (!relatedPaper) return null;
    
    // Get related paper's subject name
    const relatedSubject = relatedSubjects.find((s) => s.id === relatedPaper.subject_id);
    if (!relatedSubject) return null;
    
    // Find matching subject in current QB
    const matchingSubject = subjects.find((s) => s.name.trim().toLowerCase() === relatedSubject.name.trim().toLowerCase());
    if (!matchingSubject) return null;
    
    // Find paper with same name under matching subject
    return papers.find(
      (p) => p.subject_id === matchingSubject.id && p.name.trim().toLowerCase() === relatedPaper.name.trim().toLowerCase()
    );
  };

  const findMatchingUnit = (relatedUnitId: string | null) => {
    if (!relatedUnitId) return null;
    const relatedUnit = relatedUnits.find((u) => u.id === relatedUnitId);
    if (!relatedUnit) return null;
    
    // Get related unit's paper
    const relatedPaper = relatedPapers.find((p) => p.id === relatedUnit.paper_id);
    if (!relatedPaper) return null;
    
    // Get related paper's subject
    const relatedSubject = relatedSubjects.find((s) => s.id === relatedPaper.subject_id);
    if (!relatedSubject) return null;
    
    // Find matching subject in current QB
    const matchingSubject = subjects.find((s) => s.name.trim().toLowerCase() === relatedSubject.name.trim().toLowerCase());
    if (!matchingSubject) return null;
    
    // Find matching paper
    const matchingPaper = papers.find(
      (p) => p.subject_id === matchingSubject.id && p.name.trim().toLowerCase() === relatedPaper.name.trim().toLowerCase()
    );
    if (!matchingPaper) return null;
    
    // Find unit with same name under matching paper
    return units.find(
      (u) => u.paper_id === matchingPaper.id && u.name.trim().toLowerCase() === relatedUnit.name.trim().toLowerCase()
    );
  };

  // Get questions that can be copied (matching structure exists)
  const getMatchableQuestions = () => {
    return relatedQuestions.filter((q) => {
      // At least subject must match
      const matchingSubject = findMatchingSubject(q.subject_id);
      return !!matchingSubject;
    });
  };

  const handleCopyAllMatchingQuestions = async () => {
    const matchable = getMatchableQuestions();
    if (matchable.length === 0) {
      toast.error("কোনো মিলে যাওয়া প্রশ্ন নেই");
      return;
    }

    if (!confirm(`${matchable.length} টি প্রশ্ন কপি করতে চান?`)) return;

    setCopying(true);

    try {
      // Check existing questions in many-to-many table
      const existingLinks = await supabase
        .from("question_question_bank_types")
        .select("question_id")
        .eq("question_bank_type_id", currentTypeId);

      const existingQuestionIds = new Set(
        (existingLinks.data || []).map((l) => l.question_id)
      );

      // Add questions to current QB type via many-to-many table
      const newLinks = matchable
        .filter((q) => !existingQuestionIds.has(q.id))
        .map((q) => ({
          question_id: q.id,
          question_bank_type_id: currentTypeId,
        }));

      if (newLinks.length === 0) {
        toast.info("সব প্রশ্ন আগে থেকেই আছে");
        setCopying(false);
        return;
      }

      const { error } = await supabase
        .from("question_question_bank_types")
        .insert(newLinks);

      if (error) {
        toast.error("কপি করতে সমস্যা হয়েছে");
      } else {
        toast.success(`${newLinks.length} টি প্রশ্ন কপি হয়েছে`);
        onQuestionsCopied();
      }
    } catch (err) {
      toast.error("কপি করতে সমস্যা হয়েছে");
    }

    setCopying(false);
  };

  const getRelatedTypeName = (typeId: string) => {
    return allQBTypes.find((t) => t.id === typeId)?.name || "";
  };

  const getSubjectName = (subjectId: string | null) => {
    if (!subjectId) return "";
    return relatedSubjects.find((s) => s.id === subjectId)?.name || "";
  };

  // Available QB types for adding relation (not already related)
  const availableTypes = allQBTypes.filter(
    (t) => !relations.find((r) => r.related_type_id === t.id)
  );

  const matchableQuestions = getMatchableQuestions();

  return (
    <div className="space-y-6">
      {/* Manage Relations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5" />
            সম্পর্কিত QB Types
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            অন্য QB type এর সাথে সম্পর্ক যোগ করলে সেখান থেকে প্রশ্ন কপি করতে পারবেন। 
            শুধু সেই প্রশ্নগুলো কপি হবে যেগুলোর Subject, Paper, Unit নাম মিলে যায়।
          </p>

          {/* Add new relation */}
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label>নতুন সম্পর্ক যোগ করুন</Label>
              <Select value={newRelatedTypeId} onValueChange={setNewRelatedTypeId}>
                <SelectTrigger>
                  <SelectValue placeholder="QB Type নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent>
                  {availableTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAddRelation} disabled={!newRelatedTypeId}>
              <Plus className="w-4 h-4 mr-1" />
              যোগ করুন
            </Button>
          </div>

          {/* Existing relations */}
          {relations.length > 0 && (
            <div className="space-y-2">
              <Label>বর্তমান সম্পর্কসমূহ</Label>
              <div className="flex flex-wrap gap-2">
                {relations.map((rel) => (
                  <Badge
                    key={rel.id}
                    variant={selectedRelatedType === rel.related_type_id ? "default" : "secondary"}
                    className="cursor-pointer flex items-center gap-2 py-2 px-3"
                  >
                    <span onClick={() => loadRelatedQuestions(rel.related_type_id)}>
                      {getRelatedTypeName(rel.related_type_id)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveRelation(rel.id);
                      }}
                      className="ml-1 hover:text-destructive"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Related Questions */}
      {selectedRelatedType && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>
              {getRelatedTypeName(selectedRelatedType)} থেকে প্রশ্ন
            </CardTitle>
            {matchableQuestions.length > 0 && (
              <Button
                onClick={handleCopyAllMatchingQuestions}
                disabled={copying}
                className="bg-gradient-primary"
              >
                {copying ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    {matchableQuestions.length} টি প্রশ্ন কপি করুন
                  </>
                )}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner size="lg" />
              </div>
            ) : relatedQuestions.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                কোনো প্রশ্ন নেই
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex gap-4 text-sm">
                  <span>মোট: {relatedQuestions.length} টি</span>
                  <span className="text-primary">
                    মিলে যাওয়া (কপি করা যাবে): {matchableQuestions.length} টি
                  </span>
                  <span className="text-muted-foreground">
                    মিলে যায়নি: {relatedQuestions.length - matchableQuestions.length} টি
                  </span>
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {relatedQuestions.slice(0, 50).map((q) => {
                    const matchingSubject = findMatchingSubject(q.subject_id);
                    const isMatchable = !!matchingSubject;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-lg border ${
                          isMatchable ? "bg-primary/5 border-primary/20" : "bg-muted/50"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {isMatchable && (
                            <CheckCircle className="w-4 h-4 text-primary mt-1 shrink-0" />
                          )}
                          <div className="flex-1">
                            <p className="text-sm line-clamp-2">
                              {q.is_latex ? (
                                <MathText text={q.question_text} />
                              ) : (
                                q.question_text
                              )}
                            </p>
                            <div className="flex gap-2 mt-2">
                              <Badge variant="outline" className="text-xs">
                                {getSubjectName(q.subject_id) || "No Subject"}
                              </Badge>
                              {!isMatchable && (
                                <Badge variant="destructive" className="text-xs">
                                  Structure মিলে যায়নি
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {relatedQuestions.length > 50 && (
                    <p className="text-center text-muted-foreground">
                      আরো {relatedQuestions.length - 50} টি প্রশ্ন আছে...
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {relations.length === 0 && (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              কোনো সম্পর্কিত QB Type নেই। উপরে থেকে যোগ করুন।
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default QBRelatedQuestionsTab;
