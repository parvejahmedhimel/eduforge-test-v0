import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Upload, FileText, CheckCircle2, XCircle, AlertTriangle, Loader2, Info } from "lucide-react";

interface ParsedQuestion {
  question_text: string;
  options: { key: string; value: string }[];
  correct_answer: string;
  explanation: string;
  difficulty: string;
  image_url: string | null;
  isValid: boolean;
  error?: string;
  isDuplicate?: boolean;
  selected?: boolean;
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

const AdminTestmozImport = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isAdmin, isModerator } = useAuth();
  
  const [qbTypes, setQbTypes] = useState<QuestionBankType[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  
  const [selectedQbType, setSelectedQbType] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedPaper, setSelectedPaper] = useState<string>("");
  const [selectedUnit, setSelectedUnit] = useState<string>("");
  
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [fileName, setFileName] = useState<string>("");

  // Fetch QB types
  useEffect(() => {
    const fetchQbTypes = async () => {
      const { data } = await supabase
        .from("question_bank_types")
        .select("id, name, slug")
        .eq("is_active", true)
        .order("display_order");
      if (data) setQbTypes(data);
    };
    fetchQbTypes();
  }, []);

  // Fetch subjects when QB type changes
  useEffect(() => {
    if (!selectedQbType) {
      setSubjects([]);
      setSelectedSubject("");
      return;
    }
    
    const fetchSubjects = async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id, name, question_bank_type_id")
        .eq("question_bank_type_id", selectedQbType)
        .order("name");
      if (data) setSubjects(data);
    };
    fetchSubjects();
  }, [selectedQbType]);

  // Fetch papers when subject changes
  useEffect(() => {
    if (!selectedSubject) {
      setPapers([]);
      setSelectedPaper("");
      return;
    }
    
    const fetchPapers = async () => {
      const { data } = await supabase
        .from("papers")
        .select("id, name, subject_id")
        .eq("subject_id", selectedSubject)
        .order("name");
      if (data) setPapers(data);
    };
    fetchPapers();
  }, [selectedSubject]);

  // Fetch units when paper changes
  useEffect(() => {
    if (!selectedPaper) {
      setUnits([]);
      setSelectedUnit("");
      return;
    }
    
    const fetchUnits = async () => {
      const { data } = await supabase
        .from("units")
        .select("id, name, paper_id")
        .eq("paper_id", selectedPaper)
        .order("name");
      if (data) setUnits(data);
    };
    fetchUnits();
  }, [selectedPaper]);

  // Parse Testmoz CSV
