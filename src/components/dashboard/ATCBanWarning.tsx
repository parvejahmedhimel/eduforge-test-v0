import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Ban } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { bn } from "date-fns/locale";

interface ATCBan {
  id: string;
  course_id: string;
  course_name: string;
  ban_start: string;
  ban_end: string;
  reason: string;
}

interface ATCBanWarningProps {
  bans: ATCBan[];
  variant?: "full" | "compact";
}

const ATCBanWarning = ({ bans, variant = "full" }: ATCBanWarningProps) => {
  if (bans.length === 0) return null;

  const getRemainingTime = (banEnd: string) => {
    return formatDistanceToNow(new Date(banEnd), { addSuffix: false, locale: bn });
  };

  if (variant === "compact") {
    return (
      <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-center gap-3">
        <Ban className="w-5 h-5 text-destructive shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-destructive">
            আপনি {bans.length}টি কোর্সে সাময়িক ব্যান হয়েছেন
          </p>
          <p className="text-xs text-muted-foreground truncate">
            ATC নিয়মিত submit করুন
          </p>
        </div>
      </div>
    );
  }

  return (
    <Card className="border-destructive/50 bg-destructive/5">
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6 text-destructive" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-destructive mb-2">
              ATC ব্যান সক্রিয়
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              আপনি নিয়মিত ATC submit না করায় সাময়িকভাবে কিছু সুবিধা থেকে বঞ্চিত হয়েছেন।
              ব্যান শেষ হলে নিয়মিত submit করুন।
            </p>

            <div className="space-y-3">
              {bans.map((ban) => (
                <div
                  key={ban.id}
                  className="bg-background rounded-lg p-3 border border-border"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-medium text-sm">{ban.course_name}</span>
                    <Badge variant="destructive" className="text-xs">
                      <Clock className="w-3 h-3 mr-1" />
                      {getRemainingTime(ban.ban_end)} বাকি
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{ban.reason}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-muted rounded-lg">
              <h4 className="text-sm font-medium mb-2">ব্যান থাকাকালীন যা করতে পারবেন না:</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• এই কোর্সের পরীক্ষায় অংশগ্রহণ</li>
                <li>• এই কোর্সের প্রশ্ন ব্যাংক অ্যাক্সেস</li>
                <li>• নতুন ATC submit</li>
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ATCBanWarning;
