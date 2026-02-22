import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, XCircle, MinusCircle, SkipForward } from "lucide-react";
import QuestionCard from "./QuestionCard";
import {
  isCorrectAnswer,
  normalizeOptionKey,
} from "@/lib/questionOptions";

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

type FilterTab = 'all' | 'correct' | 'wrong' | 'skipped';

interface AnswerReviewTabsProps {
  questions: Question[];
  answers: Record<string, string>;
  showCorrectAnswers: boolean;
  timePerQuestion?: Record<string, number>;
}

const AnswerReviewTabs = ({ questions, answers, showCorrectAnswers, timePerQuestion }: AnswerReviewTabsProps) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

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

  // Categorize questions
  const categorizedQuestions = questions.map((question, index) => {
    const userAnswer = answers[question.id];
    const isCorrect = isCorrectAnswer(userAnswer, question.correct_answer, question.options);
    const isSkipped = !normalizeOptionKey(userAnswer);
    
    return {
      question,
      index,
      userAnswer,
      isCorrect,
      isSkipped,
      isWrong: !isSkipped && !isCorrect,
    };
  });

  const correctCount = categorizedQuestions.filter(q => q.isCorrect).length;
  const wrongCount = categorizedQuestions.filter(q => q.isWrong).length;
  const skippedCount = categorizedQuestions.filter(q => q.isSkipped).length;

  const filteredQuestions = categorizedQuestions.filter(q => {
    switch (activeTab) {
      case 'correct': return q.isCorrect;
      case 'wrong': return q.isWrong;
      case 'skipped': return q.isSkipped;
      default: return true;
    }
  });

  const tabs: { key: FilterTab; label: string; count: number; color: string; icon: React.ReactNode }[] = [
    { key: 'all', label: 'সব', count: questions.length, color: 'bg-muted', icon: null },
    { key: 'correct', label: 'সঠিক', count: correctCount, color: 'bg-success/10 text-success', icon: <CheckCircle className="w-3 h-3" /> },
    { key: 'wrong', label: 'ভুল', count: wrongCount, color: 'bg-destructive/10 text-destructive', icon: <XCircle className="w-3 h-3" /> },
    { key: 'skipped', label: 'স্কিপ', count: skippedCount, color: 'bg-muted-foreground/10 text-muted-foreground', icon: <SkipForward className="w-3 h-3" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-primary text-primary-foreground'
                : `${tab.color} hover:opacity-80`
            }`}
          >
            {tab.icon}
            {tab.label}
            <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs ${
              activeTab === tab.key ? 'bg-primary-foreground/20' : 'bg-background/50'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Questions */}
      {filteredQuestions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">এই ক্যাটাগরিতে কোনো প্রশ্ন নেই</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map(({ question, index, userAnswer }) => (
            <QuestionCard
              key={question.id}
              question={question}
              index={index}
              userAnswer={userAnswer}
              showAnswer
              showResult
              timeSpent={timePerQuestion?.[question.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default AnswerReviewTabs;