const parseTestmozCSV = (text: string): ParsedQuestion[] => {
    const lines = text.split('\n');
    const questions: ParsedQuestion[] = [];
    
    let i = 0;
    while (i < lines.length) {
      const line = lines[i]?.trim() || '';
      
      // Skip empty lines, header, and form fields
      if (!line || line === 'HTML' || line.includes(',short,')) {
        i++;
        continue;
      }
      
      const csvParts = parseCSVLine(line);
      const typeField = csvParts[2]?.toLowerCase() || '';

      // পুরাতন স্টাইল (,one,) এবং নতুন স্টাইল ("one, shuffle") উভয়ই কাজ করবে
      if (typeField.includes('one') || typeField.includes('multiple')) {
        try {
          let questionContent = csvParts[0] || '';
          
          // তোমার অরিজিনাল ইমেজ এক্সট্রাকশন লজিক
          const imgMatch = questionContent.match(/<img[^>]+src="([^">]+)"/);
          const imageUrl = imgMatch ? imgMatch[1] : null;
          
          const questionText = cleanHtml(questionContent);
          
          let explanation = '';
          if (csvParts[3]) {
            explanation = cleanHtml(csvParts[3]);
          }
          
          const tempOptions: { key: string; value: string }[] = [];
          let correctAnswer = '';
          
          // ডায়নামিক অপশন রিডিং (এটি i+5 লজিকের চেয়ে বেশি নিরাপদ)
          let j = 1;
          while (i + j < lines.length) {
            const nextLine = lines[i + j]?.trim() || '';
            // যদি লাইনটি কমা বা স্টার দিয়ে শুরু হয় তবে সেটি অপশন
            if (nextLine.startsWith(',') || nextLine.startsWith('*,')) {
              const isCorrect = nextLine.startsWith('*');
              let optionText = nextLine.startsWith('*') ? nextLine.substring(1) : nextLine;
              
              if (optionText.startsWith(',')) {
                optionText = optionText.substring(1);
              }
              
              optionText = cleanHtml(optionText);
              const key = ['a', 'b', 'c', 'd', 'e'][tempOptions.length];
              
              tempOptions.push({ key, value: optionText });
              if (isCorrect) {
                correctAnswer = key;
              }
              j++;
            } else {
              break; 
            }
          }

          // তোমার ফিল্টার: শুধুমাত্র ৪টি অপশন থাকলেই অ্যাড হবে
          if (tempOptions.length === 4) {
            const isValid = questionText.length > 0 && correctAnswer !== '';
            
            questions.push({
              question_text: questionText,
              options: tempOptions,
              correct_answer: correctAnswer,
              explanation,
              difficulty: 'medium',
              image_url: imageUrl,
              isValid,
              error: !isValid ? 'প্রশ্ন বা অপশন অসম্পূর্ণ' : undefined,
              selected: isValid,
            });
          }
          
          // সঠিক সংখ্যক লাইন স্কিপ করা হচ্ছে (প্রশ্ন + অপশনসমূহ)
          i += j; 
        } catch (error) {
          i++;
        }
      } else {
        i++;
      }
    }
    
    return questions;
  };

  // Parse CSV line handling quoted fields properly (including escaped quotes "")
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const nextChar = line[i + 1];
      
      if (char === '"') {
        // Handle escaped quotes "" -> "
        if (nextChar === '"') {
          current += '"';
          i++; // Skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current.trim());
    return result;
  };

  // Clean HTML tags but preserve subscript/superscript, img tags, and br tags
  const cleanHtml = (html: string): string => {
    if (!html) return '';
    
    let result = html
      .replace(/<p[^>]*>/gi, '')
      .replace(/<\/p>/gi, '')
      .replace(/<strong>/gi, '')
      .replace(/<\/strong>/gi, '')
      .replace(/<em>/gi, '')
      .replace(/<\/em>/gi, '')
      // Keep <br> tags for proper text wrapping - normalize them
      .replace(/<br\s*\/?>/gi, '<br/>')
      .replace(/<span[^>]*>/gi, '')
      .replace(/<\/span>/gi, '')
      // KEEP img tags! Only clean class and style attributes
      .replace(/(<img[^>]*)\s+class\s*=\s*["'][^"']*["']/gi, '$1')
      .replace(/(<img[^>]*)\s+style\s*=\s*["'][^"']*["']/gi, '$1')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .trim();
    
    // Remove surrounding quotes if present (from CSV escaping)
    if ((result.startsWith('"') && result.endsWith('"')) ||
        (result.startsWith("'") && result.endsWith("'"))) {
      result = result.slice(1, -1).trim();
    }
    
    // Also handle double-escaped quotes
    result = result.replace(/""/g, '"');
    
    // Remove standalone quotes at start/end (leftover from bad CSV parsing)
    result = result.replace(/^["'\s]+|["'\s]+$/g, '').trim();
    
    // Add <br/> at the end for proper text wrapping in containers
    if (result && !result.endsWith('<br/>') && !result.endsWith('<br>')) {
      result = result + '<br/>';
    }
    
    return result;
  };

  // Check for duplicates
  const checkDuplicates = async (questions: ParsedQuestion[]): Promise<ParsedQuestion[]> => {
    const questionTexts = questions
      .filter(q => q.isValid)
      .map(q => q.question_text.substring(0, 100));
    
    if (questionTexts.length === 0) return questions;
    
    // Get existing questions
    const { data: existingQuestions } = await supabase
      .from("questions")
      .select("question_text")
      .limit(5000);
    
    const existingTexts = new Set(
      (existingQuestions || []).map(q => q.question_text.substring(0, 100).toLowerCase())
    );
    
    return questions.map(q => ({
      ...q,
      isDuplicate: existingTexts.has(q.question_text.substring(0, 100).toLowerCase()),
      selected: q.isValid && !existingTexts.has(q.question_text.substring(0, 100).toLowerCase()),
    }));
  };

  // Handle file upload
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setFileName(file.name);
    setIsLoading(true);
    
    try {
      const text = await file.text();
      let questions = parseTestmozCSV(text);
      questions = await checkDuplicates(questions);
      setParsedQuestions(questions);
      
      if (questions.length === 0) {
        toast({
          title: "কোন প্রশ্ন পাওয়া যায়নি",
          description: "CSV ফাইলে কোন valid প্রশ্ন নেই",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "ফাইল পড়তে সমস্যা হয়েছে",
        description: "সঠিক Testmoz CSV ফাইল আপলোড করুন",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle question selection
  const toggleQuestionSelection = (index: number) => {
    setParsedQuestions(prev => 
      prev.map((q, i) => 
        i === index ? { ...q, selected: !q.selected } : q
      )
    );
  };

  // Select/Deselect all valid questions
  const toggleSelectAll = (select: boolean) => {
    setParsedQuestions(prev => 
      prev.map(q => ({
        ...q,
        selected: q.isValid && !q.isDuplicate ? select : q.selected,
      }))
    );
  };

  // Import selected questions
  const handleImport = async () => {
    const selectedQuestions = parsedQuestions.filter(q => q.selected && q.isValid);
    
    if (selectedQuestions.length === 0) {
      toast({
        title: "কোন প্রশ্ন সিলেক্ট করা হয়নি",
        description: "অন্তত একটি প্রশ্ন সিলেক্ট করুন",
        variant: "destructive",
      });
      return;
    }
    
    if (!selectedQbType) {
      toast({
        title: "Question Bank Type সিলেক্ট করুন",
        variant: "destructive",
      });
      return;
    }
    
    setIsImporting(true);
    
    try {
      const questionsToInsert = selectedQuestions.map(q => ({
        question_text: q.question_text,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation || null,
        difficulty: q.difficulty,
        image_url: q.image_url,
        question_bank_type_id: selectedQbType,
        subject_id: selectedSubject || null,
        paper_id: selectedPaper || null,
        unit_id: selectedUnit || null,
        created_by: user?.id,
        is_latex: false,
      }));
      
      const { data, error } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id");
      
      if (error) throw error;
      
      // Also create entries in question_question_bank_types junction table
      if (data && data.length > 0) {
        const junctionEntries = data.map(q => ({
          question_id: q.id,
          question_bank_type_id: selectedQbType,
        }));
        
        await supabase
          .from("question_question_bank_types")
          .insert(junctionEntries);
      }
      
      toast({
        title: "সফলভাবে Import হয়েছে",
        description: `${data?.length || 0}টি প্রশ্ন যোগ করা হয়েছে`,
      });
      
      // Reset form
      setParsedQuestions([]);
      setFileName("");
      
    } catch (error: any) {
      toast({
        title: "Import ব্যর্থ হয়েছে",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  // Stats
  const validCount = parsedQuestions.filter(q => q.isValid).length;
  const errorCount = parsedQuestions.filter(q => !q.isValid).length;
  const duplicateCount = parsedQuestions.filter(q => q.isDuplicate).length;
  const selectedCount = parsedQuestions.filter(q => q.selected).length;

  if (!isAdmin && !isModerator) {
    navigate("/");
    return null;
  }

  return (
    <AdminLayout
      title="Import by Testmoz"
      description="Testmoz থেকে export করা CSV ফাইল import করুন"
    >
      <div className="space-y-6">
        {/* Info Alert */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Testmoz থেকে CSV এক্সপোর্ট করুন এবং এখানে আপলোড করুন। প্রশ্নগুলো স্বয়ংক্রিয়ভাবে parse হবে।
            Difficulty level ডিফল্ট "মাঝারি" সেট হবে।
          </AlertDescription>
        </Alert>

        {/* Selection Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Question Bank সিলেক্ট করুন</CardTitle>
            <CardDescription>
              প্রশ্নগুলো কোন Question Bank-এ যোগ হবে তা নির্বাচন করুন
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Question Bank Type *</Label>
                <Select value={selectedQbType} onValueChange={setSelectedQbType}>
                  <SelectTrigger>
                    <SelectValue placeholder="QB Type সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {qbTypes.map(type => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Subject (ঐচ্ছিক)</Label>
                <Select 
                  value={selectedSubject} 
                  onValueChange={setSelectedSubject}
                  disabled={!selectedQbType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Subject সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map(subject => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Paper (ঐচ্ছিক)</Label>
                <Select 
                  value={selectedPaper} 
                  onValueChange={setSelectedPaper}
                  disabled={!selectedSubject}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Paper সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {papers.map(paper => (
                      <SelectItem key={paper.id} value={paper.id}>
                        {paper.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Unit (ঐচ্ছিক)</Label>
                <Select 
                  value={selectedUnit} 
                  onValueChange={setSelectedUnit}
                  disabled={!selectedPaper}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Unit সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map(unit => (
                      <SelectItem key={unit.id} value={unit.id}>
                        {unit.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* File Upload */}
        <Card>
          <CardHeader>
            <CardTitle>CSV ফাইল আপলোড করুন</CardTitle>
            <CardDescription>
              Testmoz থেকে export করা CSV ফাইল সিলেক্ট করুন
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <label className="flex-1">
                <div className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors">
                  {isLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin" />
                      <span>Processing...</span>
                    </div>
                  ) : fileName ? (
                    <div className="flex items-center justify-center gap-2">
                      <FileText className="h-6 w-6 text-primary" />
                      <span className="font-medium">{fileName}</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        CSV ফাইল এখানে ড্রপ করুন বা ক্লিক করুন
                      </span>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isLoading}
                />
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Preview */}
        {parsedQuestions.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>প্রিভিউ</CardTitle>
                  <CardDescription>
                    {parsedQuestions.length}টি প্রশ্ন পাওয়া গেছে
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    সঠিক: {validCount}
                  </Badge>
                  {errorCount > 0 && (
                    <Badge variant="destructive" className="gap-1">
                      <XCircle className="h-3 w-3" />
                      ত্রুটি: {errorCount}
                    </Badge>
                  )}
                  {duplicateCount > 0 && (
                    <Badge variant="secondary" className="gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      ডুপ্লিকেট: {duplicateCount}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Select All Controls */}
                <div className="flex items-center gap-4 pb-4 border-b">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectAll(true);
                    }}
                  >
                    সব সিলেক্ট করুন
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectAll(false);
                    }}
                  >
                    সব বাদ দিন
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {selectedCount}টি সিলেক্টেড
                  </span>
                </div>

                {/* Questions List */}
                <div className="max-h-[500px] overflow-y-auto space-y-3">
                  {parsedQuestions.map((question, index) => (
                    <div 
                      key={index}
                      className={`p-4 rounded-lg border ${
                        !question.isValid 
                          ? 'border-destructive/50 bg-destructive/5' 
                          : question.isDuplicate 
                            ? 'border-yellow-500/50 bg-yellow-50 dark:bg-yellow-900/10' 
                            : question.selected 
                              ? 'border-primary/50 bg-primary/5' 
                              : 'border-border'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={question.selected}
                          onCheckedChange={() => toggleQuestionSelection(index)}
                          disabled={!question.isValid}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium text-muted-foreground">
                              #{index + 1}
                            </span>
                            {!question.isValid && (
                              <Badge variant="destructive" className="text-xs">
                                {question.error}
                              </Badge>
                            )}
                            {question.isDuplicate && (
                              <Badge variant="secondary" className="text-xs">
                                ডুপ্লিকেট
                              </Badge>
                            )}
                          </div>
                          <p 
                            className="text-sm mb-2"
                            dangerouslySetInnerHTML={{ __html: question.question_text }}
                          />
                          {/* Show image preview if available */}
                          {question.image_url && (
                            <div className="mb-2">
                              <img 
                                src={question.image_url} 
                                alt="Question image" 
                                className="max-w-xs h-auto rounded border"
                                style={{ maxHeight: '150px' }}
                              />
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            {question.options.map((opt) => (
                              <div 
                                key={opt.key}
                                className={`p-2 rounded ${
                                  opt.key === question.correct_answer 
                                    ? 'bg-green-100 dark:bg-green-900/30 font-medium' 
                                    : 'bg-muted'
                                }`}
                              >
                                <span className="font-medium">{opt.key})</span>{' '}
                                <span dangerouslySetInnerHTML={{ __html: opt.value }} />
                              </div>
                            ))}
                          </div>
                          {question.explanation && (
                            <p className="mt-2 text-xs text-muted-foreground">
                              <strong>ব্যাখ্যা:</strong> {question.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Import Button */}
                <div className="flex justify-end pt-4 border-t">
                  <Button 
                    onClick={handleImport}
                    disabled={isImporting || selectedCount === 0 || !selectedQbType}
                    className="gap-2"
                  >
                    {isImporting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        {selectedCount}টি প্রশ্ন Import করুন
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminTestmozImport;
