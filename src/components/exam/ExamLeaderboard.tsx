import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Trophy, Medal, Crown, Award, Users, Download, FileSpreadsheet } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface LeaderboardEntry {
  rank: number;
  unicode_id: string;
  full_name: string | null;
  score: number;
  correct_count: number;
  profile_photo_url?: string | null;
}

interface ExamLeaderboardProps {
  entries: LeaderboardEntry[];
  currentUserUnicodeId?: string;
  showMerit: boolean;
  examType?: string;
  examName?: string;
}

const ExamLeaderboard = ({ entries, currentUserUnicodeId, showMerit, examType, examName }: ExamLeaderboardProps) => {
  const { isAdmin, isModerator } = useAuth();
  const canDownload = isAdmin || isModerator;

  const handleDownloadCSV = () => {
    if (entries.length === 0) {
      toast.error("ডাউনলোড করার মতো ডেটা নেই");
      return;
    }

    const headers = ["র‍্যাংক", "আইডি", "নাম", "স্কোর", "সঠিক উত্তর"];
    const csvContent = [
      headers.join(","),
      ...entries.map(entry => 
        [
          entry.rank,
          entry.unicode_id,
          `"${entry.full_name || 'অজানা'}"`,
          entry.score,
          entry.correct_count
        ].join(",")
      )
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `merit-list-${examName || "exam"}-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("CSV ফাইল ডাউনলোড হয়েছে");
  };

  if (!showMerit) {
    return (
      <Card className="border-muted">
        <CardContent className="p-6 text-center">
          <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">মেরিট লিস্ট প্রকাশিত হয়নি</h3>
          <p className="text-muted-foreground">
            অ্যাডমিন মেরিট পাবলিক করলে এখানে র‍্যাংকিং দেখা যাবে।
          </p>
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card className="border-muted">
        <CardContent className="p-6 text-center">
          <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">এই পরীক্ষায় কোনো মেরিট ডেটা নেই</p>
        </CardContent>
      </Card>
    );
  }

  // Get top 3 for special display
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3, 50);

  const typeLabel = examType === "test" ? "টেস্ট" : examType === "live" ? "লাইভ" : "";

  // Compact row component for top 3
  const TopRankRow = ({ entry, rank }: { entry: LeaderboardEntry; rank: number }) => {
    const isCurrentUser = entry.unicode_id === currentUserUnicodeId;
    
    const getRankStyle = () => {
      if (rank === 1) return { bg: "bg-warning/20", border: "border-warning/50", rankBg: "bg-warning", icon: <Crown className="w-3.5 h-3.5" /> };
      if (rank === 2) return { bg: "bg-muted/40", border: "border-muted-foreground/40", rankBg: "bg-muted-foreground", icon: <Medal className="w-3.5 h-3.5" /> };
      return { bg: "bg-orange-500/20", border: "border-orange-500/50", rankBg: "bg-orange-500", icon: <Award className="w-3.5 h-3.5" /> };
    };
    
    const style = getRankStyle();
    
    return (
      <div className={`flex items-center gap-3 p-3 rounded-xl border ${style.border} ${style.bg} ${
        isCurrentUser ? "ring-2 ring-primary/40" : ""
      }`}>
        {/* Rank Badge */}
        <div className={`w-8 h-8 rounded-full ${style.rankBg} text-background flex items-center justify-center font-bold text-sm shrink-0`}>
          {rank}
        </div>
        
        {/* Avatar */}
        <Avatar className="w-10 h-10 shrink-0 ring-2 ring-background">
          <AvatarImage src={entry.profile_photo_url || undefined} alt={entry.full_name || "User"} />
          <AvatarFallback className="bg-muted font-semibold text-sm">
            {entry.full_name?.charAt(0) || "?"}
          </AvatarFallback>
        </Avatar>
        
        {/* Name & ID */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-sm truncate">{entry.full_name || "অজানা"}</p>
            {isCurrentUser && (
              <Badge variant="default" className="text-[10px] px-1.5 py-0 h-4">আপনি</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate">{entry.unicode_id}</p>
        </div>
        
        {/* Score */}
        <div className="text-right shrink-0">
          <p className={`text-lg font-bold ${rank === 1 ? "text-warning" : ""}`}>{entry.score}</p>
          <p className="text-[10px] text-muted-foreground">{entry.correct_count} সঠিক</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Merit List Card */}
      <Card className="overflow-hidden">
        <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/10 via-warning/10 to-primary/10 border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="w-4 h-4 text-warning" />
              {typeLabel} মেরিট লিস্ট
            </CardTitle>
            
            {/* Admin Download Button */}
            {canDownload && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadCSV}
                className="gap-2 text-xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                CSV ডাউনলোড
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-3 md:p-4 space-y-2">
          {/* Top 3 - Compact rows */}
          {top3.map((entry, index) => (
            <TopRankRow key={entry.unicode_id} entry={entry} rank={index + 1} />
          ))}
        </CardContent>
      </Card>

      {/* Rest of the list */}
      {rest.length > 0 && (
        <Card>
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="w-4 h-4" />
              অন্যান্য অংশগ্রহণকারী ({rest.length} জন)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 md:p-4 space-y-2">
            {rest.map((entry) => {
              const isCurrentUser = entry.unicode_id === currentUserUnicodeId;
              
              return (
                <div
                  key={entry.unicode_id}
                  className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all ${
                    isCurrentUser
                      ? "bg-primary/10 border-primary/30 ring-1 ring-primary/20"
                      : "bg-muted/20 border-transparent hover:bg-muted/40"
                  }`}
                >
                  {/* Rank */}
                  <div className="w-7 h-7 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold text-xs shrink-0">
                    {entry.rank}
                  </div>
                  
                  {/* Avatar */}
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarImage src={entry.profile_photo_url || undefined} alt={entry.full_name || "User"} />
                    <AvatarFallback className="bg-muted text-muted-foreground font-semibold text-xs">
                      {entry.full_name?.charAt(0) || "?"}
                    </AvatarFallback>
                  </Avatar>
                  
                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-medium text-sm truncate">{entry.full_name || "অজানা"}</p>
                      {isCurrentUser && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0 h-4">আপনি</Badge>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate">{entry.unicode_id}</p>
                  </div>
                  
                  {/* Score */}
                  <div className="text-right shrink-0">
                    <p className="font-bold text-sm">{entry.score}</p>
                    <p className="text-[10px] text-muted-foreground">{entry.correct_count} সঠিক</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ExamLeaderboard;
