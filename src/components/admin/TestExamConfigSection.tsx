import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2, GripVertical, CheckCircle, AlertCircle, BookOpen, Users } from "lucide-react";
import TestExamQuestionSelector from "./TestExamQuestionSelector";
import TestExamOptionalGroup from "./TestExamOptionalGroup";

interface QuestionBankType {
  id: string;
  name: string;
}

interface Subject {
  id: string;
  name: string;
  question_bank_type_id: string | null;
}

interface SubjectConfig {
  id?: string;
  subject_id: string;
  subject_name: string;
  is_mandatory: boolean;
  marks_allocation: number;
  question_count: number;
  display_order: number;
  optional_group_id: string | null;
  selected_question_count: number;
  is_replacement?: boolean;
}

interface OptionalGroup {
  id: string;
  group_name: string;
  allow_replacement: boolean;
  display_order: number;
}

interface Props {
  examId: string | null;
  subjects: Subject[];
  totalMarks: number;
}

const TestExamConfigSection = ({ examId, subjects, totalMarks }: Props) => {
  const [subjectConfigs, setSubjectConfigs] = useState<SubjectConfig[]>([]);
  const [optionalGroups, setOptionalGroups] = useState<OptionalGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [questionSelectorOpen, setQuestionSelectorOpen] = useState(false);
  const [selectedConfigForQuestions, setSelectedConfigForQuestions] = useState<SubjectConfig | null>(null);
  const [qbTypes, setQbTypes] = useState<QuestionBankType[]>([]);
  
  // Separate QB type for main and optional sections
  const [mainQbType, setMainQbType] = useState<string>("all");
  const [optionalQbType, setOptionalQbType] = useState<string>("all");

  // Fetch QB types on mount
  useEffect(() => {
    const fetchQbTypes = async () => {
      const { data } = await supabase
        .from("question_bank_types")
        .select("id, name")
        .eq("is_active", true)
        .order("display_order");
      if (data) setQbTypes(data);
    };
    fetchQbTypes();
  }, []);

  // Filter subjects by QB type for main section
  const mainFilteredSubjects = mainQbType === "all" 
    ? subjects 
    : subjects.filter(s => s.question_bank_type_id === mainQbType);

  // Filter subjects by QB type for optional section
  const optionalFilteredSubjects = optionalQbType === "all" 
    ? subjects 
    : subjects.filter(s => s.question_bank_type_id === optionalQbType);

  // Fetch existing config when examId changes
  useEffect(() => {
    if (examId) {
      fetchExistingConfig();
    } else {
      setSubjectConfigs([]);
      setOptionalGroups([]);
    }
  }, [examId]);

  const fetchExistingConfig = async () => {
    if (!examId) return;
    setLoading(true);

    // Fetch optional groups first
    const { data: groupsData } = await supabase
      .from("test_exam_optional_groups")
      .select("*")
      .eq("exam_id", examId)
      .order("display_order");

    if (groupsData) {
      setOptionalGroups(groupsData);
    }

    // Fetch subject configs
    const { data: configData } = await supabase
      .from("test_exam_config")
      .select("*")
      .eq("exam_id", examId)
      .order("display_order");

    if (configData) {
      // Get question counts for each subject
      const configsWithCounts = await Promise.all(
        configData.map(async (config) => {
          const { count } = await supabase
            .from("test_exam_subject_questions")
            .select("*", { count: "exact", head: true })
            .eq("exam_id", examId)
            .eq("subject_id", config.subject_id);

          const subject = subjects.find((s) => s.id === config.subject_id);
          return {
            ...config,
            subject_name: subject?.name || "অজানা",
            selected_question_count: count || 0,
          };
        })
      );
      setSubjectConfigs(configsWithCounts);
    }

    setLoading(false);
  };

  const addMainSubject = () => {
    const usedSubjectIds = subjectConfigs.map((c) => c.subject_id);
    const availableSubjects = mainFilteredSubjects.filter((s) => !usedSubjectIds.includes(s.id));

    if (availableSubjects.length === 0) {
      toast.error("সব সাবজেক্ট ইতিমধ্যে যোগ করা হয়েছে");
      return;
    }

    const newSubject = availableSubjects[0];
    setSubjectConfigs([
      ...subjectConfigs,
      {
        subject_id: newSubject.id,
        subject_name: newSubject.name,
        is_mandatory: true,
        marks_allocation: 25,
        question_count: 10,
        display_order: subjectConfigs.length,
        optional_group_id: null,
        selected_question_count: 0,
        is_replacement: false,
      },
    ]);
  };

  const addOptionalGroup = async () => {
    if (!examId) {
      toast.error("প্রথমে পরীক্ষা সংরক্ষণ করুন");
      return;
    }

    const { data, error } = await supabase
      .from("test_exam_optional_groups")
      .insert({
        exam_id: examId,
        group_name: `অপশনাল গ্রুপ ${optionalGroups.length + 1}`,
        allow_replacement: true,
        display_order: optionalGroups.length,
      })
      .select()
      .single();

    if (error) {
      toast.error("গ্রুপ তৈরিতে সমস্যা হয়েছে");
      return;
    }

    setOptionalGroups([...optionalGroups, data]);
    toast.success("অপশনাল গ্রুপ তৈরি হয়েছে");
  };

  const updateSubjectConfig = (index: number, updates: Partial<SubjectConfig>) => {
    const updated = [...subjectConfigs];
    updated[index] = { ...updated[index], ...updates };

    // If subject changed, update the name
    if (updates.subject_id) {
      const subject = subjects.find((s) => s.id === updates.subject_id);
      updated[index].subject_name = subject?.name || "অজানা";
    }

    setSubjectConfigs(updated);
  };

  const removeSubjectConfig = async (index: number) => {
    const config = subjectConfigs[index];

    // If has DB id, delete from database
    if (config.id && examId) {
      await supabase.from("test_exam_config").delete().eq("id", config.id);
      // Also delete associated questions
      await supabase
        .from("test_exam_subject_questions")
        .delete()
        .eq("exam_id", examId)
        .eq("subject_id", config.subject_id);
    }

    setSubjectConfigs(subjectConfigs.filter((_, i) => i !== index));
    toast.success("সাবজেক্ট মুছে ফেলা হয়েছে");
  };

  const saveConfig = async () => {
    if (!examId) {
      toast.error("প্রথমে পরীক্ষা সংরক্ষণ করুন");
      return;
    }

    setLoading(true);

    try {
      // Delete existing configs
      await supabase.from("test_exam_config").delete().eq("exam_id", examId);

      // Insert new configs
      if (subjectConfigs.length > 0) {
        const insertData = subjectConfigs.map((config, index) => ({
          exam_id: examId,
          subject_id: config.subject_id,
          is_mandatory: config.is_mandatory,
          marks_allocation: config.marks_allocation,
          question_count: config.question_count,
          display_order: index,
          optional_group_id: config.optional_group_id,
          is_replacement: config.is_replacement || false,
        }));

        const { error } = await supabase.from("test_exam_config").insert(insertData);

        if (error) throw error;
      }

      toast.success("কনফিগারেশন সংরক্ষিত হয়েছে");
      // Refresh to get updated counts
      await fetchExistingConfig();
    } catch (error) {
      toast.error("সংরক্ষণে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  const openQuestionSelector = async (config: SubjectConfig) => {
    if (!examId) {
      toast.error("প্রথমে পরীক্ষা সংরক্ষণ করুন");
      return;
    }
    
    // Auto-save config before opening question selector to ensure config exists
    if (!config.id) {
      // Config not saved yet, save it first
      const { data, error } = await supabase
        .from("test_exam_config")
        .insert({
          exam_id: examId,
          subject_id: config.subject_id,
          is_mandatory: config.is_mandatory,
          marks_allocation: config.marks_allocation,
          question_count: config.question_count,
          display_order: config.display_order,
          optional_group_id: config.optional_group_id,
          is_replacement: config.is_replacement || false,
        })
        .select()
        .single();
      
      if (error) {
        toast.error("কনফিগ সংরক্ষণে সমস্যা হয়েছে");
        return;
      }
      
      // Update local state with saved config
      setSubjectConfigs(prev => 
        prev.map(c => 
          c.subject_id === config.subject_id 
            ? { ...c, id: data.id }
            : c
        )
      );
      
      // Update config with ID
      config = { ...config, id: data.id };
    }
    
    setSelectedConfigForQuestions(config);
    setQuestionSelectorOpen(true);
  };

  const handleQuestionsSaved = async () => {
    // Refresh config to update question counts immediately
    setQuestionSelectorOpen(false);
    setSelectedConfigForQuestions(null);
    // Fetch config after dialog closes to ensure fresh data
    setTimeout(async () => {
      await fetchExistingConfig();
    }, 100);
  };

  const usedSubjectIds = subjectConfigs.map((c) => c.subject_id);
  const availableMainSubjects = mainFilteredSubjects.filter((s) => !usedSubjectIds.includes(s.id));

  // Calculate allocated marks
  const allocatedMarks = subjectConfigs.reduce((sum, c) => sum + c.marks_allocation, 0);
  const marksWarning = allocatedMarks !== totalMarks && subjectConfigs.length > 0;

  // Main subjects (mandatory)
  const mainSubjects = subjectConfigs.filter((c) => c.is_mandatory);

  return (
    <div className="space-y-6 border-t pt-6 mt-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base md:text-lg font-semibold flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            টেস্ট পরীক্ষা কনফিগারেশন
          </h3>
          <p className="text-xs md:text-sm text-muted-foreground mt-1">
            মূল ও অপশনাল সাবজেক্ট সেটআপ করুন
          </p>
        </div>
        {marksWarning && (
          <Badge variant="destructive" className="flex items-center gap-1 text-xs">
            <AlertCircle className="w-3 h-3" />
            মার্কস: {allocatedMarks}/{totalMarks}
          </Badge>
        )}
      </div>

      {/* Main Subjects Section */}
      <Card className="border-primary/20 shadow-sm overflow-hidden">
        <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/10 to-transparent border-b border-primary/10">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-sm md:text-base flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary"></span>
                মূল সাবজেক্ট (বাধ্যতামূলক)
              </CardTitle>
              <CardDescription className="text-[11px] md:text-xs mt-0.5">
                সকল শিক্ষার্থীকে এই সাবজেক্টগুলো দিতে হবে
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {/* QB Type filter */}
              <Select value={mainQbType} onValueChange={setMainQbType}>
                <SelectTrigger className="w-[100px] md:w-[130px] h-8 text-xs">
                  <SelectValue placeholder="সব QB" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">সব QB</SelectItem>
                  {qbTypes.map((qb) => (
                    <SelectItem key={qb.id} value={qb.id}>
                      {qb.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" size="sm" onClick={addMainSubject} disabled={availableMainSubjects.length === 0} className="h-8 text-xs">
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span className="hidden sm:inline">সাবজেক্ট</span> যোগ
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-3 md:p-4 space-y-2">
          {mainSubjects.length === 0 ? (
            <div className="text-xs md:text-sm text-muted-foreground text-center py-6 bg-muted/20 rounded-lg border border-dashed border-muted-foreground/20">
              কোনো মূল সাবজেক্ট যোগ করা হয়নি
            </div>
          ) : (
            mainSubjects.map((config) => {
              const globalIndex = subjectConfigs.findIndex(
                (c) => c.subject_id === config.subject_id
              );
              return (
                <SubjectConfigRow
                  key={config.subject_id}
                  config={config}
                  index={globalIndex}
                  subjects={mainFilteredSubjects}
                  usedSubjectIds={usedSubjectIds}
                  onUpdate={updateSubjectConfig}
                  onRemove={removeSubjectConfig}
                  onSelectQuestions={() => openQuestionSelector(config)}
                  examId={examId}
                />
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Optional Groups Section */}
      <Card className="border-orange-500/20 shadow-sm overflow-hidden">
        <CardHeader className="py-3 px-4 bg-gradient-to-r from-orange-500/10 to-transparent border-b border-orange-500/10">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-sm md:text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-orange-500" />
                অপশনাল সাবজেক্ট গ্রুপ
              </CardTitle>
              <CardDescription className="text-[11px] md:text-xs mt-0.5">
                প্রতি গ্রুপ থেকে একটি সাবজেক্ট বাদ/পরিবর্তন করা যাবে
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {/* QB Type filter */}
              <Select value={optionalQbType} onValueChange={setOptionalQbType}>
                <SelectTrigger className="w-[100px] md:w-[130px] h-8 text-xs">
                  <SelectValue placeholder="সব QB" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">সব QB</SelectItem>
                  {qbTypes.map((qb) => (
                    <SelectItem key={qb.id} value={qb.id}>
                      {qb.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" size="sm" variant="outline" onClick={addOptionalGroup} disabled={!examId} className="h-8 text-xs border-orange-500/30 hover:bg-orange-500/10">
                <Plus className="w-3.5 h-3.5 mr-1" />
                গ্রুপ যোগ
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-3 md:p-4 space-y-3">
          {optionalGroups.length === 0 ? (
            <div className="text-xs md:text-sm text-muted-foreground text-center py-6 bg-muted/20 rounded-lg border border-dashed border-muted-foreground/20">
              কোনো অপশনাল গ্রুপ নেই
            </div>
          ) : (
            optionalGroups.map((group) => (
              <TestExamOptionalGroup
                key={group.id}
                group={group}
                examId={examId!}
                subjects={optionalFilteredSubjects}
                subjectConfigs={subjectConfigs}
                usedSubjectIds={usedSubjectIds}
                onConfigUpdate={(newConfigs) => {
                  const existingMandatory = subjectConfigs.filter((c) => c.is_mandatory);
                  const existingOtherOptional = subjectConfigs.filter(
                    (c) => !c.is_mandatory && c.optional_group_id !== group.id
                  );
                  setSubjectConfigs([...existingMandatory, ...existingOtherOptional, ...newConfigs]);
                }}
                onGroupDelete={async () => {
                  await supabase.from("test_exam_optional_groups").delete().eq("id", group.id);
                  setOptionalGroups(optionalGroups.filter((g) => g.id !== group.id));
                  setSubjectConfigs(
                    subjectConfigs.filter((c) => c.optional_group_id !== group.id)
                  );
                  toast.success("গ্রুপ মুছে ফেলা হয়েছে");
                }}
                onSelectQuestions={openQuestionSelector}
              />
            ))
          )}
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" onClick={saveConfig} disabled={loading || !examId} className="bg-gradient-primary">
          {loading ? "সংরক্ষণ হচ্ছে..." : "কনফিগারেশন সংরক্ষণ"}
        </Button>
      </div>

      {/* Question Selector Dialog */}
      {selectedConfigForQuestions && examId && (
        <TestExamQuestionSelector
          open={questionSelectorOpen}
          onOpenChange={setQuestionSelectorOpen}
          examId={examId}
          subjectId={selectedConfigForQuestions.subject_id}
          subjectName={selectedConfigForQuestions.subject_name}
          requiredCount={selectedConfigForQuestions.question_count}
          marksPerQuestion={
            selectedConfigForQuestions.marks_allocation /
            selectedConfigForQuestions.question_count
          }
          onSave={handleQuestionsSaved}
        />
      )}
    </div>
  );
};

// Individual subject config row
interface SubjectConfigRowProps {
  config: SubjectConfig;
  index: number;
  subjects: Subject[];
  usedSubjectIds: string[];
  onUpdate: (index: number, updates: Partial<SubjectConfig>) => void;
  onRemove: (index: number) => void;
  onSelectQuestions: () => void;
  examId: string | null;
}

const SubjectConfigRow = ({
  config,
  index,
  subjects,
  usedSubjectIds,
  onUpdate,
  onRemove,
  onSelectQuestions,
  examId,
}: SubjectConfigRowProps) => {
  const availableForThis = subjects.filter(
    (s) => s.id === config.subject_id || !usedSubjectIds.includes(s.id)
  );

  const questionsComplete = config.selected_question_count >= config.question_count;

  return (
    <div className="flex flex-wrap md:flex-nowrap items-center gap-2 p-2.5 bg-primary/5 rounded-lg border border-primary/20 hover:border-primary/40 transition-all">
      <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab hidden md:block" />

      {/* Subject Select */}
      <Select
        value={config.subject_id}
        onValueChange={(val) => onUpdate(index, { subject_id: val })}
      >
        <SelectTrigger className="flex-1 min-w-[120px] md:w-[150px] md:flex-none h-9 text-sm">
          <SelectValue placeholder="সাবজেক্ট" />
        </SelectTrigger>
        <SelectContent>
          {availableForThis.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Marks & Questions */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-muted-foreground hidden sm:inline">মার্কস:</span>
          <Input
            type="number"
            value={config.marks_allocation}
            onChange={(e) => onUpdate(index, { marks_allocation: parseInt(e.target.value) || 0 })}
            className="w-12 md:w-14 h-8 text-center text-sm px-1"
          />
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-muted-foreground hidden sm:inline">প্রশ্ন:</span>
          <Input
            type="number"
            value={config.question_count}
            onChange={(e) => onUpdate(index, { question_count: parseInt(e.target.value) || 0 })}
            className="w-12 md:w-14 h-8 text-center text-sm px-1"
          />
        </div>
      </div>

      {/* Question Selection Status */}
      <Button
        type="button"
        size="sm"
        variant={questionsComplete ? "outline" : "default"}
        onClick={onSelectQuestions}
        disabled={!examId}
        className={`h-8 text-xs px-2.5 ${
          questionsComplete 
            ? "border-green-500/50 bg-green-500/10 text-green-600 hover:bg-green-500/20" 
            : ""
        }`}
      >
        {questionsComplete ? (
          <CheckCircle className="w-3.5 h-3.5 mr-1 text-green-500" />
        ) : (
          <AlertCircle className="w-3.5 h-3.5 mr-1" />
        )}
        {config.selected_question_count}/{config.question_count}
      </Button>

      {/* Remove */}
      <Button 
        type="button" 
        size="icon" 
        variant="ghost" 
        onClick={() => onRemove(index)} 
        className="text-destructive hover:bg-destructive/10 h-8 w-8"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
};

export default TestExamConfigSection;
