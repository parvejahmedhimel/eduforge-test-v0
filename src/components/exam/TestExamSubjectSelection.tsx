import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { BookOpen, CheckCircle, XCircle, ArrowRight, Shuffle, Info, AlertTriangle } from "lucide-react";

interface SubjectConfig {
  id: string;
  subject_id: string;
  subject_name: string;
  is_mandatory: boolean;
  marks_allocation: number;
  question_count: number;
  display_order: number;
  optional_group_id: string | null;
  is_replacement: boolean;
}

interface OptionalGroup {
  id: string;
  group_name: string;
  allow_replacement: boolean;
  display_order: number;
  subjects: SubjectConfig[];
}

interface Props {
  examId: string;
  onProceed: (selectedSubjects: string[], skippedSubjects: string[], replacements: Record<string, string>) => void;
  onCancel: () => void;
}

const TestExamSubjectSelection = ({ examId, onProceed, onCancel }: Props) => {
  const [loading, setLoading] = useState(true);
  const [mandatorySubjects, setMandatorySubjects] = useState<SubjectConfig[]>([]);
  const [optionalGroups, setOptionalGroups] = useState<OptionalGroup[]>([]);
  const [hasNoConfig, setHasNoConfig] = useState(false);
  
  // Selection state
  const [skippedSubjects, setSkippedSubjects] = useState<string[]>([]);
  const [replacements, setReplacements] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchConfig();
  }, [examId]);

  const fetchConfig = async () => {
    setLoading(true);
    console.log("Fetching config for exam:", examId);

    // Fetch optional groups first
    const { data: groupsData, error: groupsError } = await supabase
      .from("test_exam_optional_groups")
      .select("*")
      .eq("exam_id", examId)
      .order("display_order");

    console.log("Groups data:", groupsData, "Error:", groupsError);

    // Fetch subject configs with subject names
    const { data: configData, error: configError } = await supabase
      .from("test_exam_config")
      .select("*, subjects(name)")
      .eq("exam_id", examId)
      .order("display_order");

    console.log("Config data:", configData, "Error:", configError);

    if (!configData || configData.length === 0) {
      console.log("No config found for exam");
      setHasNoConfig(true);
      setLoading(false);
      return;
    }

    const formattedConfigs: SubjectConfig[] = configData.map((c: any) => ({
      id: c.id,
      subject_id: c.subject_id,
      subject_name: c.subjects?.name || "Unknown Subject",
      is_mandatory: c.is_mandatory,
      marks_allocation: c.marks_allocation,
      question_count: c.question_count,
      display_order: c.display_order,
      optional_group_id: c.optional_group_id,
      is_replacement: c.is_replacement,
    }));

    console.log("Formatted configs:", formattedConfigs);

    // Separate mandatory subjects (those without optional_group_id and is_mandatory=true)
    const mandatory = formattedConfigs.filter((c) => c.is_mandatory && !c.optional_group_id);
    setMandatorySubjects(mandatory);
    console.log("Mandatory subjects:", mandatory);

    // Group optional subjects by group
    if (groupsData && groupsData.length > 0) {
      const groups: OptionalGroup[] = groupsData.map((g: any) => ({
        id: g.id,
        group_name: g.group_name,
        allow_replacement: g.allow_replacement,
        display_order: g.display_order,
        subjects: formattedConfigs.filter((c) => c.optional_group_id === g.id),
      }));
      setOptionalGroups(groups);
      console.log("Optional groups:", groups);
    } else {
      // If no groups, check for non-mandatory subjects without group
      const standaloneOptional = formattedConfigs.filter((c) => !c.is_mandatory && !c.optional_group_id);
      if (standaloneOptional.length > 0) {
        setOptionalGroups([{
          id: "standalone",
          group_name: "অপশনাল সাবজেক্ট",
          allow_replacement: false,
          display_order: 0,
          subjects: standaloneOptional,
        }]);
      }
    }

    setLoading(false);
  };

  const toggleSkipSubject = (subjectId: string, groupId: string) => {
    const group = optionalGroups.find((g) => g.id === groupId);
    if (!group) return;

    // Find if this subject is being skipped or unskipped
    const isCurrentlySkipped = skippedSubjects.includes(subjectId);

    if (isCurrentlySkipped) {
      // Unskip - remove from skipped list
      setSkippedSubjects((prev) => prev.filter((id) => id !== subjectId));
      // Remove any replacement for this subject
      setReplacements((prev) => {
        const updated = { ...prev };
        delete updated[subjectId];
        return updated;
      });
    } else {
      // Skip - only one subject can be skipped per group
      // First remove any existing skipped subject from this group
      const groupSubjectIds = group.subjects.filter(s => !s.is_replacement).map((s) => s.subject_id);
      setSkippedSubjects((prev) => {
        const filtered = prev.filter((id) => !groupSubjectIds.includes(id));
        return [...filtered, subjectId];
      });
    }
  };

  const selectReplacement = (skippedSubjectId: string, replacementSubjectId: string) => {
    setReplacements((prev) => ({
      ...prev,
      [skippedSubjectId]: replacementSubjectId,
    }));
  };

  const handleProceed = () => {
    // Validate replacements - each skipped subject in a group with allow_replacement must have a replacement
    for (const group of optionalGroups) {
      if (!group.allow_replacement) continue;

      const skippedInGroup = skippedSubjects.filter((id) =>
        group.subjects.some((s) => s.subject_id === id && !s.is_replacement)
      );

      const replacementOptions = group.subjects.filter((s) => s.is_replacement);

      for (const skippedId of skippedInGroup) {
        if (replacementOptions.length > 0 && !replacements[skippedId]) {
          toast.error("প্রতিস্থাপন সাবজেক্ট বাছাই করুন");
          return;
        }
      }
    }

    // Get all selected subjects
    const allMandatory = mandatorySubjects.map((s) => s.subject_id);
    const allOptional = optionalGroups.flatMap((g) =>
      g.subjects.filter((s) => !s.is_replacement && !skippedSubjects.includes(s.subject_id)).map((s) => s.subject_id)
    );
    const allReplacements = Object.values(replacements);

    const selectedSubjects = [...allMandatory, ...allOptional, ...allReplacements];

    onProceed(selectedSubjects, skippedSubjects, replacements);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Show message if no config found
  if (hasNoConfig) {
    return (
      <Card className="border-yellow-500/30">
        <CardContent className="pt-8 pb-8 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-yellow-500/20 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-yellow-500" />
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-2">সাবজেক্ট কনফিগারেশন নেই</h3>
            <p className="text-sm text-muted-foreground">
              এই পরীক্ষার জন্য এখনো সাবজেক্ট কনফিগার করা হয়নি। অ্যাডমিনের সাথে যোগাযোগ করুন।
            </p>
          </div>
          <Button variant="outline" onClick={onCancel}>
            ফিরে যান
          </Button>
        </CardContent>
      </Card>
    );
  }

  // If only mandatory subjects and no optional groups, auto-proceed option
  const hasOnlyMandatory = mandatorySubjects.length > 0 && optionalGroups.length === 0;

  // Calculate total marks and questions
  const mandatoryMarks = mandatorySubjects.reduce((sum, s) => sum + s.marks_allocation, 0);
  const mandatoryQuestions = mandatorySubjects.reduce((sum, s) => sum + s.question_count, 0);

  // Optional marks (excluding skipped, adding replacements)
  let optionalMarks = 0;
  let optionalQuestions = 0;
  
  optionalGroups.forEach((group) => {
    group.subjects.forEach((s) => {
      if (s.is_replacement) {
        // Only count if it's selected as replacement
        if (Object.values(replacements).includes(s.subject_id)) {
          optionalMarks += s.marks_allocation;
          optionalQuestions += s.question_count;
        }
      } else if (!skippedSubjects.includes(s.subject_id)) {
        optionalMarks += s.marks_allocation;
        optionalQuestions += s.question_count;
      }
    });
  });

  const totalMarks = mandatoryMarks + optionalMarks;
  const totalQuestions = mandatoryQuestions + optionalQuestions;

  // If only mandatory subjects, show simplified view
  if (hasOnlyMandatory) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              পরীক্ষার সাবজেক্ট
            </CardTitle>
            <CardDescription>
              এই পরীক্ষায় নিচের সাবজেক্টগুলো থাকবে
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {mandatorySubjects.map((subject) => (
                <div
                  key={subject.subject_id}
                  className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="font-medium">{subject.subject_name}</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{subject.marks_allocation} মার্কস</Badge>
                    <Badge variant="outline">{subject.question_count} প্রশ্ন</Badge>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-6 p-4 bg-primary/5 rounded-lg border border-primary/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">মোট</p>
                  <p className="text-xs text-muted-foreground">সকল সাবজেক্ট মিলিয়ে</p>
                </div>
                <div className="flex gap-4 text-center">
                  <div>
                    <p className="text-xl font-bold text-primary">{mandatoryMarks}</p>
                    <p className="text-xs text-muted-foreground">মার্কস</p>
                  </div>
                  <div>
                    <p className="text-xl font-bold text-primary">{mandatoryQuestions}</p>
                    <p className="text-xs text-muted-foreground">প্রশ্ন</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end pt-4 border-t">
          <Button variant="outline" onClick={onCancel}>
            বাতিল করুন
          </Button>
          <Button onClick={handleProceed} className="bg-gradient-primary gap-2">
            পরীক্ষা শুরু করুন
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enhanced Header with summary */}
      <Card className="overflow-hidden border-primary/30 shadow-lg">
        <div className="h-1.5 bg-gradient-primary" />
        <CardContent className="p-0">
          <div className="relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-transparent to-primary/5" />
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-primary/10 to-transparent rounded-full -translate-y-32 translate-x-32 blur-3xl" />
            
            <div className="relative p-4 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
                {/* Left side - Title and description */}
                <div className="space-y-2 md:space-y-3">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 md:px-3 md:py-1.5 rounded-full bg-primary/10 text-primary text-xs md:text-sm font-medium">
                    <BookOpen className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    <span>সাবজেক্ট সিলেকশন</span>
                  </div>
                  <h2 className="text-xl md:text-3xl font-bold">
                    সাবজেক্ট নির্বাচন করুন
                  </h2>
                  <p className="text-sm md:text-base text-muted-foreground max-w-md">
                    আপনার পছন্দ অনুযায়ী অপশনাল সাবজেক্ট বাদ দিন বা পরিবর্তন করুন
                  </p>
                </div>
                
                {/* Right side - Stats */}
                <div className="flex gap-3 md:gap-4">
                  <div className="relative group flex-1 md:flex-none">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/60 rounded-xl md:rounded-2xl blur-sm opacity-20 group-hover:opacity-30 transition-opacity" />
                    <div className="relative bg-background/90 backdrop-blur-sm rounded-xl md:rounded-2xl px-4 md:px-6 py-3 md:py-4 border border-primary/20 text-center min-w-[80px] md:min-w-[100px] hover:border-primary/40 transition-colors">
                      <p className="text-2xl md:text-4xl font-bold bg-gradient-to-br from-primary to-primary/70 bg-clip-text text-transparent">{totalMarks}</p>
                      <p className="text-[10px] md:text-xs text-muted-foreground font-medium mt-0.5 md:mt-1">মোট মার্কস</p>
                    </div>
                  </div>
                  <div className="relative group flex-1 md:flex-none">
                    <div className="absolute inset-0 bg-gradient-to-br from-info to-info/60 rounded-xl md:rounded-2xl blur-sm opacity-20 group-hover:opacity-30 transition-opacity" />
                    <div className="relative bg-background/90 backdrop-blur-sm rounded-xl md:rounded-2xl px-4 md:px-6 py-3 md:py-4 border border-info/20 text-center min-w-[80px] md:min-w-[100px] hover:border-info/40 transition-colors">
                      <p className="text-2xl md:text-4xl font-bold bg-gradient-to-br from-info to-info/70 bg-clip-text text-transparent">{totalQuestions}</p>
                      <p className="text-[10px] md:text-xs text-muted-foreground font-medium mt-0.5 md:mt-1">মোট প্রশ্ন</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Mandatory Subjects */}
      {mandatorySubjects.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-500" />
              বাধ্যতামূলক সাবজেক্ট
            </CardTitle>
            <CardDescription>
              এই সাবজেক্টগুলো সবার জন্য বাধ্যতামূলক
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {mandatorySubjects.map((subject) => (
                <div
                  key={subject.subject_id}
                  className="flex items-center justify-between p-3 bg-green-500/10 rounded-lg border border-green-500/20"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="font-medium">{subject.subject_name}</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{subject.marks_allocation} মার্কস</Badge>
                    <Badge variant="outline">{subject.question_count} প্রশ্ন</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Optional Groups */}
      {optionalGroups.filter(g => g.subjects.length > 0).map((group) => {
        const mainSubjects = group.subjects.filter((s) => !s.is_replacement);
        const replacementSubjects = group.subjects.filter((s) => s.is_replacement);
        const skippedInGroup = skippedSubjects.find((id) =>
          mainSubjects.some((s) => s.subject_id === id)
        );

        // Don't render if no main subjects
        if (mainSubjects.length === 0) return null;

        return (
          <Card key={group.id} className="border-orange-500/30">
            <CardHeader className="pb-3 bg-orange-500/5">
              <CardTitle className="text-base flex items-center gap-2">
                <Shuffle className="w-4 h-4 text-orange-500" />
                {group.group_name}
              </CardTitle>
              <CardDescription className="flex items-center gap-2">
                <Info className="w-3 h-3" />
                {group.allow_replacement
                  ? "যেকোনো একটি সাবজেক্ট বাদ দিয়ে প্রতিস্থাপন বেছে নিন"
                  : "যেকোনো একটি সাবজেক্ট বাদ দিতে পারবেন"}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="space-y-4">
                {/* Select boxes for optional subject selection */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* First Select: Which subject to skip */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">
                      আপনার অপশনাল সাবজেক্ট কোনটি?
                    </Label>
                    <Select
                      value={skippedInGroup || "none"}
                      onValueChange={(value) => {
                        if (value === "none") {
                          // Remove any skipped subject from this group
                          const groupSubjectIds = mainSubjects.map((s) => s.subject_id);
                          setSkippedSubjects((prev) => prev.filter((id) => !groupSubjectIds.includes(id)));
                          // Also remove replacement
                          setReplacements((prev) => {
                            const updated = { ...prev };
                            groupSubjectIds.forEach((id) => delete updated[id]);
                            return updated;
                          });
                        } else {
                          // Skip this subject
                          const groupSubjectIds = mainSubjects.map((s) => s.subject_id);
                          setSkippedSubjects((prev) => {
                            const filtered = prev.filter((id) => !groupSubjectIds.includes(id));
                            return [...filtered, value];
                          });
                          // Clear old replacement
                          setReplacements((prev) => {
                            const updated = { ...prev };
                            groupSubjectIds.forEach((id) => delete updated[id]);
                            return updated;
                          });
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="সাবজেক্ট বাছাই করুন" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">কোনোটি বাদ দিতে চাই না</SelectItem>
                        {mainSubjects.map((subject) => (
                          <SelectItem key={subject.subject_id} value={subject.subject_id}>
                            {subject.subject_name} ({subject.marks_allocation} মার্কস)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Second Select: Replacement subject - only show if a subject is skipped and replacements available */}
                  {group.allow_replacement && skippedInGroup && replacementSubjects.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">
                        কোন সাবজেক্ট দিয়ে পরীক্ষা দিবেন?
                      </Label>
                      <Select
                        value={replacements[skippedInGroup] || ""}
                        onValueChange={(value) => selectReplacement(skippedInGroup, value)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="প্রতিস্থাপন সাবজেক্ট বাছাই করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          {replacementSubjects.map((replacement) => (
                            <SelectItem key={replacement.subject_id} value={replacement.subject_id}>
                              {replacement.subject_name} ({replacement.marks_allocation} মার্কস)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {/* Show current selection summary */}
                <div className="p-3 bg-muted/30 rounded-lg border border-border/50">
                  <p className="text-sm text-muted-foreground mb-2">আপনার সিলেকশন:</p>
                  <div className="flex flex-wrap gap-2">
                    {mainSubjects.filter(s => s.subject_id !== skippedInGroup).map((subject) => (
                      <Badge key={subject.subject_id} variant="secondary" className="gap-1">
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        {subject.subject_name}
                      </Badge>
                    ))}
                    {skippedInGroup && replacements[skippedInGroup] && (
                      <Badge variant="outline" className="gap-1 border-orange-500/50 text-orange-600">
                        <ArrowRight className="w-3 h-3" />
                        {replacementSubjects.find(s => s.subject_id === replacements[skippedInGroup])?.subject_name}
                      </Badge>
                    )}
                    {skippedInGroup && !replacements[skippedInGroup] && group.allow_replacement && (
                      <Badge variant="destructive" className="gap-1">
                        <XCircle className="w-3 h-3" />
                        প্রতিস্থাপন বাছাই করুন
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Action buttons - Fixed on mobile */}
      <div className="md:hidden h-20" /> {/* Spacer for fixed bottom buttons on mobile */}
      <div className="fixed bottom-16 left-0 right-0 p-4 bg-background/95 backdrop-blur-sm border-t z-50 md:relative md:bottom-auto md:left-auto md:right-auto md:p-0 md:bg-transparent md:backdrop-blur-none md:border-t-0 md:z-auto md:pt-4 md:border-t md:border-border">
        <div className="flex gap-3 w-full">
          <Button 
            variant="outline" 
            onClick={onCancel}
            className="flex-1 h-12 text-base"
          >
            বাতিল করুন
          </Button>
          <Button 
            onClick={handleProceed} 
            className="flex-1 h-12 text-base bg-gradient-primary gap-2"
          >
            পরীক্ষা শুরু করুন
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TestExamSubjectSelection;
