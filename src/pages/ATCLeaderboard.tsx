import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import ATCProgressCard from "@/components/dashboard/ATCProgressCard";
import { 
  Trophy, 
  Crown, 
  Medal, 
  Award, 
  TrendingUp,
  Calendar,
  Target,
  User
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format, subDays, subMonths } from "date-fns";

interface LeaderboardEntry {
  user_id: string;
  full_name: string | null;
  profile_photo_url: string | null;
  unicode_id: string;
  avg_progress: number;
  submission_count: number;
  score: number;
}

interface Course {
  id: string;
  name: string;
}

const ATCLeaderboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [courses, setCourses] = useState<Course[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [userStats, setUserStats] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    fetchCourses();
  }, [user]);

  useEffect(() => {
    if (courses.length > 0 || selectedCourse === "all") {
      fetchLeaderboard();
    }
  }, [period, selectedCourse, courses]);

  const fetchCourses = async () => {
    if (!user) return;

    // Get user's enrollments
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select("course_id")
      .eq("user_id", user.id);

    if (!enrollments) {
      setLoading(false);
      return;
    }

    const courseIds = enrollments.map((e) => e.course_id);

    // Get ATC-enabled courses
    const { data: atcSettings } = await supabase
      .from("atc_settings")
      .select("course_id")
      .in("course_id", courseIds)
      .eq("is_enabled", true);

    if (!atcSettings) {
      setLoading(false);
      return;
    }

    const atcCourseIds = atcSettings.map((s) => s.course_id);

    const { data: coursesData } = await supabase
      .from("courses")
      .select("id, name")
      .in("id", atcCourseIds);

    if (coursesData) {
      setCourses(coursesData);
    }
  };

  const fetchLeaderboard = async () => {
    setLoading(true);

    const startDate = period === "weekly" 
      ? format(subDays(new Date(), 7), "yyyy-MM-dd")
      : format(subMonths(new Date(), 1), "yyyy-MM-dd");

    // Build query based on course filter
    let query = supabase
      .from("atc_submissions")
      .select("user_id, progress_percent, course_id")
      .gte("submitted_at", startDate);

    if (selectedCourse !== "all") {
      query = query.eq("course_id", selectedCourse);
    } else if (courses.length > 0) {
      query = query.in("course_id", courses.map((c) => c.id));
    }

    const { data: submissions } = await query;

    if (!submissions || submissions.length === 0) {
      setLeaderboard([]);
      setLoading(false);
      return;
    }

    // Aggregate by user
    const userStats: Record<string, { total: number; count: number }> = {};
    submissions.forEach((sub) => {
      if (!userStats[sub.user_id]) {
        userStats[sub.user_id] = { total: 0, count: 0 };
      }
      userStats[sub.user_id].total += sub.progress_percent;
      userStats[sub.user_id].count += 1;
    });

    // Get user IDs
    const userIds = Object.keys(userStats);

    // Fetch profiles
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, full_name, profile_photo_url, unicode_id")
      .in("user_id", userIds);

    const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);

    // Calculate scores and build leaderboard
    const maxDays = period === "weekly" ? 7 : 30;
    const entries: LeaderboardEntry[] = Object.entries(userStats)
      .map(([userId, stats]) => {
        const profile = profileMap.get(userId);
        const avgProgress = stats.total / stats.count;
        const submissionRate = stats.count / maxDays;
        // Score = (avg_progress * 0.7) + (submission_rate * 100 * 0.3)
        const score = (avgProgress * 0.7) + (submissionRate * 100 * 0.3);
        
        return {
          user_id: userId,
          full_name: profile?.full_name || null,
          profile_photo_url: profile?.profile_photo_url || null,
          unicode_id: profile?.unicode_id || "",
          avg_progress: Math.round(avgProgress),
          submission_count: stats.count,
          score: Math.round(score * 10) / 10,
        };
      })
      .sort((a, b) => b.score - a.score);

    setLeaderboard(entries.slice(0, 50));

    // Find user's rank
    if (user) {
      const userIdx = entries.findIndex((e) => e.user_id === user.id);
      if (userIdx !== -1) {
        setUserRank(userIdx + 1);
        setUserStats(entries[userIdx]);
      } else {
        setUserRank(null);
        setUserStats(null);
      }
    }

    setLoading(false);
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-gray-400" />;
    if (rank === 3) return <Award className="w-5 h-5 text-amber-600" />;
    return null;
  };

  const getRankBg = (rank: number) => {
    if (rank === 1) return "bg-gradient-to-r from-yellow-500/20 to-amber-500/10 border-yellow-500/30";
    if (rank === 2) return "bg-gradient-to-r from-gray-400/20 to-gray-500/10 border-gray-400/30";
    if (rank === 3) return "bg-gradient-to-r from-amber-600/20 to-orange-500/10 border-amber-600/30";
    return "bg-card";
  };

  return (
    <Layout showFooter={false}>
      <div className="min-h-screen pb-20 md:pb-8">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary/10 via-background to-primary/5 border-b border-border/50 py-6">
          <div className="container mx-auto px-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/20">
                <Trophy className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">ATC Leaderboard</h1>
                <p className="text-sm text-muted-foreground">সবচেয়ে নিয়মিত শিক্ষার্থীদের তালিকা</p>
              </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-6 space-y-6">
          {/* Progress Submission Section */}
          <ATCProgressCard />

          {/* Leaderboard Section */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-primary" />
              Leaderboard
            </h2>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Tabs value={period} onValueChange={(v) => setPeriod(v as "weekly" | "monthly")} className="w-full sm:w-auto">
                <TabsList className="w-full sm:w-auto">
                  <TabsTrigger value="weekly" className="flex-1 sm:flex-none gap-2">
                    <Calendar className="w-4 h-4" />
                    Weekly
                  </TabsTrigger>
                  <TabsTrigger value="monthly" className="flex-1 sm:flex-none gap-2">
                    <Calendar className="w-4 h-4" />
                    Monthly
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {courses.length > 1 && (
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Course filter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Courses</SelectItem>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <FullPageLoader />
            </div>
          ) : leaderboard.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">এখনো কোনো submission নেই</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* User's Stats */}
              {userStats && userRank && (
                <Card className="border-primary/30 bg-primary/5">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-primary">#{userRank}</p>
                        <p className="text-xs text-muted-foreground">আপনার rank</p>
                      </div>
                      <div className="flex-1 grid grid-cols-3 gap-4 text-center">
                        <div>
                          <p className="text-xl font-bold">{userStats.avg_progress}%</p>
                          <p className="text-xs text-muted-foreground">Avg Progress</p>
                        </div>
                        <div>
                          <p className="text-xl font-bold">{userStats.submission_count}</p>
                          <p className="text-xs text-muted-foreground">Submissions</p>
                        </div>
                        <div>
                          <p className="text-xl font-bold">{userStats.score}</p>
                          <p className="text-xs text-muted-foreground">Score</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Leaderboard */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-primary" />
                    Top Performers
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {leaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const isCurrentUser = entry.user_id === user?.id;
                    
                    return (
                      <div
                        key={entry.user_id}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl border transition-all",
                          getRankBg(rank),
                          isCurrentUser && "ring-2 ring-primary ring-offset-2 ring-offset-background"
                        )}
                      >
                        <div className="w-8 text-center font-bold">
                          {getRankIcon(rank) || <span className="text-muted-foreground">{rank}</span>}
                        </div>
                        
                        <Avatar className="w-10 h-10 border-2 border-background">
                          <AvatarImage src={entry.profile_photo_url || undefined} />
                          <AvatarFallback className="bg-primary/20 text-primary">
                            {entry.full_name?.charAt(0) || <User className="w-4 h-4" />}
                          </AvatarFallback>
                        </Avatar>
                        
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">
                            {entry.full_name || "Unknown"}
                            {isCurrentUser && <Badge variant="secondary" className="ml-2 text-xs">You</Badge>}
                          </p>
                          <p className="text-xs text-muted-foreground">{entry.unicode_id}</p>
                        </div>
                        
                        <div className="text-right">
                          <p className="font-bold text-primary">{entry.avg_progress}%</p>
                          <p className="text-xs text-muted-foreground">{entry.submission_count} days</p>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ATCLeaderboard;
