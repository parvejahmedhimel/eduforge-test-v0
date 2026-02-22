import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { toast } from "sonner";
import { Plus, Trash2, ChevronDown, ChevronUp, GripVertical, CheckCircle, AlertCircle, Settings, RefreshCw } from "lucide-react";

interface Subject {
  id: string;
  name: string;
  question_bank_type_id?: string | null;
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
  group: OptionalGroup;
  examId: string;
  subjects: Subject[];
  subjectConfigs: SubjectConfig[];
  usedSubjectIds: string[];
  onConfigUpdate: (configs: SubjectConfig[]) => void;
  onGroupDelete: () => void;
  onSelectQuestions: (config: SubjectConfig) => void;
}

const TestExamOptionalGroup = ({
  group,
  examId,
  subjects,
  subjectConfigs,
  usedSubjectIds,
  onConfigUpdate,
  onGroupDelete,
  onSelectQuestions,
}: Props) => {
  const [isOpen, setIsOpen] = useState(true);
  const [groupName, setGroupName] = useState(group.group_name);
  
  // Separate optional and replacement configs
  const allGroupConfigs = subjectConfigs.filter((c) => c.optional_group_id === group.id);
  const [localOptionalConfigs, setLocalOptionalConfigs] = useState<SubjectConfig[]>(
    allGroupConfigs.filter((c) => !c.is_replacement)
  );
  const [localReplacementConfigs, setLocalReplacementConfigs] = useState<SubjectConfig[]>(
    allGroupConfigs.filter((c) => c.is_replacement)
  );

  // Sync from parent when subjectConfigs changes
  useEffect(() => {
    const groupConfigs = subjectConfigs.filter((c) => c.optional_group_id === group.id);
    setLocalOptionalConfigs(groupConfigs.filter((c) => !c.is_replacement));
    setLocalReplacementConfigs(groupConfigs.filter((c) => c.is_replacement));
  }, [subjectConfigs, group.id]);

  const updateParent = (optConfigs: SubjectConfig[], replConfigs: SubjectConfig[]) => {
    onConfigUpdate([...optConfigs, ...replConfigs]);
  };

  const updateGroupSettings = async () => {
    await supabase
      .from("test_exam_optional_groups")
      .update({ group_name: groupName })
      .eq("id", group.id);
    toast.success("গ্রুপ সেটিংস আপডেট হয়েছে");
  };

  // Add optional subject
  const addOptionalSubject = () => {
    const usedIds = [...usedSubjectIds, ...localOptionalConfigs.map(c => c.subject_id), ...localReplacementConfigs.map(c => c.subject_id)];
    const available = subjects.filter((s) => !usedIds.includes(s.id));

    if (available.length === 0) {
      toast.error("কোনো সাবজেক্ট অবশিষ্ট নেই");
      return;
    }

    const newSubject = available[0];
    const newConfig: SubjectConfig = {
      subject_id: newSubject.id,
      subject_name: newSubject.name,
      is_mandatory: false,
      marks_allocation: 25,
      question_count: 10,
      display_order: localOptionalConfigs.length,
      optional_group_id: group.id,
      selected_question_count: 0,
      is_replacement: false,
    };

    const updated = [...localOptionalConfigs, newConfig];
    setLocalOptionalConfigs(updated);
    updateParent(updated, localReplacementConfigs);
  };

  // Add replacement subject
  const addReplacementSubject = () => {
    const usedIds = [...usedSubjectIds, ...localOptionalConfigs.map(c => c.subject_id), ...localReplacementConfigs.map(c => c.subject_id)];
    const available = subjects.filter((s) => !usedIds.includes(s.id));

    if (available.length === 0) {
      toast.error("কোনো সাবজেক্ট অবশিষ্ট নেই");
      return;
    }

    // Get marks from first optional subject
    const defaultMarks = localOptionalConfigs[0]?.marks_allocation || 25;
    const defaultQuestions = localOptionalConfigs[0]?.question_count || 10;

    const newSubject = available[0];
    const newConfig: SubjectConfig = {
      subject_id: newSubject.id,
      subject_name: newSubject.name,
      is_mandatory: false,
      marks_allocation: defaultMarks,
      question_count: defaultQuestions,
      display_order: localReplacementConfigs.length,
      optional_group_id: group.id,
      selected_question_count: 0,
      is_replacement: true,
    };

    const updated = [...localReplacementConfigs, newConfig];
    setLocalReplacementConfigs(updated);
    updateParent(localOptionalConfigs, updated);
  };

  const updateOptionalConfig = (index: number, updates: Partial<SubjectConfig>) => {
    const updated = [...localOptionalConfigs];
    updated[index] = { ...updated[index], ...updates };

    if (updates.subject_id) {
      const subject = subjects.find((s) => s.id === updates.subject_id);
      updated[index].subject_name = subject?.name || "অজানা";
    }

    setLocalOptionalConfigs(updated);
    updateParent(updated, localReplacementConfigs);
  };

  const updateReplacementConfig = (index: number, updates: Partial<SubjectConfig>) => {
    const updated = [...localReplacementConfigs];
    updated[index] = { ...updated[index], ...updates };

    if (updates.subject_id) {
      const subject = subjects.find((s) => s.id === updates.subject_id);
      updated[index].subject_name = subject?.name || "অজানা";
    }

    setLocalReplacementConfigs(updated);
    updateParent(localOptionalConfigs, updated);
  };

  const removeOptionalConfig = (index: number) => {
    const updated = localOptionalConfigs.filter((_, i) => i !== index);
    setLocalOptionalConfigs(updated);
    updateParent(updated, localReplacementConfigs);
    toast.success("সাবজেক্ট মুছে ফেলা হয়েছে");
  };

  const removeReplacementConfig = (index: number) => {
    const updated = localReplacementConfigs.filter((_, i) => i !== index);
    setLocalReplacementConfigs(updated);
    updateParent(localOptionalConfigs, updated);
    toast.success("সাবজেক্ট মুছে ফেলা হয়েছে");
  };

  const allUsedInGroup = [...localOptionalConfigs.map(c => c.subject_id), ...localReplacementConfigs.map(c => c.subject_id)];

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border border-border/60 rounded-xl overflow-hidden bg-card/50 backdrop-blur-sm">
        {/* Header */}
        <CollapsibleTrigger asChild>
          <div className="flex items-center justify-between p-3 md:p-4 cursor-pointer hover:bg-muted/40 transition-colors bg-gradient-to-r from-orange-500/5 to-transparent">
            <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
              <div className={`p-1.5 rounded-lg transition-transform ${isOpen ? 'rotate-180' : ''} bg-orange-500/10`}>
                <ChevronDown className="w-4 h-4 text-orange-500" />
              </div>
              <span className="font-semibold text-sm md:text-base truncate">{groupName}</span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Badge variant="outline" className="text-[10px] md:text-xs bg-orange-500/10 border-orange-500/30 text-orange-600 dark:text-orange-400">
                  {localOptionalConfigs.length} অপশনাল
                </Badge>
                {localReplacementConfigs.length > 0 && (
                  <Badge variant="outline" className="text-[10px] md:text-xs bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400">
                    {localReplacementConfigs.length} রিপ্লেসমেন্ট
                  </Badge>
                )}
              </div>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                if (confirm("এই গ্রুপ মুছে ফেলতে চান?")) {
                  onGroupDelete();
                }
              }}
              className="text-destructive hover:bg-destructive/10 h-8 w-8"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="p-3 md:p-4 border-t border-border/50 space-y-4">
            {/* Group Name Settings - Compact */}
            <div className="flex items-center gap-2 p-2.5 bg-muted/40 rounded-lg">
              <Input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="h-9 flex-1 text-sm"
                placeholder="গ্রুপের নাম"
              />
              <Button type="button" size="sm" variant="secondary" onClick={updateGroupSettings} className="h-9 px-3">
                <Settings className="w-3.5 h-3.5 mr-1.5" />
                সেভ
              </Button>
            </div>

            {/* Optional Subjects Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Label className="text-sm font-semibold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                    অপশনাল সাবজেক্ট
                  </Label>
                  <p className="text-[11px] text-muted-foreground mt-0.5">User এখান থেকে একটি বাদ দিতে পারবে</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={addOptionalSubject} className="h-8 text-xs border-orange-500/30 hover:bg-orange-500/10">
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden sm:inline">অপশনাল</span> যোগ
                </Button>
              </div>

              {localOptionalConfigs.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-muted/20 rounded-lg border border-dashed border-muted-foreground/20">
                  কোনো অপশনাল সাবজেক্ট নেই
                </div>
              ) : (
                <div className="space-y-2">
                  {localOptionalConfigs.map((config, idx) => (
                    <SubjectRow
                      key={`opt-${config.subject_id}-${idx}`}
                      config={config}
                      index={idx}
                      subjects={subjects}
                      usedSubjectIds={[...usedSubjectIds, ...allUsedInGroup.filter(id => id !== config.subject_id)]}
                      onUpdate={updateOptionalConfig}
                      onRemove={removeOptionalConfig}
                      onSelectQuestions={() => onSelectQuestions(config)}
                      examId={examId}
                      variant="optional"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Replacement Subjects Section */}
            <div className="space-y-2.5 pt-3 border-t border-dashed border-border/50">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Label className="text-sm font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                    রিপ্লেসমেন্ট সাবজেক্ট
                  </Label>
                  <p className="text-[11px] text-muted-foreground mt-0.5">বাদ দেওয়া সাবজেক্টের বদলে এখান থেকে নিতে পারবে</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={addReplacementSubject} className="h-8 text-xs border-blue-500/30 hover:bg-blue-500/10">
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span className="hidden sm:inline">রিপ্লেসমেন্ট</span> যোগ
                </Button>
              </div>

              {localReplacementConfigs.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4 bg-blue-500/5 rounded-lg border border-dashed border-blue-500/20">
                  কোনো রিপ্লেসমেন্ট সাবজেক্ট নেই
                </div>
              ) : (
                <div className="space-y-2">
                  {localReplacementConfigs.map((config, idx) => (
                    <SubjectRow
                      key={`repl-${config.subject_id}-${idx}`}
                      config={config}
                      index={idx}
                      subjects={subjects}
                      usedSubjectIds={[...usedSubjectIds, ...allUsedInGroup.filter(id => id !== config.subject_id)]}
                      onUpdate={updateReplacementConfig}
                      onRemove={removeReplacementConfig}
                      onSelectQuestions={() => onSelectQuestions(config)}
                      examId={examId}
                      variant="replacement"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Info - Compact */}
            <div className="flex items-start gap-2 p-2.5 bg-primary/5 rounded-lg text-[11px] md:text-xs text-primary border border-primary/10">
              <span className="text-base leading-none">💡</span>
              <span>User অপশনাল থেকে একটি সাবজেক্ট বাদ দিলে রিপ্লেসমেন্ট থেকে একটি বেছে নিতে পারবে</span>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

// Subject row component
interface SubjectRowProps {
  config: SubjectConfig;
  index: number;
  subjects: Subject[];
  usedSubjectIds: string[];
  onUpdate: (index: number, updates: Partial<SubjectConfig>) => void;
  onRemove: (index: number) => void;
  onSelectQuestions: () => void;
  examId: string;
  variant: "optional" | "replacement";
}

const SubjectRow = ({
  config,
  index,
  subjects,
  usedSubjectIds,
  onUpdate,
  onRemove,
  onSelectQuestions,
  examId,
  variant,
}: SubjectRowProps) => {
  const availableForThis = subjects.filter(
    (s) => s.id === config.subject_id || !usedSubjectIds.includes(s.id)
  );

  const questionsComplete = config.selected_question_count >= config.question_count;
  const isOptional = variant === "optional";
  const accentColor = isOptional ? "orange" : "blue";

  return (
    <div className={`flex flex-wrap md:flex-nowrap items-center gap-2 p-2.5 rounded-lg border transition-all
      ${isOptional 
        ? "bg-orange-500/5 border-orange-500/20 hover:border-orange-500/40" 
        : "bg-blue-500/5 border-blue-500/20 hover:border-blue-500/40"
      }`}
    >
      <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab hidden md:block" />

      {/* Subject Select - Full width on mobile */}
      <Select
        value={config.subject_id}
        onValueChange={(val) => onUpdate(index, { subject_id: val })}
      >
        <SelectTrigger className="flex-1 min-w-[120px] md:w-[140px] md:flex-none h-9 text-sm">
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

      {/* Marks & Questions - Inline compact */}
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

      {/* Question Selection Status - Compact badge style */}
      <Button
        type="button"
        size="sm"
        variant={questionsComplete ? "outline" : "default"}
        onClick={onSelectQuestions}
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

export default TestExamOptionalGroup;