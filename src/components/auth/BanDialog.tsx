import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ShieldX, AlertTriangle } from "lucide-react";

interface BanDialogProps {
  open: boolean;
  onClose: () => void;
  banReason: string | null;
  courseName?: string | null;
}

const BanDialog = ({ open, onClose, banReason, courseName }: BanDialogProps) => {
  return (
    <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader className="space-y-4">
          {/* Ban Icon */}
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldX className="w-8 h-8 text-destructive" />
          </div>

          <AlertDialogTitle className="text-center text-xl">
            আপনার অ্যাকাউন্ট ব্যান করা হয়েছে
          </AlertDialogTitle>

          <AlertDialogDescription className="text-center space-y-4">
            <p className="text-muted-foreground">
              আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে। আপনি এই মুহূর্তে প্ল্যাটফর্মে প্রবেশ করতে পারবেন না।
            </p>

            {/* Ban Reason Box */}
            {banReason && (
              <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-4 text-left">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-medium text-foreground text-sm">ব্যান এর কারণ:</p>
                    <p className="text-sm text-muted-foreground">{banReason}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Course Info if ATC ban */}
            {courseName && (
              <div className="bg-warning/10 border border-warning/20 rounded-lg p-4 text-left">
                <p className="text-sm text-warning-foreground">
                  <span className="font-medium">সংশ্লিষ্ট কোর্স:</span> {courseName}
                </p>
              </div>
            )}

            <p className="text-xs text-muted-foreground pt-2">
              যদি মনে করেন এটি ভুলবশত হয়েছে, অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="sm:justify-center">
          <Button onClick={onClose} variant="outline" className="min-w-[120px]">
            বুঝেছি
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default BanDialog;
