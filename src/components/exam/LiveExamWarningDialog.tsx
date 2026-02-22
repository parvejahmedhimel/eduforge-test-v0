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
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Target } from "lucide-react";

interface LiveExamWarningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  examName: string;
  duration: number;
  totalMarks: number;
  endTime?: string | null;
}

const LiveExamWarningDialog = ({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  examName,
  duration,
  totalMarks,
  endTime,
}: LiveExamWarningDialogProps) => {
  const getRemainingTime = () => {
    if (!endTime) return null;
    const diff = new Date(endTime).getTime() - Date.now();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return { hours, minutes };
  };

  const remaining = getRemainingTime();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="mx-auto w-16 h-16 rounded-full bg-warning/20 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-warning" />
          </div>
          <AlertDialogTitle className="text-center">
            লাইভ পরীক্ষা শুরু করতে চান?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center space-y-4">
            <p className="font-medium text-foreground">{examName}</p>
            
            <div className="flex items-center justify-center gap-4 py-3">
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-primary" />
                <span>{duration} মিনিট</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Target className="w-4 h-4 text-primary" />
                <span>{totalMarks} মার্কস</span>
              </div>
            </div>

            {remaining && (
              <div className="bg-destructive/10 text-destructive rounded-lg p-3 text-sm">
                <p className="font-medium">⚠️ এই পরীক্ষা শেষ হতে বাকি:</p>
                <p className="text-lg font-bold mt-1">
                  {remaining.hours > 0 && `${remaining.hours} ঘন্টা `}
                  {remaining.minutes} মিনিট
                </p>
              </div>
            )}

            <div className="space-y-2 text-left bg-muted/50 rounded-lg p-3">
              <p className="text-sm font-medium text-foreground">⚠️ গুরুত্বপূর্ণ:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• এটি একটি লাইভ পরীক্ষা</li>
                <li>• একবার শুরু করলে টাইমার চালু হয়ে যাবে</li>
                <li>• নির্ধারিত সময়ের মধ্যে শেষ করতে হবে</li>
                <li>• পুনরায় দেওয়া যাবে না</li>
              </ul>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel 
            className="w-full sm:w-auto"
            onClick={onCancel}
          >
            বাতিল
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="w-full sm:w-auto bg-gradient-primary hover:opacity-90"
          >
            হ্যাঁ, শুরু করুন
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default LiveExamWarningDialog;
