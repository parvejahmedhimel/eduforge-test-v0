import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Upload, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, Download, Trash2 } from "lucide-react";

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

interface ParsedQuestion {
  row: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
  difficulty: string;
  isValid: boolean;
  errors: string[];
  isDuplicate: boolean;
  selected: boolean;
}

const AdminBulkImport = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [checking, setChecking] = useState(false);

  // Form state
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedPaperId, setSelectedPaperId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");

  // Parsed data
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [subjectsRes, papersRes, unitsRes] = await Promise.all([
      supabase.from("subjects").select("*").order("name"),
      supabase.from("papers").select("*").order("name"),
      supabase.from("units").select("*").order("name"),
    ]);

    if (subjectsRes.data) setSubjects(subjectsRes.data);
    if (papersRes.data) setPapers(papersRes.data);
    if (unitsRes.data) setUnits(unitsRes.data);
    setLoading(false);
  };

  const filteredPapers = papers.filter((p) => p.subject_id === selectedSubjectId);
  const filteredUnits = units.filter((u) => u.paper_id === selectedPaperId);

  const parseCSV = (text: string): ParsedQuestion[] => {
    const lines = text.split("\n").filter((line) => line.trim());
    if (lines.length < 2) return [];

    // Parse header
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
    
    const questions: ParsedQuestion[] = [];

    for (let i = 1; i < lines.length; i++) {
      // Handle CSV with quoted values
      const values: string[] = [];
      let current = "";
      let inQuotes = false;
      
      for (const char of lines[i]) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === "," && !inQuotes) {
          values.push(current.trim());
          current = "";
        } else {
          current += char;
        }
      }
      values.push(current.trim());

      const getVal = (key: string) => {
        const idx = header.indexOf(key);
        return idx >= 0 ? values[idx]?.replace(/^"|"$/g, "") || "" : "";
      };

      const question_text = getVal("question_text") || getVal("question") || getVal("প্রশ্ন");
      const option_a = getVal("option_a") || getVal("a") || getVal("অপশন_ক");
      const option_b = getVal("option_b") || getVal("b") || getVal("অপশন_খ");
      const option_c = getVal("option_c") || getVal("c") || getVal("অপশন_গ");
      const option_d = getVal("option_d") || getVal("d") || getVal("অপশন_ঘ");
      const correct_answer = (getVal("correct_answer") || getVal("answer") || getVal("সঠিক_উত্তর") || "").toLowerCase();
      const explanation = getVal("explanation") || getVal("ব্যাখ্যা") || "";
      const difficulty = getVal("difficulty") || getVal("কঠিনতা") || "medium";

      const errors: string[] = [];
      if (!question_text) errors.push("প্রশ্ন নেই");
      if (!option_a) errors.push("অপশন A নেই");
      if (!option_b) errors.push("অপশন B নেই");
      if (!option_c) errors.push("অপশন C নেই");
      if (!option_d) errors.push("অপশন D নেই");
      if (!["a", "b", "c", "d"].includes(correct_answer)) errors.push("সঠিক উত্তর a/b/c/d হতে হবে");

      questions.push({
        row: i,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        explanation,
        difficulty: ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium",
        isValid: errors.length === 0,
        errors,
        isDuplicate: false,
        selected: errors.length === 0,
      });
    }

    return questions;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      setParsedQuestions(parsed);

      if (parsed.length > 0) {
        toast.success(`${parsed.length}টি প্রশ্ন পাওয়া গেছে`);
        // Auto-check for duplicates
        await checkDuplicates(parsed);
      } else {
        toast.error("কোনো প্রশ্ন পার্স করা যায়নি");
      }
    };
    reader.readAsText(file);
  };

  const checkDuplicates = async (questions: ParsedQuestion[]) => {
    setChecking(true);
    
    try {
      // Get all existing questions for comparison
      const { data: existingQuestions } = await supabase
        .from("questions")
        .select("question_text");

      if (existingQuestions) {
        const existingTexts = new Set(
          existingQuestions.map((q) => q.question_text.toLowerCase().trim())
        );

        const updatedQuestions = questions.map((q) => {
          const isDuplicate = existingTexts.has(q.question_text.toLowerCase().trim());
          return {
            ...q,
            isDuplicate,
            selected: q.isValid && !isDuplicate,
          };
        });

        setParsedQuestions(updatedQuestions);

        const duplicateCount = updatedQuestions.filter((q) => q.isDuplicate).length;
        if (duplicateCount > 0) {
          toast.warning(`${duplicateCount}টি ডুপ্লিকেট প্রশ্ন পাওয়া গেছে`);
        }
      }
    } catch (error) {
      console.error("Duplicate check error:", error);
    } finally {
      setChecking(false);
    }
  };

  const toggleQuestion = (index: number) => {
    setParsedQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, selected: !q.selected } : q))
    );
  };

  const selectAll = (selected: boolean) => {
    setParsedQuestions((prev) =>
      prev.map((q) => ({ ...q, selected: q.isValid ? selected : false }))
    );
  };

  const importQuestions = async () => {
    if (!selectedSubjectId) {
      toast.error("সাবজেক্ট সিলেক্ট করুন");
      return;
    }

    const selectedQuestions = parsedQuestions.filter((q) => q.selected);
    if (selectedQuestions.length === 0) {
      toast.error("কোনো প্রশ্ন সিলেক্ট করা হয়নি");
      return;
    }

    setImporting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please login first");
        return;
      }

      const questionsToInsert = selectedQuestions.map((q) => ({
        question_text: q.question_text,
        options: {
          a: q.option_a,
          b: q.option_b,
          c: q.option_c,
          d: q.option_d,
        },
        correct_answer: q.correct_answer,
        explanation: q.explanation || null,
        subject_id: selectedSubjectId,
        paper_id: selectedPaperId || null,
        unit_id: selectedUnitId || null,
        difficulty: q.difficulty,
        question_type: "mcq",
        is_latex: false,
        created_by: user.id,
      }));

      const { data, error } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id");

      if (error) throw error;

      toast.success(`${data?.length || 0}টি প্রশ্ন সফলভাবে ইমপোর্ট হয়েছে!`);
      setParsedQuestions([]);
      setFileName("");
    } catch (error) {
      console.error("Import error:", error);
      toast.error("ইমপোর্ট করতে সমস্যা হয়েছে");
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    const template = `question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,difficulty
"বাংলাদেশের স্বাধীনতা দিবস কবে?","১৬ ডিসেম্বর","২৬ মার্চ","২১ ফেব্রুয়ারি","১৪ এপ্রিল","b","২৬ মার্চ ১৯৭১ সালে বাংলাদেশের স্বাধীনতা ঘোষণা করা হয়।","easy"
"পানির রাসায়নিক সংকেত কী?","H2O","CO2","NaCl","O2","a","পানি হাইড্রোজেন ও অক্সিজেনের সমন্বয়ে গঠিত।","medium"`;

    const blob = new Blob(["\ufeff" + template], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "question_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const validCount = parsedQuestions.filter((q) => q.isValid).length;
  const invalidCount = parsedQuestions.filter((q) => !q.isValid).length;
  const duplicateCount = parsedQuestions.filter((q) => q.isDuplicate).length;
  const selectedCount = parsedQuestions.filter((q) => q.selected).length;

  if (loading) {
    return (
      <AdminLayout title="Bulk Import" description="CSV/Excel থেকে প্রশ্ন ইমপোর্ট করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Bulk Import" description="CSV/Excel থেকে প্রশ্ন ইমপোর্ট করুন">
      <div className="space-y-6">
        {/* Upload Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" />
              CSV ফাইল আপলোড
            </CardTitle>
            <CardDescription>
              CSV ফরম্যাটে প্রশ্ন আপলোড করুন। টেমপ্লেট ডাউনলোড করে ফরম্যাট দেখুন।
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>সাবজেক্ট *</Label>
                <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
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
                <Label>&nbsp;</Label>
                <Button variant="outline" onClick={downloadTemplate} className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  টেমপ্লেট ডাউনলোড
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Label
                htmlFor="csv-upload"
                className="flex items-center gap-2 px-4 py-2 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary transition-colors"
              >
                <Upload className="w-5 h-5" />
                <span>{fileName || "CSV ফাইল সিলেক্ট করুন"}</span>
              </Label>
              <Input
                id="csv-upload"
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              {parsedQuestions.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setParsedQuestions([]);
                    setFileName("");
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  ক্লিয়ার
                </Button>
              )}
            </div>

            {checking && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <LoadingSpinner size="sm" />
                <span>ডুপ্লিকেট চেক করা হচ্ছে...</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Preview Section */}
        {parsedQuestions.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>প্রিভিউ</CardTitle>
                  <CardDescription className="flex items-center gap-4 mt-2">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      সঠিক: {validCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <XCircle className="w-4 h-4 text-red-500" />
                      ত্রুটি: {invalidCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4 text-yellow-500" />
                      ডুপ্লিকেট: {duplicateCount}
                    </span>
                    <span className="font-medium">
                      সিলেক্টেড: {selectedCount}
                    </span>
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => selectAll(true)}>
                    সব সিলেক্ট
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => selectAll(false)}>
                    সব বাদ
                  </Button>
                  <Button
                    onClick={importQuestions}
                    disabled={importing || selectedCount === 0}
                    className="bg-gradient-primary"
                  >
                    {importing ? (
                      <>
                        <LoadingSpinner size="sm" className="mr-2" />
                        ইমপোর্ট হচ্ছে...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        {selectedCount}টি ইমপোর্ট করুন
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>প্রশ্ন</TableHead>
                      <TableHead className="w-20">উত্তর</TableHead>
                      <TableHead className="w-24">কঠিনতা</TableHead>
                      <TableHead className="w-28">স্ট্যাটাস</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedQuestions.map((q, index) => (
                      <TableRow 
                        key={index}
                        className={
                          !q.isValid 
                            ? "bg-red-500/5" 
                            : q.isDuplicate 
                            ? "bg-yellow-500/5" 
                            : ""
                        }
                      >
                        <TableCell>
                          <Checkbox
                            checked={q.selected}
                            onCheckedChange={() => toggleQuestion(index)}
                            disabled={!q.isValid}
                          />
                        </TableCell>
                        <TableCell className="text-muted-foreground">{q.row}</TableCell>
                        <TableCell className="max-w-md">
                          <p className="truncate">{q.question_text}</p>
                          {q.errors.length > 0 && (
                            <p className="text-xs text-red-500 mt-1">
                              {q.errors.join(", ")}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="uppercase font-medium">{q.correct_answer}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {q.difficulty === "easy" ? "সহজ" : q.difficulty === "medium" ? "মাঝারি" : "কঠিন"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {!q.isValid ? (
                            <Badge variant="destructive">ত্রুটি</Badge>
                          ) : q.isDuplicate ? (
                            <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-600">
                              ডুপ্লিকেট
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-green-500/20 text-green-600">
                              সঠিক
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>CSV ফরম্যাট গাইড</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium mb-2">প্রয়োজনীয় কলাম:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• <code className="bg-muted px-1 rounded">question_text</code> - প্রশ্ন</li>
                  <li>• <code className="bg-muted px-1 rounded">option_a</code> - অপশন A</li>
                  <li>• <code className="bg-muted px-1 rounded">option_b</code> - অপশন B</li>
                  <li>• <code className="bg-muted px-1 rounded">option_c</code> - অপশন C</li>
                  <li>• <code className="bg-muted px-1 rounded">option_d</code> - অপশন D</li>
                  <li>• <code className="bg-muted px-1 rounded">correct_answer</code> - সঠিক উত্তর (a/b/c/d)</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-2">ঐচ্ছিক কলাম:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• <code className="bg-muted px-1 rounded">explanation</code> - ব্যাখ্যা</li>
                  <li>• <code className="bg-muted px-1 rounded">difficulty</code> - কঠিনতা (easy/medium/hard)</li>
                </ul>
                <h4 className="font-medium mt-4 mb-2">টিপস:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• UTF-8 এনকোডিং ব্যবহার করুন</li>
                  <li>• কমা থাকলে ডাবল কোটে ("") রাখুন</li>
                  <li>• প্রথম সারি হেডার হতে হবে</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminBulkImport;
