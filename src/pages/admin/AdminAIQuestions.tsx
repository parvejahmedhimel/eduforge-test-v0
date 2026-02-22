import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Sparkles, Save, CheckCircle2, XCircle, Link2 } from "lucide-react";
import MathText from "@/components/MathText";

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

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

interface GeneratedQuestion {
  question_text: string;
  options: { a: string; b: string; c: string; d: string };
  correct_answer: string;
  explanation: string;
}

const AdminAIQuestions = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [questionBankTypes, setQuestionBankTypes] = useState<QuestionBankType[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Form state
  const [selectedQBTypeId, setSelectedQBTypeId] = useState("");
  const [topic, setTopic] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedPaperId, setSelectedPaperId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [questionCount, setQuestionCount] = useState(10);
  const [autoSave, setAutoSave] = useState(true);
  const [questionStyle, setQuestionStyle] = useState(""); // Free text input now
  const [referenceUrl, setReferenceUrl] = useState("");

  // Generated questions
  const [generatedQuestions, setGeneratedQuestions] = useState<GeneratedQuestion[]>([]);
  const [savedCount, setSavedCount] = useState(0);

  // Get AI config from localStorage
  const getAIConfig = () => {
    try {
      const saved = localStorage.getItem("ai_config");
      if (saved) {
        return JSON.parse(saved) as { gemini_api_key: string; use_custom_key: boolean };
      }
    } catch (e) {}
    return { gemini_api_key: "", use_custom_key: false };
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [subjectsRes, papersRes, unitsRes, qbTypesRes] = await Promise.all([
      supabase.from("subjects").select("*").order("name"),
      supabase.from("papers").select("*").order("name"),
      supabase.from("units").select("*").order("name"),
      supabase.from("question_bank_types").select("id, name, slug").order("display_order", { ascending: true }),
    ]);

    if (subjectsRes.data) setSubjects(subjectsRes.data);
    if (papersRes.data) setPapers(papersRes.data);
    if (unitsRes.data) setUnits(unitsRes.data);
    if (qbTypesRes.data) setQuestionBankTypes(qbTypesRes.data);
    setLoading(false);
  };

  // Filter subjects based on selected QB Type
  const filteredSubjects = selectedQBTypeId 
    ? subjects.filter((s) => s.question_bank_type_id === selectedQBTypeId)
    : [];
  const filteredPapers = selectedSubjectId 
    ? papers.filter((p) => p.subject_id === selectedSubjectId && p.question_bank_type_id === selectedQBTypeId)
    : [];
  const filteredUnits = selectedPaperId 
    ? units.filter((u) => u.paper_id === selectedPaperId && u.question_bank_type_id === selectedQBTypeId)
    : [];
  const selectedSubject = subjects.find(s => s.id === selectedSubjectId);

  // Handle QB Type change - reset dependent selections
  const handleQBTypeChange = (typeId: string) => {
    setSelectedQBTypeId(typeId);
    setSelectedSubjectId("");
    setSelectedPaperId("");
    setSelectedUnitId("");
  };

  const generateQuestions = async () => {
    if (!selectedQBTypeId) {
      toast.error("প্রশ্ন ব্যাংক টাইপ সিলেক্ট করুন");
      return;
    }
    if (!topic.trim()) {
      toast.error("টপিক লিখুন");
      return;
    }
    if (!selectedSubjectId) {
      toast.error("সাবজেক্ট সিলেক্ট করুন");
      return;
    }

    setGenerating(true);
    setGeneratedQuestions([]);
    setSavedCount(0);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please login first");
        return;
      }

      const aiConfig = getAIConfig();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            topic,
            subject_id: selectedSubjectId,
            paper_id: selectedPaperId || undefined,
            unit_id: selectedUnitId || undefined,
            difficulty,
            count: questionCount,
            save_to_db: autoSave,
            custom_api_key: aiConfig.use_custom_key ? aiConfig.gemini_api_key : undefined,
            question_style: questionStyle.trim() || undefined,
            reference_url: referenceUrl.trim() || undefined,
            subject_name: selectedSubject?.name,
            question_bank_type_ids: [selectedQBTypeId],
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 429) {
          toast.error("Rate limit exceeded. অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।");
        } else if (response.status === 402) {
          toast.error("AI credits শেষ। Credits যোগ করুন।");
        } else {
          toast.error(data.error || "প্রশ্ন তৈরি করতে সমস্যা হয়েছে");
        }
        return;
      }

      setGeneratedQuestions(data.questions || []);
      setSavedCount(data.saved_count || 0);

      if (autoSave && data.saved_count > 0) {
        toast.success(`${data.saved_count}টি প্রশ্ন তৈরি ও সেভ হয়েছে!`);
      } else if (data.questions?.length > 0) {
        toast.success(`${data.questions.length}টি প্রশ্ন তৈরি হয়েছে!`);
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast.error("প্রশ্ন তৈরি করতে সমস্যা হয়েছে");
    } finally {
      setGenerating(false);
    }
  };

  const saveGeneratedQuestions = async () => {
    if (generatedQuestions.length === 0) {
      toast.error("সেভ করার মতো কোনো প্রশ্ন নেই");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login first");
        return;
      }

      const questionsToInsert = generatedQuestions.map((q) => ({
        question_text: q.question_text,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
        subject_id: selectedSubjectId,
        paper_id: selectedPaperId || null,
        unit_id: selectedUnitId || null,
        difficulty,
        question_type: "mcq",
        is_latex: false,
        created_by: user.id,
      }));

      const { data, error } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id");

      if (error) throw error;

      setSavedCount(data?.length || 0);
      toast.success(`${data?.length || 0}টি প্রশ্ন সেভ হয়েছে!`);
    } catch (error) {
      console.error("Save error:", error);
      toast.error("প্রশ্ন সেভ করতে সমস্যা হয়েছে");
    }
  };

  if (loading) {
    return (
      <AdminLayout title="AI প্রশ্ন জেনারেটর" description="AI দিয়ে MCQ প্রশ্ন তৈরি করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="AI প্রশ্ন জেনারেটর" description="AI দিয়ে MCQ প্রশ্ন তৈরি করুন">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              প্রশ্ন জেনারেট করুন
            </CardTitle>
            <CardDescription>
              টপিক দিন এবং AI স্বয়ংক্রিয়ভাবে MCQ প্রশ্ন তৈরি করবে
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* QB Type Selection - Mandatory */}
            <div className="space-y-2">
              <Label>প্রশ্ন ব্যাংক টাইপ *</Label>
              <Select value={selectedQBTypeId} onValueChange={handleQBTypeChange}>
                <SelectTrigger>
                  <SelectValue placeholder="QB টাইপ সিলেক্ট করুন" />
                </SelectTrigger>
                <SelectContent>
                  {questionBankTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                প্রশ্ন এই টাইপে যুক্ত হবে এবং সাবজেক্ট/পেপার/ইউনিট এই অনুযায়ী দেখাবে
              </p>
            </div>

            <div className="space-y-2">
              <Label>টপিক / বিষয়বস্তু *</Label>
              <Textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="যেমন: বাংলাদেশের মুক্তিযুদ্ধ ১৯৭১, নিউটনের গতিসূত্র, বীজগণিতের মৌলিক ধারণা, ক্যালকুলাস লিমিট..."
                rows={3}
              />
            </div>

            {/* Question Style - Text Input */}
            <div className="space-y-2">
              <Label>প্রশ্নের ধরন (ঐচ্ছিক)</Label>
              <Input
                value={questionStyle}
                onChange={(e) => setQuestionStyle(e.target.value)}
                placeholder="যেমন: admission, hsc board, medical, engineering..."
              />
              <p className="text-xs text-muted-foreground">
                যেকোনো ধরনের প্রশ্নের স্টাইল লিখতে পারেন
              </p>
            </div>

            {/* Reference URL */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Link2 className="w-4 h-4" />
                রেফারেন্স URL (ঐচ্ছিক)
              </Label>
              <Input
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://example.com/questions বা যেকোনো ওয়েবসাইট URL"
                type="url"
              />
              <p className="text-xs text-muted-foreground">
                URL দিলে সেখান থেকে তথ্য নিয়ে প্রশ্ন তৈরি হবে
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>সাবজেক্ট *</Label>
                <Select 
                  value={selectedSubjectId} 
                  onValueChange={(val) => {
                    setSelectedSubjectId(val);
                    setSelectedPaperId("");
                    setSelectedUnitId("");
                  }}
                  disabled={!selectedQBTypeId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={selectedQBTypeId ? "সিলেক্ট করুন" : "প্রথমে QB টাইপ সিলেক্ট করুন"} />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredSubjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>পেপার</Label>
                <Select 
                  value={selectedPaperId || "none"} 
                  onValueChange={(val) => {
                    setSelectedPaperId(val === "none" ? "" : val);
                    setSelectedUnitId("");
                  }}
                  disabled={!selectedSubjectId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">সব পেপার</SelectItem>
                    {filteredPapers.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>ইউনিট</Label>
                <Select 
                  value={selectedUnitId || "none"} 
                  onValueChange={(val) => setSelectedUnitId(val === "none" ? "" : val)}
                  disabled={!selectedPaperId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">সব ইউনিট</SelectItem>
                    {filteredUnits.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>প্রশ্ন সংখ্যা</Label>
                <Select value={questionCount.toString()} onValueChange={(val) => setQuestionCount(parseInt(val))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">৫টি</SelectItem>
                    <SelectItem value="10">১০টি</SelectItem>
                    <SelectItem value="15">১৫টি</SelectItem>
                    <SelectItem value="20">২০টি</SelectItem>
                    <SelectItem value="25">২৫টি</SelectItem>
                    <SelectItem value="30">৩০টি</SelectItem>
                    <SelectItem value="50">৫০টি</SelectItem>
                    <SelectItem value="75">৭৫টি</SelectItem>
                    <SelectItem value="100">১০০টি</SelectItem>
                    <SelectItem value="150">১৫০টি</SelectItem>
                    <SelectItem value="200">২০০টি</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>অটো সেভ</Label>
                <div className="flex items-center gap-2 pt-2">
                  <Switch checked={autoSave} onCheckedChange={setAutoSave} />
                  <span className="text-sm text-muted-foreground">
                    {autoSave ? "চালু" : "বন্ধ"}
                  </span>
                </div>
              </div>
            </div>

            {questionCount > 50 && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  ⚠️ {questionCount}টি প্রশ্ন তৈরিতে কিছুটা সময় লাগবে। অনুগ্রহ করে অপেক্ষা করুন।
                </p>
              </div>
            )}

            <Button
              onClick={generateQuestions}
              disabled={generating || !topic.trim() || !selectedSubjectId || !selectedQBTypeId}
              className="w-full bg-gradient-primary"
              size="lg"
            >
              {generating ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  প্রশ্ন তৈরি হচ্ছে...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  প্রশ্ন জেনারেট করুন
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Right: Generated Questions */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>জেনারেট করা প্রশ্ন</CardTitle>
                <CardDescription>
                  {generatedQuestions.length > 0 
                    ? `${generatedQuestions.length}টি প্রশ্ন তৈরি হয়েছে${savedCount > 0 ? ` (${savedCount}টি সেভ হয়েছে)` : ""}`
                    : "এখনো কোনো প্রশ্ন তৈরি হয়নি"
                  }
                </CardDescription>
              </div>
              {generatedQuestions.length > 0 && !autoSave && savedCount === 0 && (
                <Button onClick={saveGeneratedQuestions} variant="outline" size="sm">
                  <Save className="w-4 h-4 mr-2" />
                  সব সেভ করুন
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {generatedQuestions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                <Sparkles className="w-12 h-12 mb-4 opacity-50" />
                <p>বাম পাশে টপিক দিন এবং</p>
                <p>"প্রশ্ন জেনারেট করুন" বাটনে ক্লিক করুন</p>
              </div>
            ) : (
              <ScrollArea className="h-[500px] pr-4">
                <div className="space-y-4">
                  {generatedQuestions.map((q, index) => (
                    <div key={index} className="p-4 rounded-lg border bg-card">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <Badge variant="outline">প্রশ্ন {index + 1}</Badge>
                      </div>
                      <div className="font-medium mb-3">
                        <MathText text={q.question_text} />
                      </div>
                      <div className="space-y-1 text-sm">
                        {Object.entries(q.options).map(([key, value]) => (
                          <div 
                            key={key} 
                            className={`flex items-center gap-2 p-2 rounded ${
                              key === q.correct_answer 
                                ? "bg-green-500/10 text-green-600 dark:text-green-400" 
                                : "bg-muted/50"
                            }`}
                          >
                            {key === q.correct_answer ? (
                              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                            ) : (
                              <XCircle className="w-4 h-4 flex-shrink-0 opacity-30" />
                            )}
                            <span className="font-medium uppercase">{key}.</span>
                            <span><MathText text={value} /></span>
                          </div>
                        ))}
                      </div>
                      {q.explanation && (
                        <div className="mt-3 p-2 bg-muted/30 rounded text-sm">
                          <span className="font-medium">ব্যাখ্যা: </span>
                          <MathText text={q.explanation} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminAIQuestions;
