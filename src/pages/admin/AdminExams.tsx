import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllQuestionIdsByType } from "@/lib/supabaseHelpers";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ClipboardList, Clock, Search, HelpCircle, X, CheckCircle, CheckSquare } from "lucide-react";
import MathText from "@/components/MathText";
import TestExamConfigSection from "@/components/admin/TestExamConfigSection";

interface Course {
  id: string;
  name: string;
  slug: string;
}

interface Question {
  id: string;
  question_text: string;
  subject_id: string | null;
  paper_id: string | null;
  unit_id: string | null;
  difficulty: string | null;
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
}

interface Unit {
  id: string;
  name: string;
  paper_id: string;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

interface Exam {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  exam_type: string;
  duration_minutes: number;
  total_marks: number;
  pass_marks: number;
  negative_marking: number;
  start_time: string | null;
  end_time: string | null;
  is_active: boolean;
  show_leaderboard: boolean;
  merit_public: boolean;
  course_id: string;
  courses: { name: string } | null;
}

const AdminExams = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [questionBankTypes, setQuestionBankTypes] = useState<QuestionBankType[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedExamForQuestions, setSelectedExamForQuestions] = useState<string | null>(null);
  const [examQuestionIds, setExamQuestionIds] = useState<string[]>([]);
  
  // Question filter states
  const [filterSubjectId, setFilterSubjectId] = useState<string>("");
  const [filterPaperId, setFilterPaperId] = useState<string>("");
  const [filterUnitId, setFilterUnitId] = useState<string>("");
  const [filterQBTypeId, setFilterQBTypeId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState(""); // Primary course for exams table
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]); // Multiple courses
  const [examType, setExamType] = useState("practice");
  const [examFormat, setExamFormat] = useState("quiz");
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [totalMarks, setTotalMarks] = useState("100");
  const [passMarks, setPassMarks] = useState("40");
  const [negativeMarking, setNegativeMarking] = useState("0");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [meritPublic, setMeritPublic] = useState(false);

  // Fetch all questions bypassing 1000 row limit
  const fetchAllQuestions = async (): Promise<Question[]> => {
    const allQuestions: Question[] = [];
    let from = 0;
    const batchSize = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error } = await supabase
        .from("questions")
        .select("id, question_text, subject_id, paper_id, unit_id, difficulty")
        .order("created_at", { ascending: false })
        .range(from, from + batchSize - 1);

      if (error) {
        console.error("Error fetching questions:", error);
        break;
      }

      if (data && data.length > 0) {
        allQuestions.push(...data);
        from += batchSize;
        hasMore = data.length === batchSize;
      } else {
        hasMore = false;
      }
    }

    return allQuestions;
  };

  const fetchData = async () => {
    const [coursesRes, examsRes, subjectsRes, papersRes, unitsRes, qbTypesRes] = await Promise.all([
      supabase.from("courses").select("id, name, slug").order("name"),
      supabase.from("exams").select("*, courses(name)").order("created_at", { ascending: false }),
      supabase.from("subjects").select("id, name, question_bank_type_id").order("name"),
      supabase.from("papers").select("id, name, subject_id").order("name"),
      supabase.from("units").select("id, name, paper_id").order("name"),
      supabase.from("question_bank_types").select("id, name, slug").eq("is_active", true).order("display_order"),
    ]);

    // Fetch all questions separately (bypasses 1000 limit)
    const allQuestions = await fetchAllQuestions();

    if (coursesRes.data) setCourses(coursesRes.data);
    setQuestions(allQuestions);
    if (examsRes.data) setExams(examsRes.data as unknown as Exam[]);
    if (subjectsRes.data) setSubjects(subjectsRes.data);
    if (papersRes.data) setPapers(papersRes.data);
    if (unitsRes.data) setUnits(unitsRes.data);
    if (qbTypesRes.data) setQuestionBankTypes(qbTypesRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // QB Type filtered question IDs
  const [qbTypeQuestionIds, setQbTypeQuestionIds] = useState<string[] | null>(null);

  // Fetch ALL question IDs for selected QB Type (bypasses 1000 limit)
  useEffect(() => {
    const fetchQBTypeQuestions = async () => {
      if (!filterQBTypeId) {
        setQbTypeQuestionIds(null);
        return;
      }
      
      // Use helper function to bypass 1000 row limit
      const allIds = await fetchAllQuestionIdsByType(filterQBTypeId);
      setQbTypeQuestionIds(allIds);
    };
    
    fetchQBTypeQuestions();
  }, [filterQBTypeId]);

  const filteredQuestions = questions.filter((q) => {
    // QB Type filter (via junction table IDs)
    if (qbTypeQuestionIds !== null && !qbTypeQuestionIds.includes(q.id)) return false;
    // Subject filter
    if (filterSubjectId && q.subject_id !== filterSubjectId) return false;
    // Paper filter
    if (filterPaperId && q.paper_id !== filterPaperId) return false;
    // Unit filter
    if (filterUnitId && q.unit_id !== filterUnitId) return false;
    // Search filter
    if (searchQuery && !q.question_text.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const getSubjectName = (subjectId: string | null) => {
    return subjects.find((s) => s.id === subjectId)?.name || "অন্যান্য";
  };

  const getPaperName = (paperId: string | null) => {
    return papers.find((p) => p.id === paperId)?.name || "";
  };

  const getUnitName = (unitId: string | null) => {
    return units.find((u) => u.id === unitId)?.name || "";
  };

  const clearQuestionFilters = () => {
    setFilterSubjectId("");
    setFilterPaperId("");
    setFilterUnitId("");
    setFilterQBTypeId("");
    setSearchQuery("");
  };

  const hasActiveFilters = filterSubjectId || filterPaperId || filterUnitId || filterQBTypeId || searchQuery;

  const resetForm = () => {
    setName("");
    setSlug("");
    setDescription("");
    setCourseId("");
    setSelectedCourseIds([]);
    setExamType("practice");
    setExamFormat("quiz");
    setDurationMinutes("60");
    setTotalMarks("100");
    setPassMarks("40");
    setNegativeMarking("0");
    setStartTime("");
    setEndTime("");
    setIsActive(true);
    setMeritPublic(false);
    setEditingExam(null);
  };

  const openEditDialog = async (exam: Exam) => {
    setEditingExam(exam);
    setName(exam.name);
    setSlug(exam.slug);
    setDescription(exam.description || "");
    setCourseId(exam.course_id);
    setExamType(exam.exam_type);
    setExamFormat((exam as any).exam_format || "quiz");
    setDurationMinutes(exam.duration_minutes.toString());
    setTotalMarks(exam.total_marks.toString());
    setPassMarks(exam.pass_marks.toString());
    setNegativeMarking(exam.negative_marking.toString());
    setStartTime(exam.start_time ? exam.start_time.slice(0, 16) : "");
    setEndTime(exam.end_time ? exam.end_time.slice(0, 16) : "");
    setIsActive(exam.is_active);
    setMeritPublic(exam.merit_public || false);
    
    // Fetch linked courses
    const { data: linkedCourses } = await supabase
      .from("exam_courses")
      .select("course_id")
      .eq("exam_id", exam.id);
    
    setSelectedCourseIds(linkedCourses?.map(lc => lc.course_id) || [exam.course_id]);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Use first selected course as primary, or require at least one
    const primaryCourseId = selectedCourseIds.length > 0 ? selectedCourseIds[0] : courseId;
    
    if (!primaryCourseId && selectedCourseIds.length === 0) {
      toast.error("অন্তত একটি কোর্স সিলেক্ট করুন");
      return;
    }

    setSaving(true);

    const examData = {
      name,
      slug: slug || name.toLowerCase().replace(/\s+/g, "-"),
      description: description || null,
      course_id: primaryCourseId, // Keep primary course in exams table for backward compatibility
      exam_type: examType as "live" | "practice" | "test",
      exam_format: examFormat,
      duration_minutes: parseInt(durationMinutes) || 60,
      total_marks: parseInt(totalMarks) || 100,
      pass_marks: parseInt(passMarks) || 40,
      negative_marking: parseFloat(negativeMarking) || 0,
      start_time: startTime ? new Date(startTime).toISOString() : null,
      end_time: endTime ? new Date(endTime).toISOString() : null,
      is_active: isActive,
      show_leaderboard: true, // Always true since we now auto-show after exam ends
      merit_public: meritPublic,
    };

    let examId = editingExam?.id;

    if (editingExam) {
      const { error } = await supabase.from("exams").update(examData).eq("id", editingExam.id);
      if (error) {
        toast.error("পরীক্ষা আপডেট করতে সমস্যা হয়েছে");
        setSaving(false);
        return;
      }
    } else {
      const { data, error } = await supabase.from("exams").insert(examData).select("id").single();
      if (error || !data) {
        toast.error("পরীক্ষা তৈরি করতে সমস্যা হয়েছে");
        setSaving(false);
        return;
      }
      examId = data.id;
    }

    // Update exam_courses junction table
    if (examId && selectedCourseIds.length > 0) {
      // Delete existing course links
      await supabase.from("exam_courses").delete().eq("exam_id", examId);
      
      // Insert new course links
      const courseLinks = selectedCourseIds.map(cId => ({
        exam_id: examId,
        course_id: cId,
      }));
      
      await supabase.from("exam_courses").insert(courseLinks);
    }

    toast.success(editingExam ? "পরীক্ষা আপডেট হয়েছে" : "পরীক্ষা তৈরি হয়েছে");
    setDialogOpen(false);
    resetForm();
    fetchData();
    setSaving(false);
  };

  const deleteExam = async (id: string) => {
    if (!confirm("এই পরীক্ষা মুছতে চান?")) return;
    const { error } = await supabase.from("exams").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else {
      toast.success("পরীক্ষা মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  const openQuestionSelector = async (examId: string) => {
    setSelectedExamForQuestions(examId);
    const { data } = await supabase.from("exam_questions").select("question_id").eq("exam_id", examId);
    setExamQuestionIds(data?.map((eq) => eq.question_id) || []);
    setQuestionDialogOpen(true);
  };

  const toggleQuestionInExam = (questionId: string) => {
    setExamQuestionIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  };

  const saveExamQuestions = async () => {
    if (!selectedExamForQuestions) return;
    setSaving(true);

    // Delete existing and insert new
    await supabase.from("exam_questions").delete().eq("exam_id", selectedExamForQuestions);

    if (examQuestionIds.length > 0) {
      const insertData = examQuestionIds.map((qId, index) => ({
        exam_id: selectedExamForQuestions,
        question_id: qId,
        question_order: index,
        marks: 1,
      }));

      const { error } = await supabase.from("exam_questions").insert(insertData);
      if (error) {
        toast.error("প্রশ্ন যোগ করতে সমস্যা হয়েছে");
      } else {
        toast.success(`${examQuestionIds.length} টি প্রশ্ন যোগ হয়েছে`);
      }
    }

    setQuestionDialogOpen(false);
    setSaving(false);
  };

  const getExamTypeBadge = (type: string) => {
    switch (type) {
      case "live":
        return <Badge className="bg-destructive">লাইভ</Badge>;
      case "practice":
        return <Badge variant="secondary">প্র্যাক্টিস</Badge>;
      default:
        return <Badge variant="outline">টেস্ট</Badge>;
    }
  };

  return (
    <AdminLayout title="পরীক্ষা ম্যানেজমেন্ট" description="পরীক্ষা তৈরি এবং প্রশ্ন যোগ করুন">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">মোট {exams.length} টি পরীক্ষা</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              নতুন পরীক্ষা
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingExam ? "পরীক্ষা সম্পাদনা" : "নতুন পরীক্ষা"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>পরীক্ষার নাম *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="মডেল টেস্ট ১" required />
                </div>
                <div className="space-y-2">
                  <Label>স্লাগ</Label>
                  <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="model-test-1" />
                </div>
              </div>

              {/* Multi-course selection */}
              <div className="space-y-2">
                <Label>কোর্স সমূহ * (একাধিক সিলেক্ট করতে পারেন)</Label>
                <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                  {courses.map((c) => (
                    <div key={c.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`course-${c.id}`}
                        checked={selectedCourseIds.includes(c.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedCourseIds(prev => [...prev, c.id]);
                            if (!courseId) setCourseId(c.id);
                          } else {
                            setSelectedCourseIds(prev => prev.filter(id => id !== c.id));
                            if (courseId === c.id) {
                              const remaining = selectedCourseIds.filter(id => id !== c.id);
                              setCourseId(remaining[0] || "");
                            }
                          }
                        }}
                      />
                      <Label htmlFor={`course-${c.id}`} className="cursor-pointer">{c.name}</Label>
                    </div>
                  ))}
                </div>
                {selectedCourseIds.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {selectedCourseIds.length} টি কোর্স সিলেক্ট করা হয়েছে
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>পরীক্ষার ধরন *</Label>
                  <Select value={examType} onValueChange={setExamType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="live">লাইভ</SelectItem>
                      <SelectItem value="practice">প্র্যাক্টিস</SelectItem>
                      <SelectItem value="test">টেস্ট</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>প্রশ্ন ফরম্যাট *</Label>
                  <Select value={examFormat} onValueChange={setExamFormat}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quiz">কুইজ (একটি করে প্রশ্ন)</SelectItem>
                      <SelectItem value="exam">এক্সাম (সব প্রশ্ন একসাথে)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>বিবরণ</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="পরীক্ষার বিবরণ..." rows={2} />
              </div>

              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>সময় (মিনিট)</Label>
                  <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>মোট মার্কস</Label>
                  <Input type="number" value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>পাস মার্কস</Label>
                  <Input type="number" value={passMarks} onChange={(e) => setPassMarks(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>নেগেটিভ মার্কিং</Label>
                  <Input type="number" step="0.01" value={negativeMarking} onChange={(e) => setNegativeMarking(e.target.value)} />
                </div>
              </div>

              {(examType === "live" || examType === "test") && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>শুরুর সময়</Label>
                    <DateTimePicker 
                      value={startTime} 
                      onChange={setStartTime}
                      placeholder="শুরুর সময় নির্বাচন"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>শেষের সময়</Label>
                    <DateTimePicker 
                      value={endTime} 
                      onChange={setEndTime}
                      placeholder="শেষের সময় নির্বাচন"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-4 md:gap-6">
                <div className="flex items-center gap-2">
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                  <Label>সক্রিয়</Label>
                </div>
                {(examType === "live" || examType === "test") && (
                  <div className="flex items-center gap-2">
                    <Switch checked={meritPublic} onCheckedChange={setMeritPublic} />
                    <Label className="flex items-center gap-1">
                      মেরিট পাবলিক করুন
                      <span className="group relative">
                        <HelpCircle className="w-3.5 h-3.5 text-muted-foreground cursor-help" />
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 p-2 bg-popover border rounded-md shadow-lg text-xs hidden group-hover:block z-50">
                          পরীক্ষা শেষ হলে স্বয়ংক্রিয়ভাবে মেরিট দেখাবে। এটি ON করলে পরীক্ষা শেষ হওয়ার আগেই মেরিট দেখাতে পারবেন।
                        </span>
                      </span>
                    </Label>
                  </div>
                )}
              </div>

              {/* Test Exam Subject Configuration */}
              {examType === "test" && editingExam && (
                <TestExamConfigSection
                  examId={editingExam.id}
                  subjects={subjects}
                  totalMarks={parseInt(totalMarks) || 100}
                />
              )}

              {examType === "test" && !editingExam && (
                <div className="p-4 rounded-lg bg-muted/50 border border-dashed">
                  <p className="text-sm text-muted-foreground text-center">
                    ⚠️ টেস্ট পরীক্ষার সাবজেক্ট কনফিগারেশন করতে প্রথমে পরীক্ষা তৈরি করুন, তারপর সম্পাদনা করুন
                  </p>
                </div>
              )}

              {/* Negative Marking Info */}
              {parseFloat(negativeMarking) > 0 && (
                <div className="p-3 rounded-lg bg-warning/10 border border-warning/30">
                  <p className="text-sm text-warning-foreground">
                    ⚠️ নেগেটিভ মার্কিং সক্রিয়: প্রতি ভুল উত্তরে {negativeMarking} মার্কস কাটা হবে। স্কিপ করা প্রশ্নে কোনো মার্কস কাটা হবে না।
                  </p>
                </div>
              )}

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>বাতিল</Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : editingExam ? "আপডেট" : "তৈরি"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
      ) : exams.length === 0 ? (
        <Card><CardContent className="py-12 text-center"><ClipboardList className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><p className="text-muted-foreground">কোনো পরীক্ষা নেই</p></CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>পরীক্ষা</TableHead>
                  <TableHead>কোর্স</TableHead>
                  <TableHead>ধরন</TableHead>
                  <TableHead>সময়</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                  <TableHead>মেরিট</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{exam.name}</p>
                        <p className="text-xs text-muted-foreground">{exam.total_marks} মার্কস</p>
                      </div>
                    </TableCell>
                    <TableCell>{exam.courses?.name}</TableCell>
                    <TableCell>{getExamTypeBadge(exam.exam_type)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-4 h-4" />
                        {exam.duration_minutes} মিনিট
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch checked={exam.is_active} onCheckedChange={async () => {
                        await supabase.from("exams").update({ is_active: !exam.is_active }).eq("id", exam.id);
                        fetchData();
                      }} />
                    </TableCell>
                    <TableCell>
                      {exam.exam_type === "live" && (
                        <Button
                          size="sm"
                          variant={(exam as any).merit_public ? "default" : "outline"}
                          onClick={async () => {
                            await supabase.from("exams").update({ merit_public: !(exam as any).merit_public }).eq("id", exam.id);
                            toast.success((exam as any).merit_public ? "মেরিট লুকানো হয়েছে" : "মেরিট পাবলিক হয়েছে");
                            fetchData();
                          }}
                          className={(exam as any).merit_public ? "bg-gradient-primary" : ""}
                        >
                          {(exam as any).merit_public ? "পাবলিক ✓" : "পাবলিক করুন"}
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {/* Only show question selector for live/practice exams - test type uses TestExamConfig */}
                        {exam.exam_type !== "test" && (
                          <Button size="sm" variant="outline" onClick={() => openQuestionSelector(exam.id)}>প্রশ্ন</Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(exam)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteExam(exam.id)}><Trash2 className="w-4 h-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Question Selector Dialog */}
      <Dialog open={questionDialogOpen} onOpenChange={(open) => { 
        setQuestionDialogOpen(open);
        if (!open) {
          clearQuestionFilters();
        }
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>প্রশ্ন নির্বাচন করুন ({examQuestionIds.length} টি নির্বাচিত)</DialogTitle>
          </DialogHeader>
          
          {/* Filters */}
          <div className="space-y-3 mb-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="প্রশ্ন অনুসন্ধান করুন..."
                className="pl-10"
              />
            </div>

            {/* Hierarchical Filters: QB Type + Subject > Paper > Unit */}
            <div className="grid grid-cols-4 gap-3">
              {/* QB Type */}
              <Select 
                value={filterQBTypeId || "all"} 
                onValueChange={(val) => { setFilterQBTypeId(val === "all" ? "" : val); setFilterSubjectId(""); setFilterPaperId(""); setFilterUnitId(""); }}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="QB Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">সব টাইপ</SelectItem>
                  {questionBankTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Subject */}
              <Select 
                value={filterSubjectId || "all"} 
                onValueChange={(val) => { 
                  setFilterSubjectId(val === "all" ? "" : val); 
                  setFilterPaperId(""); 
                  setFilterUnitId(""); 
                }}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="সাবজেক্ট" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">সব সাবজেক্ট</SelectItem>
                  {subjects
                    .filter((s) => !filterQBTypeId || s.question_bank_type_id === filterQBTypeId)
                    .map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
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
                disabled={!filterSubjectId}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="পেপার" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">সব পেপার</SelectItem>
                  {papers.filter((p) => p.subject_id === filterSubjectId).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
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
                  {units.filter((u) => u.paper_id === filterPaperId).map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 flex-wrap items-center">
              {/* Select All Filtered */}
              <Button 
                size="sm" 
                variant={filteredQuestions.length > 0 && filteredQuestions.every(q => examQuestionIds.includes(q.id)) ? "secondary" : "default"}
                onClick={() => {
                  const filteredIds = filteredQuestions.map(q => q.id);
                  const newIds = filteredIds.filter(id => !examQuestionIds.includes(id));
                  setExamQuestionIds([...examQuestionIds, ...newIds]);
                  toast.success(`${newIds.length} টি প্রশ্ন সিলেক্ট হয়েছে`);
                }}
                disabled={filteredQuestions.length === 0 || filteredQuestions.every(q => examQuestionIds.includes(q.id))}
                className={filteredQuestions.length > 0 && !filteredQuestions.every(q => examQuestionIds.includes(q.id)) ? "bg-green-600 hover:bg-green-700" : ""}
              >
                <CheckSquare className="w-4 h-4 mr-1" />
                সব সিলেক্ট ({filteredQuestions.length})
              </Button>

              {/* Clear Selection */}
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => {
                  setExamQuestionIds([]);
                  toast.info("সব প্রশ্ন বাদ দেওয়া হয়েছে");
                }}
                disabled={examQuestionIds.length === 0}
              >
                <X className="w-4 h-4 mr-1" />
                সব বাদ
              </Button>

              {/* Clear filters button */}
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearQuestionFilters} className="gap-1 text-muted-foreground h-7">
                  <X className="w-3 h-3" />
                  ফিল্টার রিসেট
                </Button>
              )}
            </div>
          </div>

          {/* Question List */}
          <div className="space-y-2 overflow-y-auto flex-1 max-h-[50vh]">
            {filteredQuestions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">কোনো প্রশ্ন পাওয়া যায়নি</p>
            ) : (
              filteredQuestions.map((q) => {
                const isSelected = examQuestionIds.includes(q.id);
                return (
                  <div 
                    key={q.id} 
                    onClick={() => toggleQuestionInExam(q.id)}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                      isSelected 
                        ? "border-primary bg-primary/10 ring-1 ring-primary/30" 
                        : "border-border hover:border-primary/50 hover:bg-muted/50"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5 transition-all ${
                      isSelected 
                        ? "bg-primary text-primary-foreground" 
                        : "border-2 border-muted-foreground/40"
                    }`}>
                      {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                    </div>
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <div className="text-sm leading-relaxed break-words" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                        <MathText text={q.question_text} />
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <Badge variant="outline" className="text-xs">{getSubjectName(q.subject_id)}</Badge>
                        {q.paper_id && <Badge variant="secondary" className="text-xs">{getPaperName(q.paper_id)}</Badge>}
                        {q.unit_id && <Badge variant="secondary" className="text-xs bg-muted">{getUnitName(q.unit_id)}</Badge>}
                        <Badge 
                          variant={q.difficulty === "easy" ? "default" : q.difficulty === "hard" ? "destructive" : "secondary"} 
                          className="text-xs"
                        >
                          {q.difficulty === "easy" ? "সহজ" : q.difficulty === "hard" ? "কঠিন" : "মাঝারি"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex gap-2 justify-between pt-4 border-t">
            <p className="text-sm text-muted-foreground">
              {hasActiveFilters ? `ফিল্টার: ${filteredQuestions.length} টি` : `${filteredQuestions.length} টি প্রশ্ন`} | {examQuestionIds.length} টি নির্বাচিত
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setQuestionDialogOpen(false)}>বাতিল</Button>
              <Button onClick={saveExamQuestions} disabled={saving} className="bg-gradient-primary">
                {saving ? <LoadingSpinner size="sm" /> : "সংরক্ষণ"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminExams;
