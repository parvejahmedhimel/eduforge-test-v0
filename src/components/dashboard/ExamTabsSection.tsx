import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LiveExamCountdown from "@/components/exam/LiveExamCountdown";
import { getExamUrl } from "@/lib/examUrls";
import {
  PlayCircle,
  Target,
  Clock,
  Zap,
  Timer,
  Trophy,
  Sparkles,
  FileText,
} from "lucide-react";

interface Exam {
  id: string;
  name: string;
  slug: string;
  exam_type: string;
  duration_minutes: number;
  total_marks: number;
  start_time: string | null;
  end_time: string | null;
  courses: {
    name: string;
    slug: string;
  };
}

interface ExamTabsSectionProps {
  liveExams: Exam[];
  practiceExams: Exam[];
  canTakeExam: boolean;
  onLiveExamClick: (exam: Exam) => void;
}

const ExamTabsSection = ({
  liveExams,
  practiceExams,
  canTakeExam,
  onLiveExamClick,
}: ExamTabsSectionProps) => {
  if (liveExams.length === 0 && practiceExams.length === 0) return null;

  return (
    <Card className="mb-8 overflow-hidden border-primary/10">
      <CardHeader className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <Zap className="w-5 h-5 text-primary" />
            </div>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full animate-pulse" />
          </div>
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              দ্রুত পরীক্ষা
              <Sparkles className="w-4 h-4 text-primary/60" />
            </CardTitle>
            <CardDescription>আজকের জন্য উপলব্ধ পরীক্ষাসমূহ</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <Tabs defaultValue="live" className="w-full">
          <div className="px-4 pt-4">
            <TabsList className="grid w-full grid-cols-2 h-12 p-1 bg-muted/50 rounded-xl">
              <TabsTrigger
                value="live"
                className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-destructive data-[state=active]:to-destructive/80 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-destructive/25 transition-all duration-300 gap-2"
              >
                <PlayCircle className="w-4 h-4" />
                লাইভ
                {liveExams.length > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-white/20">
                    {liveExams.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="practice"
                className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-primary/25 transition-all duration-300 gap-2"
              >
                <Target className="w-4 h-4" />
                প্র্যাকটিস
                {practiceExams.length > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-white/20">
                    {practiceExams.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="live" className="mt-0 p-4">
            {liveExams.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="relative inline-block mb-4">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-muted/80 to-muted flex items-center justify-center">
                    <Clock className="w-10 h-10 text-muted-foreground/50" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                    <span className="text-lg">😴</span>
                  </div>
                </div>
                <p className="text-muted-foreground font-medium">বর্তমানে কোনো লাইভ পরীক্ষা নেই</p>
                <p className="text-sm text-muted-foreground/70 mt-1">নতুন লাইভ পরীক্ষার জন্য অপেক্ষা করুন</p>
              </div>
            ) : (
              <div className="space-y-3">
                {liveExams.map((exam, index) => {
                  const isTestExam = exam.exam_type === "test";
                  return (
                    <div
                      key={exam.id}
                      className={`group relative overflow-hidden rounded-xl border p-4 hover:shadow-lg transition-all duration-300 animate-fade-in ${
                        isTestExam 
                          ? "border-info/30 bg-gradient-to-r from-info/10 via-info/5 to-transparent hover:border-info/50 hover:shadow-info/10"
                          : "border-destructive/30 bg-gradient-to-r from-destructive/10 via-destructive/5 to-transparent hover:border-destructive/50 hover:shadow-destructive/10"
                      }`}
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      {/* Live/Test Indicator */}
                      <div className="absolute top-3 right-3">
                        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white text-xs font-medium ${
                          isTestExam ? "bg-info" : "bg-destructive"
                        }`}>
                          <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                          {isTestExam ? "TEST" : "LIVE"}
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="relative flex-shrink-0">
                          <div className={`p-3 rounded-xl group-hover:scale-110 transition-transform duration-300 ${
                            isTestExam 
                              ? "bg-gradient-to-br from-info/20 to-info/10"
                              : "bg-gradient-to-br from-destructive/20 to-destructive/10"
                          }`}>
                            {isTestExam ? (
                              <FileText className="w-6 h-6 text-info" />
                            ) : (
                              <PlayCircle className="w-6 h-6 text-destructive" />
                            )}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className={`font-semibold text-base line-clamp-1 transition-colors ${
                            isTestExam ? "group-hover:text-info" : "group-hover:text-destructive"
                          }`}>
                            {exam.name}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-1">
                            {exam.courses.name}
                          </p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Timer className="w-3.5 h-3.5" />
                              {exam.duration_minutes} মিনিট
                            </div>
                            <div className="flex items-center gap-1">
                              <Trophy className="w-3.5 h-3.5" />
                              {exam.total_marks} মার্কস
                            </div>
                          </div>
                          {exam.end_time && (
                            <div className="mt-2">
                              <LiveExamCountdown endTime={exam.end_time} variant="compact" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end">
                        {canTakeExam ? (
                          <Button
                            onClick={() => onLiveExamClick(exam)}
                            className={`shadow-lg gap-2 ${
                              isTestExam 
                                ? "bg-gradient-to-r from-info to-info/80 hover:from-info/90 hover:to-info/70 shadow-info/25"
                                : "bg-gradient-to-r from-destructive to-destructive/80 hover:from-destructive/90 hover:to-destructive/70 shadow-destructive/25"
                            }`}
                          >
                            {isTestExam ? (
                              <FileText className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4" />
                            )}
                            এখনই দিন
                          </Button>
                        ) : (
                          <Badge variant="secondary" className="text-sm py-1.5">
                            প্রোফাইল সম্পূর্ণ করুন
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="practice" className="mt-0 p-4">
            {practiceExams.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="relative inline-block mb-4">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-muted/80 to-muted flex items-center justify-center">
                    <Target className="w-10 h-10 text-muted-foreground/50" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                    <span className="text-lg">📚</span>
                  </div>
                </div>
                <p className="text-muted-foreground font-medium">কোনো প্র্যাক্টিস পরীক্ষা নেই</p>
                <p className="text-sm text-muted-foreground/70 mt-1">কোর্সে এনরোল করে প্র্যাক্টিস শুরু করুন</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {practiceExams.map((exam, index) => {
                  const examUrl = getExamUrl(exam.courses.slug, exam.slug, exam.exam_type);
                  const isTestExam = exam.exam_type === "test";
                  
                  return (
                    <div
                      key={exam.id}
                      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-br from-card to-muted/20 p-4 hover:shadow-lg transition-all duration-300 animate-fade-in ${
                        isTestExam 
                          ? "border-info/30 hover:border-info/50 hover:shadow-info/5" 
                          : "border-border hover:border-primary/50 hover:shadow-primary/5"
                      }`}
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2.5 rounded-xl group-hover:scale-110 transition-transform duration-300 ${
                          isTestExam 
                            ? "bg-gradient-to-br from-info/20 to-info/10" 
                            : "bg-gradient-to-br from-primary/20 to-primary/10"
                        }`}>
                          {isTestExam ? (
                            <FileText className="w-5 h-5 text-info" />
                          ) : (
                            <Target className="w-5 h-5 text-primary" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className={`font-medium text-sm line-clamp-2 transition-colors ${
                              isTestExam ? "group-hover:text-info" : "group-hover:text-primary"
                            }`}>
                              {exam.name}
                            </h3>
                            <Badge 
                              variant={isTestExam ? "outline" : "secondary"} 
                              className={`text-[10px] shrink-0 ${isTestExam ? "border-info text-info" : ""}`}
                            >
                              {isTestExam ? "টেস্ট" : "প্র্যাক্টিস"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {exam.courses.name}
                          </p>
                          <div className="flex items-center justify-between mt-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{exam.duration_minutes} মি.</span>
                              <span>•</span>
                              <span>{exam.total_marks} মার্কস</span>
                            </div>
                            {canTakeExam ? (
                              <Link to={examUrl}>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className={`h-7 px-2 text-xs ${
                                    isTestExam 
                                      ? "hover:bg-info/10 hover:text-info" 
                                      : "hover:bg-primary/10 hover:text-primary"
                                  }`}
                                >
                                  শুরু করুন
                                </Button>
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default ExamTabsSection;
