import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle } from "lucide-react";
import MathText from "@/components/MathText";
import {
  isCorrectAnswer,
  normalizeOptionKey,
  normalizeQuestionOptions,
} from "@/lib/questionOptions";
import { cn } from "@/lib/utils";

interface Question {
  id: string;
  question_text: string;
  options: unknown;
  correct_answer: string;
  explanation?: string | null;
  is_latex?: boolean;
  subjects?: { name: string } | null;
  image_url?: string | null;
}

interface QuestionCardProps {
  question: Question;
  index: number;
  userAnswer?: string;
  showAnswer?: boolean;
  showResult?: boolean; // Show correct/wrong status
  timeSpent?: number;
  variant?: 'default' | 'review' | 'practice';
  className?: string;
}

const formatTime = (seconds: number) => {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
};

const QuestionCard = ({ 
  question, 
  index, 
  userAnswer, 
  showAnswer = false, 
  showResult = false,
  timeSpent,
  variant = 'default',
  className 
}: QuestionCardProps) => {
  const normalizedOptions = normalizeQuestionOptions(question.options);
  const correctKey = normalizeOptionKey(question.correct_answer);
  const userKey = normalizeOptionKey(userAnswer);
  
  const isCorrect = userAnswer 
    ? isCorrectAnswer(userAnswer, question.correct_answer, question.options) 
    : false;
  const isSkipped = !userKey;

  // Determine card border color based on result
  const getBorderClass = () => {
    if (!showResult) return "";
    if (isSkipped) return "border-l-4 border-l-muted-foreground";
    if (isCorrect) return "border-l-4 border-l-success";
    return "border-l-4 border-l-destructive";
  };

  return (
    <div className={cn(
      "bg-card rounded-xl border overflow-hidden",
      getBorderClass(),
      className
    )}>
      <div className="p-4 md:p-5">
        {/* Question Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center font-semibold text-sm">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {question.subjects?.name && (
                  <Badge variant="default" className="bg-primary/90 text-xs">
                    {question.subjects.name}
                  </Badge>
                )}
                {timeSpent && (
                  <Badge variant="secondary" className="text-xs">
                    ⏱ {formatTime(timeSpent)}
                  </Badge>
                )}
              </div>
              <div className="font-medium leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
                <MathText text={question.question_text} />
              </div>
            </div>
          </div>
          
          {/* Result Badge */}
          {showResult && (
            <div className="flex-shrink-0">
              {isSkipped ? (
                <Badge variant="secondary" className="gap-1">
                  স্কিপ
                </Badge>
              ) : isCorrect ? (
                <Badge className="bg-success text-white gap-1">
                  <CheckCircle className="w-3 h-3" />
                  সঠিক
                </Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="w-3 h-3" />
                  ভুল
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Question Image */}
        {question.image_url && (
          <div className="mb-4 ml-11">
            <img 
              src={question.image_url} 
              alt="Question image" 
              className="max-w-full h-auto rounded-lg border"
              style={{ maxHeight: '200px' }}
            />
          </div>
        )}

        {/* Options Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-0 md:ml-11">
          {normalizedOptions.map((option) => {
            const isCorrectOption = correctKey === option.key;
            const isUserAnswer = userKey === option.key || 
              (userAnswer ? String(userAnswer).trim() === option.value : false);
            
            // Also check if correct answer matches by value
            const isCorrectByValue = question.correct_answer 
              ? String(question.correct_answer).trim() === option.value 
              : false;
            const isActuallyCorrect = isCorrectOption || isCorrectByValue;

            // Determine option styling
            let optionClass = "flex items-start gap-3 p-3 rounded-lg border transition-all ";
            let labelClass = "w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-sm font-bold ";
            
            if (showAnswer || showResult) {
              if (isActuallyCorrect) {
                optionClass += "bg-success/10 border-success/50 ";
                labelClass += "bg-success text-white ";
              } else if (isUserAnswer && showResult && !isCorrect) {
                optionClass += "bg-destructive/10 border-destructive/50 ";
                labelClass += "bg-destructive text-white ";
              } else {
                optionClass += "bg-muted/30 border-border hover:bg-muted/50 ";
                labelClass += "bg-muted text-muted-foreground ";
              }
            } else {
              optionClass += "bg-muted/30 border-border ";
              labelClass += "bg-muted text-muted-foreground ";
            }

            return (
              <div key={option.key} className={optionClass}>
                <span className={labelClass}>
                  {option.key.toUpperCase()}
                </span>
                <span className="flex-1 text-sm pt-0.5" style={{ overflowWrap: 'anywhere' }}>
                  <MathText text={option.value} />
                </span>
                {(showAnswer || showResult) && isActuallyCorrect && (
                  <CheckCircle className="w-5 h-5 text-success shrink-0 mt-0.5" />
                )}
                {showResult && isUserAnswer && !isCorrect && (
                  <XCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                )}
              </div>
            );
          })}
        </div>

        {/* Explanation */}
        {(showAnswer || showResult) && question.explanation && (
          <div className="mt-4 ml-0 md:ml-11 p-4 rounded-lg bg-primary/5 border border-primary/20">
            <p className="text-sm font-semibold text-primary mb-2">ব্যাখ্যা:</p>
            <div className="text-sm text-muted-foreground leading-relaxed" style={{ overflowWrap: 'anywhere' }}>
              <MathText text={question.explanation} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuestionCard;
