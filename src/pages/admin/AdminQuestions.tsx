import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllQuestionIdsByType } from "@/lib/supabaseHelpers";
import { useAuth } from "@/hooks/useAuth";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import MathText from "@/components/MathText";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, FileText, BookOpen, Layers, FolderOpen, Search, Filter, X, AlertTriangle, Library } from "lucide-react";

interface Subject {
  id: string;
  name: string;
  question_bank_type_id: string | null;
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
  image_url: string | null;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

const QUESTIONS_PER_PAGE = 100;

const AdminQuestions = () => {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [questionBankTypes, setQuestionBankTypes] = useState<QuestionBankType[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [filteredTotalCount, setFilteredTotalCount] = useState(0);
  const [saving, setSaving] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterPaper, setFilterPaper] = useState("");
  const [filterUnit, setFilterUnit] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState("");
  const [filterLatex, setFilterLatex] = useState<"all" | "yes" | "no">("all");
  const [filterQBType, setFilterQBType] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Dialog states
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [paperDialogOpen, setPaperDialogOpen] = useState(false);
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);

  // Edit dialog states
  const [editSubjectDialogOpen, setEditSubjectDialogOpen] = useState(false);
  const [editPaperDialogOpen, setEditPaperDialogOpen] = useState(false);
  const [editUnitDialogOpen, setEditUnitDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);

  // Form states
  const [subjectName, setSubjectName] = useState("");
  const [paperName, setPaperName] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [editSubjectName, setEditSubjectName] = useState("");
  const [editPaperName, setEditPaperName] = useState("");
  const [editUnitName, setEditUnitName] = useState("");
  const [selectedPaperId, setSelectedPaperId] = useState("");

  // Question form
  const [questionText, setQuestionText] = useState("");
  const [optionA, setOptionA] = useState("");
  const [optionB, setOptionB] = useState("");
  const [optionC, setOptionC] = useState("");
  const [optionD, setOptionD] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState<"a" | "b" | "c" | "d">("a");
  const [explanation, setExplanation] = useState("");
  const [isLatex, setIsLatex] = useState(false);
  const [difficulty, setDifficulty] = useState("medium");
  const [qSubjectId, setQSubjectId] = useState("");
  const [qPaperId, setQPaperId] = useState("");
  const [qUnitId, setQUnitId] = useState("");
  const [qImageUrl, setQImageUrl] = useState("");
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [selectedQBTypes, setSelectedQBTypes] = useState<string[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);

  // Helper function to get options from question
  const getOptionsFromQuestion = (opts: QuestionOptions | string[]): QuestionOptions => {
    if (Array.isArray(opts)) {
      return {
        a: opts[0] || "",
        b: opts[1] || "",
        c: opts[2] || "",
        d: opts[3] || "",
      };
    }
    return opts as QuestionOptions;
  };

  // Check if any filter is active
  const hasActiveFilters = searchQuery || filterSubject || filterPaper || filterUnit || filterDifficulty || filterLatex !== "all" || filterQBType;

  // Build query with filters - uses helper to bypass 1000 row limit
  const buildFilteredQuery = async () => {
    let questionIds: string[] | null = null;

    // If QB Type filter is active, get ALL question IDs (bypasses 1000 limit)
    if (filterQBType) {
      questionIds = await fetchAllQuestionIdsByType(filterQBType);
      
      // If no questions found for this type, return empty query
      if (questionIds.length === 0) {
        return { query: supabase.from("questions").select("*", { count: "exact" }).eq("id", "00000000-0000-0000-0000-000000000000"), questionIds: [] };
      }
    }

    let query = supabase.from("questions").select("*", { count: "exact" });
    
    // Apply QB Type filter via IDs
    if (questionIds) {
      query = query.in("id", questionIds);
    }
    
    if (filterSubject) {
      query = query.eq("subject_id", filterSubject);
    }
    if (filterPaper) {
      query = query.eq("paper_id", filterPaper);
    }
    if (filterUnit) {
      query = query.eq("unit_id", filterUnit);
    }
    if (filterDifficulty) {
      query = query.eq("difficulty", filterDifficulty);
    }
    if (filterLatex === "yes") {
      query = query.eq("is_latex", true);
    } else if (filterLatex === "no") {
      query = query.eq("is_latex", false);
    }
    if (searchQuery) {
      query = query.ilike("question_text", `%${searchQuery}%`);
    }
    
    return { query: query.order("created_at", { ascending: false }), questionIds };
  };

  // Silent background refresh - doesn't set loading state
  const refreshData = async () => {
    const [subjectsRes, papersRes, unitsRes, qbTypesRes] = await Promise.all([
      supabase.from("subjects").select("id, name, question_bank_type_id").order("name"),
      supabase.from("papers").select("*").order("name"),
      supabase.from("units").select("*").order("name"),
      supabase.from("question_bank_types").select("id, name, slug").eq("is_active", true).order("display_order"),
    ]);

    const { count: totalCountResult } = await supabase
      .from("questions")
      .select("*", { count: "exact", head: true });
    
    setTotalCount(totalCountResult || 0);

    if (subjectsRes.data) setSubjects(subjectsRes.data);
    if (papersRes.data) setPapers(papersRes.data);
    if (unitsRes.data) setUnits(unitsRes.data);
    if (qbTypesRes.data) setQuestionBankTypes(qbTypesRes.data);

    // Silently refresh questions with current filters
    const { query } = await buildFilteredQuery();
    const { data: questionsData, count: filteredCount } = await query.range(0, QUESTIONS_PER_PAGE - 1);
    if (questionsData) {
      setQuestions(questionsData.map((q) => ({ ...q, options: q.options as unknown as QuestionOptions })));
      setFilteredTotalCount(filteredCount || 0);
      setHasMore(questionsData.length === QUESTIONS_PER_PAGE && (filteredCount || 0) > QUESTIONS_PER_PAGE);
    }
  };

