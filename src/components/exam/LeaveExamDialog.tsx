import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle } from "lucide-react";

interface LeaveExamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmLeave: () => void;
  answeredCount: number;
  totalQuestions: number;
}

const LeaveExamDialog = ({
  open,
  onOpenChange,
  onConfirmLeave,
  answeredCount,
  totalQuestions,
}: LeaveExamDialogProps) => {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-destructive" />
            </div>
            <AlertDialogTitle>পরীক্ষা থেকে বের হতে চান?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="space-y-2">
            <p>
              আপনি যদি এখন বের হন, আপনার উত্তর সংরক্ষিত হবে কিন্তু পরীক্ষা সাবমিট হবে না।
            </p>
            <p className="font-medium">
              বর্তমান অবস্থা: {answeredCount}/{totalQuestions} প্রশ্নের উত্তর দেওয়া হয়েছে
            </p>
            {answeredCount < totalQuestions && (
              <p className="text-warning">
                সতর্কতা: {totalQuestions - answeredCount} টি প্রশ্নের উত্তর এখনও দেওয়া হয়নি!
              </p>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>পরীক্ষায় থাকুন</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirmLeave}
            className="bg-destructive hover:bg-destructive/90"
          >
            বের হয়ে যান
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default LeaveExamDialog;
