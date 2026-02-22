import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import MathText from "@/components/MathText";
import { normalizeQuestionOptions } from "@/lib/questionOptions";
import QBRelatedQuestionsTab from "@/components/admin/QBRelatedQuestionsTab";
import {
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  FileText,
  Layers,
  CheckCircle,
  ChevronRight,
  Search,
  Link2,
  CheckSquare,
  Square,
} from "lucide-react";

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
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
  explanation: string | null;
  difficulty: string | null;
  is_latex: boolean | null;
  subject_id: string | null;
  paper_id: string | null;
  unit_id: string | null;
  image_url: string | null;
}

const AdminQuestionBankManager = () => {
  const { typeSlug } = useParams<{ typeSlug: string }>();
  const navigate = useNavigate();
  
  const [qbType, setQbType] = useState<QuestionBankType | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter states
  // NOTE: Radix Select disallows SelectItem value="" (empty string). We use "all" as the sentinel.
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [selectedPaper, setSelectedPaper] = useState<string>("all");
  const [selectedUnit, setSelectedUnit] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Dialog states
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [paperDialogOpen, setPaperDialogOpen] = useState(false);
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  
  // Form states
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  
  const [subjectName, setSubjectName] = useState("");
  const [paperName, setPaperName] = useState("");
  const [paperSubjectId, setPaperSubjectId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [unitPaperId, setUnitPaperId] = useState("");
  
  // Question form states
  const [questionText, setQuestionText] = useState("");
  const [questionOptions, setQuestionOptions] = useState(["", "", "", ""]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [explanation, setExplanation] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [isLatex, setIsLatex] = useState(false);
  const [questionSubjectId, setQuestionSubjectId] = useState("");
  const [questionPaperId, setQuestionPaperId] = useState("");
  const [questionUnitId, setQuestionUnitId] = useState("");
  
  const [saving, setSaving] = useState(false);
  
  // Multi-select state for bulk delete
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchQBType();
  }, [typeSlug]);

  useEffect(() => {
    if (qbType) {
      fetchData();
    }
  }, [qbType]);

  const fetchQBType = async () => {
    if (!typeSlug) return;
    
    const { data, error } = await supabase
      .from("question_bank_types")
      .select("*")
      .eq("slug", typeSlug)
      .single();

    if (error || !data) {
      toast.error("Question Bank Type পাওয়া যায়নি");
      navigate("/admin/question-bank-types");
      return;
    }

    setQbType(data);
  };

  const fetchData = async () => {
    if (!qbType) return;
    setLoading(true);

    try {
      const [subjectsRes, papersRes, unitsRes] = await Promise.all([
        supabase
          .from("subjects")
          .select("*")
          .eq("question_bank_type_id", qbType.id)
          .order("name"),
        supabase
          .from("papers")
          .select("*")
          .eq("question_bank_type_id", qbType.id)
          .order("name"),
        supabase
          .from("units")
          .select("*")
          .eq("question_bank_type_id", qbType.id)
          .order("name"),
      ]);

      if (subjectsRes.data) setSubjects(subjectsRes.data);
      if (papersRes.data) setPapers(papersRes.data);
      if (unitsRes.data) setUnits(unitsRes.data);
      
      // Fetch ALL questions via paginated junction table query (bypasses 1000 limit)
      const BATCH_SIZE = 1000;
      const allQuestions: Question[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: linksBatch, error } = await supabase
          .from("question_question_bank_types")
          .select("question_id, questions(*)")
          .eq("question_bank_type_id", qbType.id)
          .range(from, from + BATCH_SIZE - 1);

        if (error) {
          console.error("Error fetching questions batch:", error);
          break;
        }

        if (linksBatch && linksBatch.length > 0) {
          const batchQuestions = linksBatch
            .map((link: any) => link.questions)
            .filter((q: any) => q !== null);
          allQuestions.push(...batchQuestions);
          from += BATCH_SIZE;
          hasMore = linksBatch.length === BATCH_SIZE;
        } else {
          hasMore = false;
        }
      }

      allQuestions.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setQuestions(allQuestions);
    } catch (error) {
      console.error("Error fetching QB data:", error);
      toast.error("ডেটা লোড করতে সমস্যা হয়েছে");
    }

    setLoading(false);
  };

  // Subject handlers
  const resetSubjectForm = () => {
    setSubjectName("");
    setEditingSubject(null);
  };

  const openEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectName(subject.name);
    setSubjectDialogOpen(true);
  };

  const handleSaveSubject = async () => {
    if (!subjectName.trim() || !qbType) {
      toast.error("বিষয়ের নাম লিখুন");
      return;
    }

    setSaving(true);

    if (editingSubject) {
      const { error } = await supabase
        .from("subjects")
        .update({ name: subjectName.trim() })
        .eq("id", editingSubject.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("বিষয় আপডেট হয়েছে");
        setSubjectDialogOpen(false);
        resetSubjectForm();
        fetchData();
      }
    } else {
      const { error } = await supabase.from("subjects").insert({
        name: subjectName.trim(),
        question_bank_type_id: qbType.id,
      });

      if (error) {
        toast.error("বিষয় তৈরি করতে সমস্যা হয়েছে");
      } else {
        toast.success("বিষয় তৈরি হয়েছে");
        setSubjectDialogOpen(false);
        resetSubjectForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const handleDeleteSubject = async (id: string) => {
    if (!confirm("এই বিষয় মুছলে এর সব Paper, Unit এবং Question ও মুছে যাবে। নিশ্চিত?")) return;

    // Delete related papers, units, and questions
    const relatedPapers = papers.filter(p => p.subject_id === id);
    const relatedPaperIds = relatedPapers.map(p => p.id);
    const relatedUnits = units.filter(u => relatedPaperIds.includes(u.paper_id));
    const relatedUnitIds = relatedUnits.map(u => u.id);

    // Delete questions
    await supabase.from("questions").delete().in("unit_id", relatedUnitIds);
    await supabase.from("questions").delete().in("paper_id", relatedPaperIds);
    await supabase.from("questions").delete().eq("subject_id", id);
    
    // Delete units
    await supabase.from("units").delete().in("id", relatedUnitIds);
    
    // Delete papers
    await supabase.from("papers").delete().in("id", relatedPaperIds);
    
    // Delete subject
    const { error } = await supabase.from("subjects").delete().eq("id", id);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("বিষয় মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  // Paper handlers
  const resetPaperForm = () => {
    setPaperName("");
    setPaperSubjectId("");
    setEditingPaper(null);
  };

  const openEditPaper = (paper: Paper) => {
    setEditingPaper(paper);
    setPaperName(paper.name);
    setPaperSubjectId(paper.subject_id);
    setPaperDialogOpen(true);
  };

  const handleSavePaper = async () => {
    if (!paperName.trim() || !paperSubjectId || !qbType) {
      toast.error("Paper নাম এবং বিষয় নির্বাচন করুন");
      return;
    }

    setSaving(true);

    if (editingPaper) {
      const { error } = await supabase
        .from("papers")
        .update({ name: paperName.trim(), subject_id: paperSubjectId })
        .eq("id", editingPaper.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("Paper আপডেট হয়েছে");
        setPaperDialogOpen(false);
        resetPaperForm();
        fetchData();
      }
    } else {
      const { error } = await supabase.from("papers").insert({
        name: paperName.trim(),
        subject_id: paperSubjectId,
        question_bank_type_id: qbType.id,
      });

      if (error) {
        toast.error("Paper তৈরি করতে সমস্যা হয়েছে");
      } else {
        toast.success("Paper তৈরি হয়েছে");
        setPaperDialogOpen(false);
        resetPaperForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const handleDeletePaper = async (id: string) => {
    if (!confirm("এই Paper মুছলে এর সব Unit এবং Question ও মুছে যাবে। নিশ্চিত?")) return;

    const relatedUnits = units.filter(u => u.paper_id === id);
    const relatedUnitIds = relatedUnits.map(u => u.id);

    await supabase.from("questions").delete().in("unit_id", relatedUnitIds);
    await supabase.from("questions").delete().eq("paper_id", id);
    await supabase.from("units").delete().in("id", relatedUnitIds);

    const { error } = await supabase.from("papers").delete().eq("id", id);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("Paper মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  // Unit handlers
  const resetUnitForm = () => {
    setUnitName("");
    setUnitPaperId("");
    setEditingUnit(null);
  };

  const openEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setUnitName(unit.name);
    setUnitPaperId(unit.paper_id);
    setUnitDialogOpen(true);
  };

  const handleSaveUnit = async () => {
    if (!unitName.trim() || !unitPaperId || !qbType) {
      toast.error("Unit নাম এবং Paper নির্বাচন করুন");
      return;
    }

    setSaving(true);

    if (editingUnit) {
      const { error } = await supabase
        .from("units")
        .update({ name: unitName.trim(), paper_id: unitPaperId })
        .eq("id", editingUnit.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("Unit আপডেট হয়েছে");
        setUnitDialogOpen(false);
        resetUnitForm();
        fetchData();
      }
    } else {
      const { error } = await supabase.from("units").insert({
        name: unitName.trim(),
        paper_id: unitPaperId,
        question_bank_type_id: qbType.id,
      });

      if (error) {
        toast.error("Unit তৈরি করতে সমস্যা হয়েছে");
      } else {
        toast.success("Unit তৈরি হয়েছে");
        setUnitDialogOpen(false);
        resetUnitForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const handleDeleteUnit = async (id: string) => {
    if (!confirm("এই Unit এবং এর সব Question মুছে যাবে। নিশ্চিত?")) return;

    await supabase.from("questions").delete().eq("unit_id", id);

    const { error } = await supabase.from("units").delete().eq("id", id);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("Unit মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  // Question handlers
  const resetQuestionForm = () => {
    setQuestionText("");
    setQuestionOptions(["", "", "", ""]);
    setCorrectAnswer("");
    setExplanation("");
    setDifficulty("medium");
    setIsLatex(false);
    setQuestionSubjectId("");
    setQuestionPaperId("");
    setQuestionUnitId("");
    setEditingQuestion(null);
  };

  const openEditQuestion = (question: Question) => {
    setEditingQuestion(question);
    setQuestionText(question.question_text);
    
    const opts = normalizeQuestionOptions(question.options);
    setQuestionOptions(opts.map(o => o.value));
    setCorrectAnswer(question.correct_answer);
    setExplanation(question.explanation || "");
    setDifficulty(question.difficulty || "medium");
    setIsLatex(question.is_latex || false);
    setQuestionSubjectId(question.subject_id || "");
    setQuestionPaperId(question.paper_id || "");
    setQuestionUnitId(question.unit_id || "");
    setQuestionDialogOpen(true);
  };

  const handleSaveQuestion = async () => {
    if (!questionText.trim() || !correctAnswer || !qbType) {
      toast.error("প্রশ্ন এবং সঠিক উত্তর দিন");
      return;
    }

    setSaving(true);

    const optionsData = questionOptions.map((opt, i) => ({
      key: String.fromCharCode(97 + i),
      value: opt,
    }));

    const questionData = {
      question_text: questionText.trim(),
      options: optionsData,
      correct_answer: correctAnswer,
      explanation: explanation.trim() || null,
      difficulty,
      is_latex: isLatex,
      subject_id: questionSubjectId || null,
      paper_id: questionPaperId || null,
      unit_id: questionUnitId || null,
      question_bank_type_id: qbType.id,
    };

    if (editingQuestion) {
      const { error } = await supabase
        .from("questions")
        .update(questionData)
        .eq("id", editingQuestion.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("প্রশ্ন আপডেট হয়েছে");
        setQuestionDialogOpen(false);
        resetQuestionForm();
        fetchData();
      }
    } else {
      // Insert question and also add to many-to-many table
      const { data: newQuestion, error } = await supabase
        .from("questions")
        .insert(questionData)
        .select()
        .single();

      if (error || !newQuestion) {
        toast.error("প্রশ্ন তৈরি করতে সমস্যা হয়েছে");
      } else {
        // Add to question_question_bank_types junction table
        await supabase.from("question_question_bank_types").insert({
          question_id: newQuestion.id,
          question_bank_type_id: qbType.id,
        });

        toast.success("প্রশ্ন তৈরি হয়েছে");
        setQuestionDialogOpen(false);
        resetQuestionForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm("এই প্রশ্ন মুছতে চান?")) return;

    const { error } = await supabase.from("questions").delete().eq("id", id);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("প্রশ্ন মুছে ফেলা হয়েছে");
      setSelectedQuestionIds(prev => prev.filter(qId => qId !== id));
      fetchData();
    }
  };

  // Multi-select handlers
  const toggleQuestionSelect = (id: string) => {
    setSelectedQuestionIds(prev => 
      prev.includes(id) ? prev.filter(qId => qId !== id) : [...prev, id]
    );
  };

  const selectAllFilteredQuestions = () => {
    const filteredIds = filteredQuestions.slice(0, 50).map(q => q.id);
    setSelectedQuestionIds(filteredIds);
  };

  const deselectAllQuestions = () => {
    setSelectedQuestionIds([]);
  };

  const handleBulkDelete = async () => {
    if (selectedQuestionIds.length === 0) {
      toast.error("কোনো প্রশ্ন সিলেক্ট করা হয়নি");
      return;
    }

    if (!confirm(`${selectedQuestionIds.length} টি প্রশ্ন মুছতে চান? এটি পুনরুদ্ধার করা যাবে না।`)) return;

    setIsDeleting(true);

    try {
      // Delete from junction table first
      await supabase
        .from("question_question_bank_types")
        .delete()
        .in("question_id", selectedQuestionIds);

      // Then delete questions
      const { error } = await supabase
        .from("questions")
        .delete()
        .in("id", selectedQuestionIds);

      if (error) throw error;

      toast.success(`${selectedQuestionIds.length} টি প্রশ্ন মুছে ফেলা হয়েছে`);
      setSelectedQuestionIds([]);
      fetchData();
    } catch (error: any) {
      toast.error("মুছতে সমস্যা হয়েছে: " + error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter papers based on selected subject
  const filteredPapers = selectedSubject && selectedSubject !== "all"
    ? papers.filter((p) => p.subject_id === selectedSubject)
    : papers;

  // Filter units based on selected paper
  const filteredUnits = selectedPaper && selectedPaper !== "all"
    ? units.filter((u) => u.paper_id === selectedPaper)
    : units;

  // Filter questions
  const filteredQuestions = questions.filter((q) => {
    if (selectedSubject !== "all" && q.subject_id !== selectedSubject) return false;
    if (selectedPaper !== "all" && q.paper_id !== selectedPaper) return false;
    if (selectedUnit !== "all" && q.unit_id !== selectedUnit) return false;
    if (searchQuery && !q.question_text.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  // Get paper's subject name
  const getSubjectName = (subjectId: string) => {
    return subjects.find(s => s.id === subjectId)?.name || "";
  };

  // Get unit's paper name
  const getPaperName = (paperId: string) => {
    return papers.find(p => p.id === paperId)?.name || "";
  };

  if (loading || !qbType) {
    return (
      <AdminLayout title="লোড হচ্ছে..." description="অপেক্ষা করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout 
      title={`${qbType.name} Question Bank`} 
      description={qbType.description || "বিষয়, পেপার, ইউনিট এবং প্রশ্ন পরিচালনা করুন"}
    >
      <Tabs defaultValue="structure" className="space-y-6">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="structure">Structure</TabsTrigger>
          <TabsTrigger value="questions">প্রশ্নসমূহ ({questions.length})</TabsTrigger>
          <TabsTrigger value="related" className="flex items-center gap-1">
            <Link2 className="w-3 h-3" />
            সম্পর্কিত
          </TabsTrigger>
        </TabsList>

        {/* Structure Tab */}
        <TabsContent value="structure" className="space-y-6">
          {/* Subjects Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                বিষয়সমূহ ({subjects.length})
              </CardTitle>
              <Dialog open={subjectDialogOpen} onOpenChange={(open) => { setSubjectDialogOpen(open); if (!open) resetSubjectForm(); }}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-gradient-primary">
                    <Plus className="w-4 h-4 mr-1" />
                    নতুন বিষয়
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingSubject ? "বিষয় এডিট" : "নতুন বিষয়"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>বিষয়ের নাম *</Label>
                      <Input
                        value={subjectName}
                        onChange={(e) => setSubjectName(e.target.value)}
                        placeholder="যেমন: পদার্থবিজ্ঞান"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => { setSubjectDialogOpen(false); resetSubjectForm(); }}>
                        বাতিল
                      </Button>
                      <Button onClick={handleSaveSubject} disabled={saving} className="bg-gradient-primary">
                        {saving ? <LoadingSpinner size="sm" /> : editingSubject ? "আপডেট" : "তৈরি করুন"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {subjects.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">কোনো বিষয় নেই</p>
              ) : (
                <Accordion type="multiple" className="space-y-2">
                  {subjects.map((subject) => {
                    const subjectPapers = papers.filter(p => p.subject_id === subject.id);
                    return (
                      <AccordionItem key={subject.id} value={subject.id} className="border rounded-lg px-4">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-3">
                            <BookOpen className="w-4 h-4 text-primary" />
                            <span className="font-medium">{subject.name}</span>
                            <Badge variant="secondary">{subjectPapers.length} Papers</Badge>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="flex gap-2 mb-3">
                            <Button size="sm" variant="outline" onClick={() => openEditSubject(subject)}>
                              <Pencil className="w-3 h-3 mr-1" />
                              এডিট
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleDeleteSubject(subject.id)} className="text-destructive hover:text-destructive">
                              <Trash2 className="w-3 h-3 mr-1" />
                              মুছুন
                            </Button>
                          </div>
                          {subjectPapers.length > 0 && (
                            <div className="space-y-2 pl-4 border-l-2 border-muted">
                              {subjectPapers.map(paper => {
                                const paperUnits = units.filter(u => u.paper_id === paper.id);
                                return (
                                  <div key={paper.id} className="py-2">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <FileText className="w-4 h-4 text-muted-foreground" />
                                        <span>{paper.name}</span>
                                        <Badge variant="outline">{paperUnits.length} Units</Badge>
                                      </div>
                                      <div className="flex gap-1">
                                        <Button size="sm" variant="ghost" onClick={() => openEditPaper(paper)}>
                                          <Pencil className="w-3 h-3" />
                                        </Button>
                                        <Button size="sm" variant="ghost" onClick={() => handleDeletePaper(paper.id)} className="text-destructive">
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    </div>
                                    {paperUnits.length > 0 && (
                                      <div className="ml-6 mt-2 space-y-1">
                                        {paperUnits.map(unit => (
                                          <div key={unit.id} className="flex items-center justify-between py-1 px-2 bg-muted/50 rounded">
                                            <div className="flex items-center gap-2">
                                              <Layers className="w-3 h-3 text-muted-foreground" />
                                              <span className="text-sm">{unit.name}</span>
                                            </div>
                                            <div className="flex gap-1">
                                              <Button size="sm" variant="ghost" onClick={() => openEditUnit(unit)}>
                                                <Pencil className="w-3 h-3" />
                                              </Button>
                                              <Button size="sm" variant="ghost" onClick={() => handleDeleteUnit(unit.id)} className="text-destructive">
                                                <Trash2 className="w-3 h-3" />
                                              </Button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              )}
            </CardContent>
          </Card>

          {/* Papers Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Papers ({papers.length})
              </CardTitle>
              <Dialog open={paperDialogOpen} onOpenChange={(open) => { setPaperDialogOpen(open); if (!open) resetPaperForm(); }}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-1" />
                    নতুন Paper
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingPaper ? "Paper এডিট" : "নতুন Paper"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>বিষয় নির্বাচন করুন *</Label>
                      <Select value={paperSubjectId} onValueChange={setPaperSubjectId}>
                        <SelectTrigger>
                          <SelectValue placeholder="বিষয় নির্বাচন করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {subjects.map(s => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Paper নাম *</Label>
                      <Input
                        value={paperName}
                        onChange={(e) => setPaperName(e.target.value)}
                        placeholder="যেমন: 1st Paper"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => { setPaperDialogOpen(false); resetPaperForm(); }}>
                        বাতিল
                      </Button>
                      <Button onClick={handleSavePaper} disabled={saving} className="bg-gradient-primary">
                        {saving ? <LoadingSpinner size="sm" /> : editingPaper ? "আপডেট" : "তৈরি করুন"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
          </Card>

          {/* Units Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Layers className="w-5 h-5" />
                Units ({units.length})
              </CardTitle>
              <Dialog open={unitDialogOpen} onOpenChange={(open) => { setUnitDialogOpen(open); if (!open) resetUnitForm(); }}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-1" />
                    নতুন Unit
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingUnit ? "Unit এডিট" : "নতুন Unit"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Paper নির্বাচন করুন *</Label>
                      <Select value={unitPaperId} onValueChange={setUnitPaperId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Paper নির্বাচন করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {papers.map(p => (
                            <SelectItem key={p.id} value={p.id}>
                              {getSubjectName(p.subject_id)} → {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Unit নাম *</Label>
                      <Input
                        value={unitName}
                        onChange={(e) => setUnitName(e.target.value)}
                        placeholder="যেমন: ভেক্টর"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => { setUnitDialogOpen(false); resetUnitForm(); }}>
                        বাতিল
                      </Button>
                      <Button onClick={handleSaveUnit} disabled={saving} className="bg-gradient-primary">
                        {saving ? <LoadingSpinner size="sm" /> : editingUnit ? "আপডেট" : "তৈরি করুন"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
          </Card>
        </TabsContent>

        {/* Questions Tab */}
        <TabsContent value="questions" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <Label>বিষয়</Label>
                  <Select
                    value={selectedSubject}
                    onValueChange={(v) => {
                      setSelectedSubject(v);
                      setSelectedPaper("all");
                      setSelectedUnit("all");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="সব বিষয়" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব বিষয়</SelectItem>
                      {subjects.map(s => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Paper</Label>
                  <Select
                    value={selectedPaper}
                    onValueChange={(v) => {
                      setSelectedPaper(v);
                      setSelectedUnit("all");
                    }}
                    disabled={selectedSubject === "all"}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="সব Paper" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব Paper</SelectItem>
                      {filteredPapers.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select value={selectedUnit} onValueChange={setSelectedUnit} disabled={selectedPaper === "all"}>
                    <SelectTrigger>
                      <SelectValue placeholder="সব Unit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">সব Unit</SelectItem>
                      {filteredUnits.map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>সার্চ</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="প্রশ্ন খুঁজুন..."
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Add Question Button & Multi-Select Toolbar */}
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-sm text-muted-foreground">
                {filteredQuestions.length} টি প্রশ্ন পাওয়া গেছে
              </p>
              {/* Multi-select controls */}
              <div className="flex items-center gap-2">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={selectAllFilteredQuestions}
                  disabled={filteredQuestions.length === 0}
                >
                  <CheckSquare className="w-4 h-4 mr-1" />
                  সব সিলেক্ট
                </Button>
                {selectedQuestionIds.length > 0 && (
                  <>
                    <Button size="sm" variant="outline" onClick={deselectAllQuestions}>
                      <Square className="w-4 h-4 mr-1" />
                      বাদ দিন
                    </Button>
                    <Button 
                      size="sm" 
                      variant="destructive"
                      onClick={handleBulkDelete}
                      disabled={isDeleting}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      {isDeleting ? "মুছছে..." : `${selectedQuestionIds.length} টি মুছুন`}
                    </Button>
                  </>
                )}
              </div>
            </div>
            <Dialog open={questionDialogOpen} onOpenChange={(open) => { setQuestionDialogOpen(open); if (!open) resetQuestionForm(); }}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-primary">
                  <Plus className="w-4 h-4 mr-2" />
                  নতুন প্রশ্ন
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingQuestion ? "প্রশ্ন এডিট" : "নতুন প্রশ্ন"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>বিষয়</Label>
                      <Select value={questionSubjectId} onValueChange={(v) => { setQuestionSubjectId(v); setQuestionPaperId(""); setQuestionUnitId(""); }}>
                        <SelectTrigger>
                          <SelectValue placeholder="নির্বাচন করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {subjects.map(s => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Paper</Label>
                      <Select value={questionPaperId} onValueChange={(v) => { setQuestionPaperId(v); setQuestionUnitId(""); }} disabled={!questionSubjectId}>
                        <SelectTrigger>
                          <SelectValue placeholder="নির্বাচন করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {papers.filter(p => p.subject_id === questionSubjectId).map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Unit</Label>
                      <Select value={questionUnitId} onValueChange={setQuestionUnitId} disabled={!questionPaperId}>
                        <SelectTrigger>
                          <SelectValue placeholder="নির্বাচন করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {units.filter(u => u.paper_id === questionPaperId).map(u => (
                            <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label>প্রশ্ন *</Label>
                    <Textarea
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder="প্রশ্ন লিখুন..."
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {questionOptions.map((opt, i) => {
                      const optKey = String.fromCharCode(97 + i);
                      const isCorrect = correctAnswer === optKey;
                      return (
                        <div
                          key={i}
                          onClick={() => setCorrectAnswer(optKey)}
                          className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                            isCorrect
                              ? "border-green-500 bg-green-500/10"
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                              isCorrect ? "bg-green-500 text-white" : "bg-muted"
                            }`}>
                              {optKey.toUpperCase()}
                            </div>
                            {isCorrect && <Badge className="bg-green-500">সঠিক</Badge>}
                          </div>
                          <Input
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...questionOptions];
                              newOpts[i] = e.target.value;
                              setQuestionOptions(newOpts);
                            }}
                            placeholder={`অপশন ${optKey.toUpperCase()}`}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <Label>ব্যাখ্যা</Label>
                    <Textarea
                      value={explanation}
                      onChange={(e) => setExplanation(e.target.value)}
                      placeholder="সঠিক উত্তরের ব্যাখ্যা..."
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>কঠিনতা</Label>
                      <Select value={difficulty} onValueChange={setDifficulty}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="easy">সহজ</SelectItem>
                          <SelectItem value="medium">মাঝারি</SelectItem>
                          <SelectItem value="hard">কঠিন</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isLatex}
                          onChange={(e) => setIsLatex(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <span>LaTeX সক্রিয়</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" onClick={() => { setQuestionDialogOpen(false); resetQuestionForm(); }}>
                      বাতিল
                    </Button>
                    <Button onClick={handleSaveQuestion} disabled={saving} className="bg-gradient-primary">
                      {saving ? <LoadingSpinner size="sm" /> : editingQuestion ? "আপডেট" : "তৈরি করুন"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Questions List */}
          <div className="space-y-4">
            {filteredQuestions.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">কোনো প্রশ্ন পাওয়া যায়নি</p>
                </CardContent>
              </Card>
            ) : (
              filteredQuestions.slice(0, 50).map((q, index) => {
                const opts = normalizeQuestionOptions(q.options);
                const isSelected = selectedQuestionIds.includes(q.id);
                return (
                  <Card key={q.id} className={isSelected ? "ring-2 ring-primary" : ""}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between gap-4">
                        {/* Checkbox */}
                        <div 
                          className="pt-1 cursor-pointer"
                          onClick={() => toggleQuestionSelect(q.id)}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-primary" />
                          ) : (
                            <Square className="w-5 h-5 text-muted-foreground hover:text-primary" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline">{index + 1}</Badge>
                            {q.difficulty && (
                              <Badge variant={q.difficulty === "hard" ? "destructive" : q.difficulty === "easy" ? "secondary" : "default"}>
                                {q.difficulty === "easy" ? "সহজ" : q.difficulty === "hard" ? "কঠিন" : "মাঝারি"}
                              </Badge>
                            )}
                          </div>
                          <div className="mb-3">
                            <MathText text={q.question_text} />
                          </div>
                          {/* Question Image */}
                          {q.image_url && (
                            <div className="mb-3">
                              <img 
                                src={q.image_url} 
                                alt="Question" 
                                className="max-w-full h-auto rounded-lg border"
                                style={{ maxHeight: '200px' }}
                              />
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            {opts.map((opt) => (
                              <div
                                key={opt.key}
                                className={`p-2 rounded border text-sm ${
                                  opt.key === q.correct_answer
                                    ? "border-green-500 bg-green-500/10"
                                    : "border-border"
                                }`}
                              >
                                <span className="font-medium mr-2">{opt.key.toUpperCase()}.</span>
                                <MathText text={opt.value} />
                                {opt.key === q.correct_answer && (
                                  <CheckCircle className="w-4 h-4 text-green-500 inline ml-2" />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => openEditQuestion(q)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteQuestion(q.id)} className="text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
            {filteredQuestions.length > 50 && (
              <p className="text-center text-muted-foreground">
                আরো {filteredQuestions.length - 50} টি প্রশ্ন আছে। ফিল্টার ব্যবহার করুন।
              </p>
            )}
          </div>
        </TabsContent>

        {/* Related QB Tab */}
        <TabsContent value="related">
          <QBRelatedQuestionsTab
            currentTypeId={qbType.id}
            currentTypeName={qbType.name}
            subjects={subjects}
            papers={papers}
            units={units}
            onQuestionsCopied={fetchData}
          />
        </TabsContent>
      </Tabs>
    </AdminLayout>
  );
};

export default AdminQuestionBankManager;
