import { Card, CardContent } from "@/components/ui/card";
import { MinusCircle } from "lucide-react";
import QuestionCard from "./QuestionCard";

interface Question {
  id: string;
  question_text: string;
  options: unknown;
  correct_answer: string;
  explanation?: string;
  is_latex?: boolean;
  subjects?: { name: string } | null;
  image_url?: string | null;
}

interface AnswerReviewProps {
  questions: Question[];
  answers: Record<string, string>;
  showCorrectAnswers: boolean;
}

const AnswerReview = ({ questions, answers, showCorrectAnswers }: AnswerReviewProps) => {
  if (!showCorrectAnswers) {
    return (
      <Card className="border-warning/50 bg-warning/5">
        <CardContent className="p-6 text-center">
          <MinusCircle className="w-12 h-12 mx-auto text-warning mb-4" />
          <h3 className="font-semibold text-lg mb-2">উত্তর এখনও দেখা যাবে না</h3>
          <p className="text-muted-foreground">
            এই লাইভ পরীক্ষার উত্তর ও ব্যাখ্যা পরীক্ষার সময় শেষ হওয়ার পর দেখা যাবে।
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((question, index) => (
        <QuestionCard
          key={question.id}
          question={question}
          index={index}
          userAnswer={answers[question.id]}
          showAnswer
          showResult
        />
      ))}
    </div>
  );
};

export default AnswerReview;
