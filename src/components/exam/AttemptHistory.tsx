import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { bn } from "date-fns/locale";
import { History, TrendingUp, TrendingDown, Minus, Trophy } from "lucide-react";

interface Attempt {
  id: string;
  score: number;
  correct_count: number;
  wrong_count: number;
  ended_at: string;
}

interface AttemptHistoryProps {
  attempts: Attempt[];
  totalMarks: number;
  currentAttemptId?: string;
}

const AttemptHistory = ({ attempts, totalMarks, currentAttemptId }: AttemptHistoryProps) => {
  if (attempts.length <= 1) {
    return null;
  }

  // Sort by date descending (newest first)
  const sortedAttempts = [...attempts].sort(
    (a, b) => new Date(b.ended_at).getTime() - new Date(a.ended_at).getTime()
  );

  // Find best score
  const bestScore = Math.max(...attempts.map((a) => a.score));

  // Calculate improvement trend
  const getTrend = (index: number) => {
    if (index >= sortedAttempts.length - 1) return null;
    const current = sortedAttempts[index].score;
    const previous = sortedAttempts[index + 1].score;
    if (current > previous) return "up";
    if (current < previous) return "down";
    return "same";
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <History className="w-5 h-5 text-primary" />
          পূর্ববর্তী প্রচেষ্টা ({attempts.length}টি)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sortedAttempts.map((attempt, index) => {
            const percentage = Math.round((attempt.score / totalMarks) * 100);
            const trend = getTrend(index);
            const isBest = attempt.score === bestScore;
            const isCurrent = attempt.id === currentAttemptId;

            return (
              <div
                key={attempt.id}
                className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                  isCurrent
                    ? "bg-primary/10 border border-primary/20"
                    : "bg-muted/50 hover:bg-muted"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="text-center min-w-[40px]">
                    <span className="text-lg font-bold text-muted-foreground">
                      #{sortedAttempts.length - index}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {attempt.score}/{totalMarks}
                      </span>
                      {isBest && (
                        <Badge variant="default" className="text-xs gap-1">
                          <Trophy className="w-3 h-3" />
                          সেরা
                        </Badge>
                      )}
                      {isCurrent && (
                        <Badge variant="secondary" className="text-xs">
                          বর্তমান
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(attempt.ended_at), "dd MMM yyyy, hh:mm a", { locale: bn })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="flex items-center gap-1">
                      <span className="text-sm text-success">{attempt.correct_count}✓</span>
                      <span className="text-muted-foreground">/</span>
                      <span className="text-sm text-destructive">{attempt.wrong_count}✗</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={percentage >= 80 ? "default" : percentage >= 50 ? "secondary" : "destructive"}
                    >
                      {percentage}%
                    </Badge>
                    {trend === "up" && (
                      <TrendingUp className="w-4 h-4 text-success" />
                    )}
                    {trend === "down" && (
                      <TrendingDown className="w-4 h-4 text-destructive" />
                    )}
                    {trend === "same" && (
                      <Minus className="w-4 h-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-primary">{bestScore}</p>
            <p className="text-xs text-muted-foreground">সর্বোচ্চ নম্বর</p>
          </div>
          <div>
            <p className="text-2xl font-bold">
              {Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)}
            </p>
            <p className="text-xs text-muted-foreground">গড় নম্বর</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{attempts.length}</p>
            <p className="text-xs text-muted-foreground">মোট প্রচেষ্টা</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default AttemptHistory;