  const fetchData = async () => {
    await refreshData();
    setLoading(false);
  };

  // Fetch questions with current filters
  const fetchFilteredQuestions = async (reset = true) => {
    if (reset) {
      setLoading(true);
    }
    
    const { query } = await buildFilteredQuery();
    const { data, error, count } = await query.range(0, QUESTIONS_PER_PAGE - 1);

    if (error) {
      console.error("Error fetching filtered questions:", error);
      toast.error("প্রশ্ন লোড করতে সমস্যা হয়েছে");
    } else if (data) {
      setQuestions(
        data.map((q) => ({
          ...q,
          options: q.options as unknown as QuestionOptions,
        }))
      );
      setFilteredTotalCount(count || 0);
      setHasMore(data.length === QUESTIONS_PER_PAGE && (count || 0) > QUESTIONS_PER_PAGE);
    }
    
    if (reset) {
      setLoading(false);
    }
  };

  const loadMoreQuestions = async () => {
    if (loadingMore || !hasMore) return;
    
    setLoadingMore(true);
    const currentCount = questions.length;
    
    const { query } = await buildFilteredQuery();
    const { data, error, count } = await query.range(currentCount, currentCount + QUESTIONS_PER_PAGE - 1);

    if (error) {
      console.error("Error loading more questions:", error);
      toast.error("আরো প্রশ্ন লোড করতে সমস্যা হয়েছে");
    } else if (data) {
      const newQuestions = data.map((q) => ({
        ...q,
        options: q.options as unknown as QuestionOptions,
      }));
      setQuestions((prev) => [...prev, ...newQuestions]);
      setHasMore(data.length === QUESTIONS_PER_PAGE && currentCount + data.length < (count || 0));
    }
    
    setLoadingMore(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Re-fetch when filters change
  useEffect(() => {
    if (!loading) {
      fetchFilteredQuestions();
    }
  }, [filterSubject, filterPaper, filterUnit, filterDifficulty, filterLatex, filterQBType]);

  // Debounced search
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        fetchFilteredQuestions();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [searchQuery]);

  // Subject CRUD
  const createSubject = async () => {
    if (!subjectName.trim()) {
      toast.error("সাবজেক্টের নাম লিখুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("subjects").insert({ name: subjectName.trim() });
    if (error) {
      toast.error("সাবজেক্ট তৈরি করতে সমস্যা হয়েছে");
    } else {
      toast.success("সাবজেক্ট তৈরি হয়েছে");
      setSubjectName("");
      setSubjectDialogOpen(false);
      refreshData();
    }
    setSaving(false);
  };

  const updateSubject = async () => {
    if (!editingSubject || !editSubjectName.trim()) {
      toast.error("সাবজেক্টের নাম লিখুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("subjects").update({ name: editSubjectName.trim() }).eq("id", editingSubject.id);
    if (error) {
      toast.error("সাবজেক্ট আপডেট করতে সমস্যা হয়েছে");
    } else {
      toast.success("সাবজেক্ট আপডেট হয়েছে");
      setEditSubjectDialogOpen(false);
      setEditingSubject(null);
      setEditSubjectName("");
      refreshData();
    }
    setSaving(false);
  };

  const openEditSubject = (s: Subject) => {
    setEditingSubject(s);
    setEditSubjectName(s.name);
    setEditSubjectDialogOpen(true);
  };

  const deleteSubject = async (id: string) => {
    const relatedQuestions = questions.filter(q => q.subject_id === id).length;
    const relatedPapers = papers.filter(p => p.subject_id === id);
    const relatedUnits = units.filter(u => relatedPapers.some(p => p.id === u.paper_id)).length;
    
    const confirmMsg = `এই সাবজেক্ট মুছতে চান?\n\n⚠️ সতর্কতা: এর সাথে ${relatedPapers.length} টি পেপার, ${relatedUnits} টি ইউনিট এবং ${relatedQuestions} টি প্রশ্নও মুছে যাবে।`;
    if (!confirm(confirmMsg)) return;
    
    // Delete related questions first
    await supabase.from("questions").delete().eq("subject_id", id);
    // Delete related units (via papers)
    for (const paper of relatedPapers) {
      await supabase.from("units").delete().eq("paper_id", paper.id);
    }
    // Delete related papers
    await supabase.from("papers").delete().eq("subject_id", id);
    // Finally delete subject
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else {
      toast.success("সাবজেক্ট এবং সংশ্লিষ্ট সব ডেটা মুছে ফেলা হয়েছে");
      refreshData();
    }
  };

  const deletePaper = async (id: string) => {
    const relatedQuestions = questions.filter(q => q.paper_id === id).length;
    const relatedUnits = units.filter(u => u.paper_id === id).length;
    
    const confirmMsg = `এই পেপার মুছতে চান?\n\n⚠️ সতর্কতা: এর সাথে ${relatedUnits} টি ইউনিট এবং ${relatedQuestions} টি প্রশ্নও মুছে যাবে।`;
    if (!confirm(confirmMsg)) return;
    
    // Delete related questions first
    await supabase.from("questions").delete().eq("paper_id", id);
    // Delete related units
    await supabase.from("units").delete().eq("paper_id", id);
    // Finally delete paper
    const { error } = await supabase.from("papers").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else {
      toast.success("পেপার এবং সংশ্লিষ্ট সব ডেটা মুছে ফেলা হয়েছে");
      refreshData();
    }
  };

  const deleteUnit = async (id: string) => {
    const relatedQuestions = questions.filter(q => q.unit_id === id).length;
    
    const confirmMsg = `এই ইউনিট মুছতে চান?\n\n⚠️ সতর্কতা: এর সাথে ${relatedQuestions} টি প্রশ্নও মুছে যাবে।`;
    if (!confirm(confirmMsg)) return;
    
    // Delete related questions first
    await supabase.from("questions").delete().eq("unit_id", id);
    // Finally delete unit
    const { error } = await supabase.from("units").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else {
      toast.success("ইউনিট এবং সংশ্লিষ্ট প্রশ্ন মুছে ফেলা হয়েছে");
      refreshData();
    }
  };

  // Paper CRUD
  const createPaper = async () => {
    if (!paperName.trim()) {
      toast.error("পেপারের নাম লিখুন");
      return;
    }
    if (!selectedSubjectId) {
      toast.error("সাবজেক্ট সিলেক্ট করুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("papers").insert({ name: paperName.trim(), subject_id: selectedSubjectId });
    if (error) {
      toast.error("পেপার তৈরি করতে সমস্যা হয়েছে");
    } else {
      toast.success("পেপার তৈরি হয়েছে");
      setPaperName("");
      setPaperDialogOpen(false);
      refreshData();
    }
    setSaving(false);
  };

  const updatePaper = async () => {
    if (!editingPaper || !editPaperName.trim()) {
      toast.error("পেপারের নাম লিখুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("papers").update({ name: editPaperName.trim() }).eq("id", editingPaper.id);
    if (error) {
      toast.error("পেপার আপডেট করতে সমস্যা হয়েছে");
    } else {
      toast.success("পেপার আপডেট হয়েছে");
      setEditPaperDialogOpen(false);
      setEditingPaper(null);
      setEditPaperName("");
      refreshData();
    }
    setSaving(false);
  };

  const openEditPaper = (p: Paper) => {
    setEditingPaper(p);
    setEditPaperName(p.name);
    setEditPaperDialogOpen(true);
  };

  // Unit CRUD
  const createUnit = async () => {
    if (!unitName.trim()) {
      toast.error("ইউনিটের নাম লিখুন");
      return;
    }
    if (!selectedPaperId) {
      toast.error("পেপার সিলেক্ট করুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("units").insert({ name: unitName.trim(), paper_id: selectedPaperId });
    if (error) {
      toast.error("ইউনিট তৈরি করতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউনিট তৈরি হয়েছে");
      setUnitName("");
      setUnitDialogOpen(false);
      refreshData();
    }
    setSaving(false);
  };

  const updateUnit = async () => {
    if (!editingUnit || !editUnitName.trim()) {
      toast.error("ইউনিটের নাম লিখুন");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("units").update({ name: editUnitName.trim() }).eq("id", editingUnit.id);
    if (error) {
      toast.error("ইউনিট আপডেট করতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউনিট আপডেট হয়েছে");
      setEditUnitDialogOpen(false);
      setEditingUnit(null);
      setEditUnitName("");
      refreshData();
    }
    setSaving(false);
  };

  const openEditUnit = (u: Unit) => {
    setEditingUnit(u);
    setEditUnitName(u.name);
    setEditUnitDialogOpen(true);
  };

  // Question CRUD
  const resetQuestionForm = () => {
    setQuestionText("");
    setOptionA("");
    setOptionB("");
    setOptionC("");
    setOptionD("");
    setCorrectAnswer("a");
    setExplanation("");
    setIsLatex(false);
    setDifficulty("medium");
    setQSubjectId("");
    setQPaperId("");
    setQUnitId("");
    setQImageUrl("");
    setSelectedQBTypes([]);
    setEditingQuestion(null);
    setDuplicateWarning(null);
  };

  const openEditQuestion = async (q: Question) => {
    setEditingQuestion(q);
    setQuestionText(q.question_text);
    const opts = getOptionsFromQuestion(q.options);
    setOptionA(opts.a);
    setOptionB(opts.b);
    setOptionC(opts.c);
    setOptionD(opts.d);
    // Validate correct answer is a/b/c/d
    const validAnswers = ["a", "b", "c", "d"] as const;
    const answer = q.correct_answer.toLowerCase() as "a" | "b" | "c" | "d";
    setCorrectAnswer(validAnswers.includes(answer) ? answer : "a");
    setExplanation(q.explanation || "");
    setIsLatex(q.is_latex);
    setDifficulty(q.difficulty);
    setQSubjectId(q.subject_id || "");
    setQPaperId(q.paper_id || "");
    setQUnitId(q.unit_id || "");
    setQImageUrl(q.image_url || "");
    
    // Fetch linked question bank types
    const { data: linkedTypes } = await supabase
      .from("question_question_bank_types")
      .select("question_bank_type_id")
      .eq("question_id", q.id);
    
    setSelectedQBTypes(linkedTypes?.map(t => t.question_bank_type_id) || []);
    setQuestionDialogOpen(true);
  };

  // Check for duplicate questions
  const checkDuplicate = async (text: string): Promise<boolean> => {
    if (!text.trim() || text.length < 10) {
      setDuplicateWarning(null);
      return false;
    }

    setCheckingDuplicate(true);
    try {
      const { data } = await supabase
        .from("questions")
        .select("id, question_text")
        .neq("id", editingQuestion?.id || "00000000-0000-0000-0000-000000000000")
        .ilike("question_text", `%${text.slice(0, 50)}%`)
        .limit(5);

      if (data && data.length > 0) {
        // Check for exact or very similar matches
        const normalizedInput = text.toLowerCase().trim();
        const similar = data.find((q) => {
          const normalizedExisting = q.question_text.toLowerCase().trim();
          // Check if texts are very similar (>80% same)
          if (normalizedInput === normalizedExisting) return true;
          if (normalizedInput.includes(normalizedExisting) || normalizedExisting.includes(normalizedInput)) return true;
          return false;
        });

        if (similar) {
          setDuplicateWarning(similar.question_text);
          return true;
        }
      }
      setDuplicateWarning(null);
      return false;
    } catch (error) {
      console.error("Duplicate check error:", error);
      return false;
    } finally {
      setCheckingDuplicate(false);
    }
  };

  // Debounced duplicate check on question text change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (questionText.length >= 10) {
        checkDuplicate(questionText);
      } else {
        setDuplicateWarning(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [questionText]);

  const saveQuestion = async () => {
    if (!questionText.trim() || !correctAnswer.trim()) {
      toast.error("প্রশ্ন এবং সঠিক উত্তর আবশ্যক");
      return;
    }

    // Confirm if duplicate warning exists
    if (duplicateWarning && !editingQuestion) {
      const proceed = confirm("এই প্রশ্নের সাথে মিল আছে এমন প্রশ্ন ইতিমধ্যে আছে। তবুও সেভ করতে চান?");
      if (!proceed) return;
    }

    setSaving(true);

    const questionData = {
      question_text: questionText,
      options: {
        a: optionA.trim(),
        b: optionB.trim(),
        c: optionC.trim(),
        d: optionD.trim(),
      },
      correct_answer: correctAnswer,
      explanation: explanation || null,
      is_latex: isLatex,
      difficulty,
      subject_id: qSubjectId || null,
      paper_id: qPaperId || null,
      unit_id: qUnitId || null,
      image_url: qImageUrl.trim() || null,
      created_by: user?.id,
    };

    try {
      if (editingQuestion) {
        // Update question
        const { error } = await supabase.from("questions").update(questionData).eq("id", editingQuestion.id);
        if (error) {
          toast.error("প্রশ্ন আপডেট করতে সমস্যা হয়েছে");
          setSaving(false);
          return;
        }

        // Update question bank type links
        await supabase.from("question_question_bank_types").delete().eq("question_id", editingQuestion.id);
        if (selectedQBTypes.length > 0) {
          await supabase.from("question_question_bank_types").insert(
            selectedQBTypes.map(typeId => ({ question_id: editingQuestion.id, question_bank_type_id: typeId }))
          );
        }

        toast.success("প্রশ্ন আপডেট হয়েছে");
        setQuestionDialogOpen(false);
        resetQuestionForm();
        refreshData();
      } else {
        // Insert new question
        const { data: newQuestion, error } = await supabase.from("questions").insert(questionData).select().single();
        if (error || !newQuestion) {
          toast.error("প্রশ্ন তৈরি করতে সমস্যা হয়েছে");
          setSaving(false);
          return;
        }

        // Insert question bank type links
        if (selectedQBTypes.length > 0) {
          await supabase.from("question_question_bank_types").insert(
            selectedQBTypes.map(typeId => ({ question_id: newQuestion.id, question_bank_type_id: typeId }))
          );
        }

        toast.success("প্রশ্ন তৈরি হয়েছে");
        setQuestionDialogOpen(false);
        resetQuestionForm();
        refreshData();
      }
    } catch (err) {
      console.error("Error saving question:", err);
      toast.error("প্রশ্ন সংরক্ষণে সমস্যা হয়েছে");
    }

    setSaving(false);
  };

  const deleteQuestion = async (id: string) => {
    if (!confirm("এই প্রশ্ন মুছতে চান?")) return;
    const { error } = await supabase.from("questions").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else refreshData();
  };

  const getSubjectName = (id: string | null) => subjects.find((s) => s.id === id)?.name || "অন্যান্য";
  const getPaperName = (id: string | null) => papers.find((p) => p.id === id)?.name || "";
  const getUnitName = (id: string | null) => units.find((u) => u.id === id)?.name || "";

  const clearFilters = () => {
    setSearchQuery("");
    setFilterSubject("");
    setFilterPaper("");
    setFilterUnit("");
    setFilterDifficulty("");
    setFilterLatex("all");
  };

  if (loading) {
    return (
      <AdminLayout title="প্রশ্ন ব্যাংক" description="প্রশ্ন যোগ এবং পরিচালনা করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="প্রশ্ন ব্যাংক" description="প্রশ্ন যোগ এবং পরিচালনা করুন">
      <Tabs defaultValue="questions">
        <TabsList>
          <TabsTrigger value="questions" className="gap-2">
            <FileText className="w-4 h-4" />
            প্রশ্নসমূহ
          </TabsTrigger>
          <TabsTrigger value="structure" className="gap-2">
            <Layers className="w-4 h-4" />
            কাঠামো
          </TabsTrigger>
        </TabsList>

        {/* Questions Tab */}
        <TabsContent value="questions">
          {/* Search and Filter Bar */}
          <div className="space-y-4 mb-6">
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search Input */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="প্রশ্ন খুঁজুন..."
                  className="pl-10"
                />
              </div>
              
              {/* Filter Toggle & Actions */}
              <div className="flex gap-2">
                <Button
                  variant={showFilters ? "secondary" : "outline"}
                  onClick={() => setShowFilters(!showFilters)}
                  className="gap-2"
                >
                  <Filter className="w-4 h-4" />
                  ফিল্টার
                  {hasActiveFilters && (
                    <Badge variant="destructive" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                      !
                    </Badge>
                  )}
                </Button>
                
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
                    <X className="w-4 h-4" />
                    রিসেট
                  </Button>
                )}
                
                <Dialog open={questionDialogOpen} onOpenChange={(open) => { setQuestionDialogOpen(open); if (!open) resetQuestionForm(); }}>
                  <DialogTrigger asChild>
                    <Button className="bg-gradient-primary hover:opacity-90">
                      <Plus className="w-4 h-4 mr-2" />
                      নতুন প্রশ্ন
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>{editingQuestion ? "প্রশ্ন সম্পাদনা" : "নতুন প্রশ্ন"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      {/* Question Bank Types Multi-select */}
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                          <Library className="w-4 h-4" />
                          Question Bank Types
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {questionBankTypes.map((type) => {
                            const isSelected = selectedQBTypes.includes(type.id);
                            return (
                              <Badge
                                key={type.id}
                                variant={isSelected ? "default" : "outline"}
                                className={`cursor-pointer transition-all ${
                                  isSelected
                                    ? "bg-primary text-primary-foreground"
                                    : "hover:bg-muted"
                                }`}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedQBTypes(selectedQBTypes.filter(id => id !== type.id));
                                  } else {
                                    setSelectedQBTypes([...selectedQBTypes, type.id]);
                                  }
                                }}
                              >
                                {type.name}
                              </Badge>
                            );
                          })}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          একাধিক টাইপ সিলেক্ট করা যাবে - এই প্রশ্ন সব সিলেক্ট করা টাইপে দেখাবে
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>সাবজেক্ট</Label>
                          <Select value={qSubjectId || "none"} onValueChange={(val) => setQSubjectId(val === "none" ? "" : val)}>
                            <SelectTrigger><SelectValue placeholder="সিলেক্ট করুন" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">কোনো সাবজেক্ট নেই</SelectItem>
                              {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>পেপার</Label>
                          <Select value={qPaperId || "none"} onValueChange={(val) => setQPaperId(val === "none" ? "" : val)}>
                            <SelectTrigger><SelectValue placeholder="সিলেক্ট করুন" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">কোনো পেপার নেই</SelectItem>
                              {papers.filter((p) => p.subject_id === qSubjectId).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>ইউনিট</Label>
                          <Select value={qUnitId || "none"} onValueChange={(val) => setQUnitId(val === "none" ? "" : val)}>
                            <SelectTrigger><SelectValue placeholder="সিলেক্ট করুন" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">কোনো ইউনিট নেই</SelectItem>
                              {units.filter((u) => u.paper_id === qPaperId).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>প্রশ্ন *</Label>
                        <Textarea value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="প্রশ্ন লিখুন..." rows={3} />
                      </div>

                      <div className="space-y-2">
                        <Label>অপশনসমূহ (সঠিক উত্তর সিলেক্ট করুন)</Label>
                        <div className="space-y-2">
                          {(["a", "b", "c", "d"] as const).map((key) => {
                            const optionValue = key === "a" ? optionA : key === "b" ? optionB : key === "c" ? optionC : optionD;
                            const setOptionValue = key === "a" ? setOptionA : key === "b" ? setOptionB : key === "c" ? setOptionC : setOptionD;
                            const isCorrect = correctAnswer === key;
                            return (
                              <div 
                                key={key} 
                                className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                                  isCorrect 
                                    ? "border-green-500 bg-green-500/10" 
                                    : "border-border hover:border-muted-foreground"
                                }`}
                                onClick={() => setCorrectAnswer(key)}
                              >
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                  isCorrect 
                                    ? "bg-green-500 text-white" 
                                    : "bg-muted"
                                }`}>
                                  {key.toUpperCase()}
                                </div>
                                <Input 
                                  value={optionValue} 
                                  onChange={(e) => setOptionValue(e.target.value)} 
                                  placeholder={`অপশন ${key.toUpperCase()}`}
                                  className="flex-1 border-0 bg-transparent focus-visible:ring-0"
                                  onClick={(e) => e.stopPropagation()}
                                />
                                {isCorrect && (
                                  <Badge variant="secondary" className="bg-green-500/20 text-green-600">সঠিক</Badge>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>কঠিনতা</Label>
                        <Select value={difficulty} onValueChange={setDifficulty}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="easy">সহজ</SelectItem>
                            <SelectItem value="medium">মাঝারি</SelectItem>
                            <SelectItem value="hard">কঠিন</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>ব্যাখ্যা</Label>
                        <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="উত্তরের ব্যাখ্যা..." rows={2} />
                      </div>

                      <div className="space-y-2">
                        <Label>ছবির URL (ঐচ্ছিক)</Label>
                        <Input 
                          value={qImageUrl} 
                          onChange={(e) => setQImageUrl(e.target.value)} 
                          placeholder="https://example.com/image.jpg"
                        />
                        {qImageUrl && (
                          <div className="mt-2">
                            <img 
                              src={qImageUrl} 
                              alt="Preview" 
                              className="max-w-full h-auto rounded-lg border"
                              style={{ maxHeight: '150px' }}
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Duplicate Warning */}
                      {(duplicateWarning || checkingDuplicate) && (
                        <div className={`p-3 rounded-lg border ${duplicateWarning ? "bg-yellow-500/10 border-yellow-500/30" : "bg-muted/50"}`}>
                          {checkingDuplicate ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <LoadingSpinner size="sm" />
                              <span>ডুপ্লিকেট চেক করা হচ্ছে...</span>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
                                <AlertTriangle className="w-4 h-4" />
                                <span className="text-sm font-medium">সম্ভাব্য ডুপ্লিকেট প্রশ্ন!</span>
                              </div>
                              <p className="text-xs text-muted-foreground line-clamp-2">{duplicateWarning}</p>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Switch checked={isLatex} onCheckedChange={setIsLatex} />
                        <Label>LaTeX/গণিত ফর্ম্যাট</Label>
                      </div>

                      <div className="flex gap-2 justify-end">
                        <Button variant="outline" onClick={() => setQuestionDialogOpen(false)}>বাতিল</Button>
                        <Button onClick={saveQuestion} disabled={saving} className="bg-gradient-primary">
                          {saving ? <LoadingSpinner size="sm" /> : "সংরক্ষণ"}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            {/* Expandable Filter Panel */}
            {showFilters && (
              <Card className="border-dashed">
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                    {/* Subject Filter - filtered by QB Type */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">সাবজেক্ট</Label>
                      <Select value={filterSubject || "all"} onValueChange={(val) => { setFilterSubject(val === "all" ? "" : val); setFilterPaper(""); setFilterUnit(""); }}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব সাবজেক্ট</SelectItem>
                          {subjects
                            .filter((s) => !filterQBType || s.question_bank_type_id === filterQBType)
                            .map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Paper Filter */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">পেপার</Label>
                      <Select value={filterPaper || "all"} onValueChange={(val) => { setFilterPaper(val === "all" ? "" : val); setFilterUnit(""); }} disabled={!filterSubject}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব পেপার</SelectItem>
                          {papers.filter((p) => p.subject_id === filterSubject).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Unit Filter */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">ইউনিট</Label>
                      <Select value={filterUnit || "all"} onValueChange={(val) => setFilterUnit(val === "all" ? "" : val)} disabled={!filterPaper}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব ইউনিট</SelectItem>
                          {units.filter((u) => u.paper_id === filterPaper).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Difficulty Filter */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">কঠিনতা</Label>
                      <Select value={filterDifficulty || "all"} onValueChange={(val) => setFilterDifficulty(val === "all" ? "" : val)}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব লেভেল</SelectItem>
                          <SelectItem value="easy">সহজ</SelectItem>
                          <SelectItem value="medium">মাঝারি</SelectItem>
                          <SelectItem value="hard">কঠিন</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* LaTeX Filter */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">LaTeX</Label>
                      <Select value={filterLatex} onValueChange={(val) => setFilterLatex(val as "all" | "yes" | "no")}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব</SelectItem>
                          <SelectItem value="yes">শুধু LaTeX</SelectItem>
                          <SelectItem value="no">LaTeX ছাড়া</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* QB Type Filter */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground">QB Type</Label>
                      <Select value={filterQBType || "all"} onValueChange={(val) => { setFilterQBType(val === "all" ? "" : val); setFilterSubject(""); setFilterPaper(""); setFilterUnit(""); }}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="সব" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">সব টাইপ</SelectItem>
                          {questionBankTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results Count */}
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <p>
                {hasActiveFilters ? (
                  <>
                    ফিল্টার: <span className="font-medium text-foreground">{filteredTotalCount}</span> টি প্রশ্ন পাওয়া গেছে 
                    {questions.length < filteredTotalCount && <span className="text-muted-foreground"> ({questions.length} টি লোড হয়েছে)</span>}
                    <span className="text-muted-foreground ml-2">• সর্বমোট: {totalCount} টি</span>
                  </>
                ) : (
                  <>
                    সর্বমোট: <span className="font-medium text-foreground">{totalCount}</span> টি প্রশ্ন
                    {questions.length < totalCount && <span className="text-muted-foreground"> ({questions.length} টি লোড হয়েছে)</span>}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {questions.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">কোনো প্রশ্ন পাওয়া যায়নি</p>
                  <p className="text-sm mt-1">
                    {hasActiveFilters ? "ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন" : "নতুন প্রশ্ন যোগ করুন"}
                  </p>
                </CardContent>
              </Card>
            ) : (
              questions.map((q) => (
                <Card key={q.id}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex-1">
                        <div className="flex flex-wrap gap-2 mb-2">
                          <Badge variant="secondary">{getSubjectName(q.subject_id)}</Badge>
                          {q.paper_id && <Badge variant="outline" className="text-xs">{getPaperName(q.paper_id)}</Badge>}
                          {q.unit_id && <Badge variant="outline" className="text-xs bg-muted">{getUnitName(q.unit_id)}</Badge>}
                          <Badge variant={q.difficulty === "easy" ? "default" : q.difficulty === "hard" ? "destructive" : "secondary"}>
                            {q.difficulty === "easy" ? "সহজ" : q.difficulty === "medium" ? "মাঝারি" : "কঠিন"}
                          </Badge>
                          {q.is_latex && <Badge className="bg-purple-500">LaTeX</Badge>}
                        </div>
                        <div className="font-medium mb-2">
                          <MathText text={q.question_text} />
                        </div>
                        {/* Question Image */}
                        {q.image_url && (
                          <div className="mb-2">
                            <img 
                              src={q.image_url} 
                              alt="Question" 
                              className="max-w-full h-auto rounded-lg border"
                              style={{ maxHeight: '200px' }}
                            />
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {(["a", "b", "c", "d"] as const).map((key) => {
                            const opts = getOptionsFromQuestion(q.options);
                            const optValue = opts[key];
                            const isCorrect = q.correct_answer.toLowerCase() === key;
                            return (
                              <div 
                                key={key} 
                                className={`p-2 rounded flex items-center gap-2 ${
                                  isCorrect 
                                    ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/30" 
                                    : "bg-muted"
                                }`}
                              >
                                <span className="font-bold uppercase">{key}.</span>
                                <span><MathText text={optValue} /></span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditQuestion(q)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteQuestion(q.id)}><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Load More Button */}
          {hasMore && questions.length < filteredTotalCount && (
            <div className="flex flex-col items-center gap-3 mt-8">
              <p className="text-sm text-muted-foreground">
                {questions.length} / {filteredTotalCount} টি প্রশ্ন দেখাচ্ছে
              </p>
              <Button 
                onClick={loadMoreQuestions} 
                disabled={loadingMore}
                variant="outline"
                size="lg"
                className="min-w-[200px]"
              >
                {loadingMore ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    লোড হচ্ছে...
                  </>
                ) : (
                  <>
                    আরো লোড করুন ({Math.min(QUESTIONS_PER_PAGE, filteredTotalCount - questions.length)}টি)
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Show total when all loaded */}
          {!hasMore && questions.length > 0 && (
            <p className="text-center text-sm text-muted-foreground mt-6">
              সব {questions.length}টি প্রশ্ন দেখাচ্ছে
            </p>
          )}
        </TabsContent>

        {/* Structure Tab */}
        <TabsContent value="structure">
          {/* Edit Dialogs */}
          <Dialog open={editSubjectDialogOpen} onOpenChange={(open) => { setEditSubjectDialogOpen(open); if (!open) { setEditingSubject(null); setEditSubjectName(""); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>সাবজেক্ট এডিট করুন</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <Input value={editSubjectName} onChange={(e) => setEditSubjectName(e.target.value)} placeholder="সাবজেক্টের নাম" />
                <Button onClick={updateSubject} disabled={saving || !editSubjectName.trim()} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "আপডেট করুন"}</Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={editPaperDialogOpen} onOpenChange={(open) => { setEditPaperDialogOpen(open); if (!open) { setEditingPaper(null); setEditPaperName(""); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>পেপার এডিট করুন</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <Input value={editPaperName} onChange={(e) => setEditPaperName(e.target.value)} placeholder="পেপারের নাম" />
                <Button onClick={updatePaper} disabled={saving || !editPaperName.trim()} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "আপডেট করুন"}</Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={editUnitDialogOpen} onOpenChange={(open) => { setEditUnitDialogOpen(open); if (!open) { setEditingUnit(null); setEditUnitName(""); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>ইউনিট এডিট করুন</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <Input value={editUnitName} onChange={(e) => setEditUnitName(e.target.value)} placeholder="ইউনিটের নাম" />
                <Button onClick={updateUnit} disabled={saving || !editUnitName.trim()} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "আপডেট করুন"}</Button>
              </div>
            </DialogContent>
          </Dialog>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Subjects */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2"><BookOpen className="w-5 h-5" /> সাবজেক্ট</CardTitle>
                <Dialog open={subjectDialogOpen} onOpenChange={setSubjectDialogOpen}>
                  <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4" /></Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>নতুন সাবজেক্ট</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                      <Input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="সাবজেক্টের নাম" />
                      <Button onClick={createSubject} disabled={saving || !subjectName.trim()} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "তৈরি করুন"}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {subjects.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-2 rounded bg-muted/50 group">
                      <span>{s.name}</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEditSubject(s)} className="opacity-50 group-hover:opacity-100"><Pencil className="w-4 h-4" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteSubject(s.id)} className="opacity-50 group-hover:opacity-100 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Papers */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2"><FolderOpen className="w-5 h-5" /> পেপার</CardTitle>
                <Dialog open={paperDialogOpen} onOpenChange={setPaperDialogOpen}>
                  <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4" /></Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>নতুন পেপার</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                      <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
                        <SelectTrigger><SelectValue placeholder="সাবজেক্ট সিলেক্ট করুন" /></SelectTrigger>
                        <SelectContent>
                          {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Input value={paperName} onChange={(e) => setPaperName(e.target.value)} placeholder="পেপারের নাম" />
                      <Button onClick={createPaper} disabled={saving || !paperName.trim() || !selectedSubjectId} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "তৈরি করুন"}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible>
                  {subjects.map((s) => (
                    <AccordionItem key={s.id} value={s.id}>
                      <AccordionTrigger className="text-sm">{s.name}</AccordionTrigger>
                      <AccordionContent>
                        {papers.filter((p) => p.subject_id === s.id).length === 0 ? (
                          <p className="text-xs text-muted-foreground p-2">কোনো পেপার নেই</p>
                        ) : (
                          papers.filter((p) => p.subject_id === s.id).map((p) => (
                            <div key={p.id} className="flex items-center justify-between p-2 text-sm rounded hover:bg-muted/50 group">
                              <span>{p.name}</span>
                              <div className="flex gap-1">
                                <Button size="sm" variant="ghost" onClick={() => openEditPaper(p)} className="opacity-50 group-hover:opacity-100"><Pencil className="w-4 h-4" /></Button>
                                <Button size="sm" variant="ghost" onClick={() => deletePaper(p.id)} className="opacity-50 group-hover:opacity-100 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                              </div>
                            </div>
                          ))
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>

            {/* Units */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2"><Layers className="w-5 h-5" /> ইউনিট</CardTitle>
                <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
                  <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4" /></Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>নতুন ইউনিট</DialogTitle></DialogHeader>
                    <div className="space-y-4">
                      <Select value={selectedPaperId} onValueChange={setSelectedPaperId}>
                        <SelectTrigger><SelectValue placeholder="পেপার সিলেক্ট করুন" /></SelectTrigger>
                        <SelectContent>
                          {subjects.map((s) => {
                            const subjectPapers = papers.filter(p => p.subject_id === s.id);
                            if (subjectPapers.length === 0) return null;
                            return (
                              <div key={s.id}>
                                <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50">{s.name}</div>
                                {subjectPapers.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                ))}
                              </div>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      <Input value={unitName} onChange={(e) => setUnitName(e.target.value)} placeholder="ইউনিটের নাম" />
                      <Button onClick={createUnit} disabled={saving || !unitName.trim() || !selectedPaperId} className="w-full">{saving ? <LoadingSpinner size="sm" /> : "তৈরি করুন"}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible>
                  {subjects.map((s, sIndex) => {
                    const subjectPapers = papers.filter((p) => p.subject_id === s.id);
                    if (subjectPapers.length === 0) return null;
                    return (
                      <div key={s.id}>
                        {sIndex > 0 && <div className="border-t border-dashed my-3" />}
                        <div className="text-xs font-medium text-muted-foreground mb-2 px-1">{s.name}</div>
                        {subjectPapers.map((p) => (
                          <AccordionItem key={p.id} value={p.id}>
                            <AccordionTrigger className="text-sm">
                              <div className="flex flex-col items-start">
                                <span>{p.name}</span>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent>
                              {units.filter((u) => u.paper_id === p.id).length === 0 ? (
                                <p className="text-xs text-muted-foreground p-2">কোনো ইউনিট নেই</p>
                              ) : (
                                units.filter((u) => u.paper_id === p.id).map((u) => (
                                  <div key={u.id} className="flex items-center justify-between p-2 text-sm rounded hover:bg-muted/50 group">
                                    <span>{u.name}</span>
                                    <div className="flex gap-1">
                                      <Button size="sm" variant="ghost" onClick={() => openEditUnit(u)} className="opacity-50 group-hover:opacity-100"><Pencil className="w-4 h-4" /></Button>
                                      <Button size="sm" variant="ghost" onClick={() => deleteUnit(u.id)} className="opacity-50 group-hover:opacity-100 hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </AccordionContent>
                          </AccordionItem>
                        ))}
                      </div>
                    );
                  })}
                </Accordion>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </AdminLayout>
  );
};

export default AdminQuestions;
