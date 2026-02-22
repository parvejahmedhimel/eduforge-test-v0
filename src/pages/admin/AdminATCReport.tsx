import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { 
  ShieldOff, 
  Users, 
  Activity, 
  Clock, 
  AlertTriangle,
  CheckCircle,
  Ban,
  Unlock,
  Search,
  User,
  Calendar,
  Eye,
} from "lucide-react";
import { differenceInHours, format } from "date-fns";

interface Course {
  id: string;
  name: string;
}

interface ATCBan {
  id: string;
  user_id: string;
  course_id: string;
  ban_start: string;
  ban_end: string;
  reason: string;
  is_active: boolean;
  created_at: string;
  profile?: {
    full_name: string | null;
    unicode_id: string;
    email: string | null;
  };
  course?: {
    name: string;
  };
}

interface ATCSubmission {
  id: string;
  user_id: string;
  course_id: string;
  progress_percent: number;
  notes: string | null;
  submitted_at: string;
  created_at: string;
  profile?: {
    full_name: string | null;
    unicode_id: string;
  };
  course?: {
    name: string;
  };
}

interface ATCSettings {
  id: string;
  course_id: string;
  is_enabled: boolean;
  min_weekly_submissions: number;
  ban_duration_days: number;
  course?: {
    name: string;
  };
}

interface UserATCDetail {
  user_id: string;
  full_name: string | null;
  unicode_id: string;
  email: string | null;
  submissions: ATCSubmission[];
  bans: ATCBan[];
  thisWeekCount: number;
}

/** Get Sat-Fri window for the current week */
function getCurrentWeekWindow(): { start: Date; end: Date } {
  const now = new Date();
  const dayOfWeek = now.getUTCDay();
  const daysSinceSat = (dayOfWeek + 1) % 7;
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - daysSinceSat);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}

const AdminATCReport = () => {
  const [loading, setLoading] = useState(true);
  const [activeBans, setActiveBans] = useState<ATCBan[]>([]);
  const [allBans, setAllBans] = useState<ATCBan[]>([]);
  const [submissions, setSubmissions] = useState<ATCSubmission[]>([]);
  const [atcSettings, setAtcSettings] = useState<ATCSettings[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [unbanning, setUnbanning] = useState<string | null>(null);

  // User search/filter state
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedUserDetail, setSelectedUserDetail] = useState<UserATCDetail | null>(null);
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [loadingUserDetail, setLoadingUserDetail] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [bansRes, submissionsRes, settingsRes, coursesRes] = await Promise.all([
      supabase
        .from("atc_bans")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("atc_submissions")
        .select("*")
        .order("submitted_at", { ascending: false })
        .limit(100),
      supabase
        .from("atc_settings")
        .select("*")
        .eq("is_enabled", true),
      supabase
        .from("courses")
        .select("id, name")
        .eq("is_active", true),
    ]);

    // Fetch profiles for bans
    if (bansRes.data) {
      const userIds = [...new Set(bansRes.data.map((b) => b.user_id))];
      const courseIds = [...new Set(bansRes.data.map((b) => b.course_id))];
      
      const [profilesRes, banCoursesRes] = await Promise.all([
        supabase.from("profiles").select("user_id, full_name, unicode_id, email").in("user_id", userIds),
        supabase.from("courses").select("id, name").in("id", courseIds),
      ]);

      const profilesMap = new Map(profilesRes.data?.map((p) => [p.user_id, p]) || []);
      const coursesMap = new Map(banCoursesRes.data?.map((c) => [c.id, c]) || []);

      const bansWithDetails = bansRes.data.map((ban) => ({
        ...ban,
        profile: profilesMap.get(ban.user_id),
        course: coursesMap.get(ban.course_id),
      }));

      setActiveBans(bansWithDetails.filter((b) => b.is_active && new Date(b.ban_end) > new Date()));
      setAllBans(bansWithDetails);
    }

    // Fetch profiles for submissions
    if (submissionsRes.data) {
      const userIds = [...new Set(submissionsRes.data.map((s) => s.user_id))];
      const courseIds = [...new Set(submissionsRes.data.map((s) => s.course_id))];
      
      const [profilesRes, subCoursesRes] = await Promise.all([
        supabase.from("profiles").select("user_id, full_name, unicode_id").in("user_id", userIds),
        supabase.from("courses").select("id, name").in("id", courseIds),
      ]);

      const profilesMap = new Map(profilesRes.data?.map((p) => [p.user_id, p]) || []);
      const coursesMap = new Map(subCoursesRes.data?.map((c) => [c.id, c]) || []);

      setSubmissions(
        submissionsRes.data.map((sub) => ({
          ...sub,
          profile: profilesMap.get(sub.user_id),
          course: coursesMap.get(sub.course_id),
        }))
      );
    }

    // Fetch course names for settings
    if (settingsRes.data) {
      const courseIds = settingsRes.data.map((s) => s.course_id);
      const { data: settingsCourses } = await supabase
        .from("courses")
        .select("id, name")
        .in("id", courseIds);

      const coursesMap = new Map(settingsCourses?.map((c) => [c.id, c]) || []);
      setAtcSettings(
        settingsRes.data.map((s) => ({
          ...s,
          course: coursesMap.get(s.course_id),
        }))
      );
    }

    if (coursesRes.data) setCourses(coursesRes.data);
    setLoading(false);
  };

  const handleUnban = async (banId: string) => {
    setUnbanning(banId);
    
    const { error } = await supabase
      .from("atc_bans")
      .update({ is_active: false })
      .eq("id", banId);

    if (error) {
      toast.error("Unban করতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউজার unban হয়েছে");
      fetchData();
    }
    
    setUnbanning(null);
  };

  const getRemainingTime = (banEnd: string) => {
    const hours = differenceInHours(new Date(banEnd), new Date());
    if (hours < 1) return "< ১ ঘন্টা";
    if (hours < 24) return `${hours} ঘন্টা`;
    return `${Math.ceil(hours / 24)} দিন`;
  };

  // User search handler
  const handleUserSearch = async () => {
    if (!userSearchQuery.trim()) return;
    setSearchingUsers(true);

    const query = userSearchQuery.trim();
    const { data, error } = await supabase
      .from("profiles")
      .select("user_id, full_name, unicode_id, email")
      .or(`full_name.ilike.%${query}%,unicode_id.ilike.%${query}%,email.ilike.%${query}%`)
      .limit(20);

    if (error) {
      toast.error("সার্চে সমস্যা হয়েছে");
    } else {
      setUserSearchResults(data || []);
    }
    setSearchingUsers(false);
  };

  // Load user ATC detail
  const loadUserDetail = async (userId: string, profile: any) => {
    setLoadingUserDetail(true);
    setUserDetailOpen(true);

    const { start: weekStart, end: weekEnd } = getCurrentWeekWindow();

    const [subsRes, bansRes, weekSubsRes] = await Promise.all([
      supabase
        .from("atc_submissions")
        .select("*")
        .eq("user_id", userId)
        .order("submitted_at", { ascending: false })
        .limit(50),
      supabase
        .from("atc_bans")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("atc_submissions")
        .select("id")
        .eq("user_id", userId)
        .gte("submitted_at", weekStart.toISOString())
        .lte("submitted_at", weekEnd.toISOString()),
    ]);

    // Enrich submissions with course names
    const courseIds = [...new Set([
      ...(subsRes.data || []).map((s) => s.course_id),
      ...(bansRes.data || []).map((b) => b.course_id),
    ])];

    const { data: courseData } = await supabase
      .from("courses")
      .select("id, name")
      .in("id", courseIds.length > 0 ? courseIds : ["__none__"]);

    const coursesMap = new Map(courseData?.map((c) => [c.id, c]) || []);

    setSelectedUserDetail({
      user_id: userId,
      full_name: profile.full_name,
      unicode_id: profile.unicode_id,
      email: profile.email,
      submissions: (subsRes.data || []).map((s) => ({
        ...s,
        course: coursesMap.get(s.course_id),
      })),
      bans: (bansRes.data || []).map((b) => ({
        ...b,
        course: coursesMap.get(b.course_id),
      })),
      thisWeekCount: weekSubsRes.data?.length || 0,
    });

    setLoadingUserDetail(false);
  };

  const filteredSubmissions = selectedCourse === "all" 
    ? submissions 
    : submissions.filter((s) => s.course_id === selectedCourse);

  const { start: weekStart, end: weekEnd } = getCurrentWeekWindow();

  return (
    <AdminLayout title="ATC Report" description="Activity Tracking ও Ban ম্যানেজমেন্ট (শনিবার-শুক্রবার সাইকেল)">
      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Current Week Info */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-3 flex-wrap">
                <Calendar className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium">
                  চলতি সপ্তাহ: {format(weekStart, "dd MMM")} (শনিবার) — {format(weekEnd, "dd MMM")} (শুক্রবার)
                </span>
                <Badge variant="secondary" className="text-xs">
                  শুক্রবার রাতে চেক হবে
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-destructive/10">
                    <Ban className="w-5 h-5 text-destructive" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{activeBans.length}</p>
                    <p className="text-xs text-muted-foreground">Active Bans</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Activity className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{submissions.length}</p>
                    <p className="text-xs text-muted-foreground">Recent Submissions</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-500/10">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{atcSettings.length}</p>
                    <p className="text-xs text-muted-foreground">ATC Courses</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-orange-500/10">
                    <AlertTriangle className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{allBans.length}</p>
                    <p className="text-xs text-muted-foreground">Total Bans</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="active-bans">
            <TabsList className="w-full md:w-auto">
              <TabsTrigger value="active-bans" className="flex items-center gap-2">
                <ShieldOff className="w-4 h-4" />
                Active Bans ({activeBans.length})
              </TabsTrigger>
              <TabsTrigger value="submissions" className="flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Submissions
              </TabsTrigger>
              <TabsTrigger value="user-search" className="flex items-center gap-2">
                <Search className="w-4 h-4" />
                User Search
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                ATC Courses
              </TabsTrigger>
            </TabsList>

            {/* Active Bans Tab */}
            <TabsContent value="active-bans" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Active Bans</CardTitle>
                </CardHeader>
                <CardContent>
                  {activeBans.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Unlock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>কোনো active ban নেই</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>Course</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Remaining</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activeBans.map((ban) => (
                          <TableRow key={ban.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">{ban.profile?.full_name || "Unknown"}</p>
                                <p className="text-xs text-muted-foreground">{ban.profile?.unicode_id}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{ban.course?.name || "Unknown"}</Badge>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-muted-foreground">{ban.reason}</span>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-orange-500" />
                                <span className="text-sm font-medium">{getRemainingTime(ban.ban_end)}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => loadUserDetail(ban.user_id, ban.profile || { full_name: null, unicode_id: "", email: null })}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleUnban(ban.id)}
                                  disabled={unbanning === ban.id}
                                >
                                  {unbanning === ban.id ? (
                                    <LoadingSpinner size="sm" />
                                  ) : (
                                    <>
                                      <Unlock className="w-4 h-4 mr-1" />
                                      Unban
                                    </>
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Submissions Tab */}
            <TabsContent value="submissions" className="mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Recent Submissions</CardTitle>
                  <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Filter by course" />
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
                </CardHeader>
                <CardContent>
                  {filteredSubmissions.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>কোনো submission নেই</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>Course</TableHead>
                          <TableHead>Progress</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSubmissions.map((sub) => (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">{sub.profile?.full_name || "Unknown"}</p>
                                <p className="text-xs text-muted-foreground">{sub.profile?.unicode_id}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{sub.course?.name || "Unknown"}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-primary rounded-full"
                                    style={{ width: `${sub.progress_percent}%` }}
                                  />
                                </div>
                                <span className="text-sm font-medium">{sub.progress_percent}%</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm">{format(new Date(sub.submitted_at), "dd MMM yyyy")}</span>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-muted-foreground truncate max-w-[150px] block">
                                {sub.notes || "-"}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* User Search Tab */}
            <TabsContent value="user-search" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">ইউজার ATC ডিটেইলস</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="নাম, ইউনিকোড আইডি, বা ইমেইল দিয়ে খুঁজুন..."
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleUserSearch()}
                        className="pl-9"
                      />
                    </div>
                    <Button onClick={handleUserSearch} disabled={searchingUsers}>
                      {searchingUsers ? <LoadingSpinner size="sm" /> : "খুঁজুন"}
                    </Button>
                  </div>

                  {userSearchResults.length > 0 && (
                    <div className="space-y-2">
                      {userSearchResults.map((user) => (
                        <div
                          key={user.user_id}
                          className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                              <User className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium text-sm">{user.full_name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{user.unicode_id} • {user.email}</p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => loadUserDetail(user.user_id, user)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            ডিটেইলস
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {userSearchQuery && userSearchResults.length === 0 && !searchingUsers && (
                    <div className="text-center py-6 text-muted-foreground">
                      <User className="w-10 h-10 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">কোনো ইউজার পাওয়া যায়নি</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ATC Courses Tab */}
            <TabsContent value="settings" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">ATC-Enabled Courses</CardTitle>
                </CardHeader>
                <CardContent>
                  {atcSettings.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>কোনো course এ ATC enable নেই</p>
                      <p className="text-sm mt-1">Course Settings থেকে ATC enable করুন</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Course</TableHead>
                          <TableHead>Min Weekly</TableHead>
                          <TableHead>Ban Duration</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {atcSettings.map((setting) => (
                          <TableRow key={setting.id}>
                            <TableCell>
                              <p className="font-medium">{setting.course?.name || "Unknown"}</p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">{setting.min_weekly_submissions} দিন/সপ্তাহ</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{setting.ban_duration_days} দিন</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="default" className="bg-primary/10 text-primary hover:bg-primary/20">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Active
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* User Detail Dialog */}
          <Dialog open={userDetailOpen} onOpenChange={setUserDetailOpen}>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <User className="w-5 h-5" />
                  {selectedUserDetail?.full_name || "ইউজার"} — ATC ডিটেইলস
                </DialogTitle>
              </DialogHeader>

              {loadingUserDetail ? (
                <div className="flex justify-center py-8">
                  <LoadingSpinner size="lg" />
                </div>
              ) : selectedUserDetail ? (
                <div className="space-y-6">
                  {/* User Info */}
                  <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 border">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold">{selectedUserDetail.full_name}</p>
                      <p className="text-sm text-muted-foreground">{selectedUserDetail.unicode_id} • {selectedUserDetail.email}</p>
                    </div>
                    <div className="ml-auto text-right">
                      <p className="text-2xl font-bold text-primary">{selectedUserDetail.thisWeekCount}</p>
                      <p className="text-xs text-muted-foreground">এই সপ্তাহের submissions</p>
                    </div>
                  </div>

                  {/* Ban History */}
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Ban className="w-4 h-4 text-destructive" />
                      Ban ইতিহাস ({selectedUserDetail.bans.length})
                    </h4>
                    {selectedUserDetail.bans.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">কোনো ban নেই</p>
                    ) : (
                      <div className="space-y-2">
                        {selectedUserDetail.bans.map((ban) => (
                          <div key={ban.id} className="flex items-center justify-between p-3 rounded-lg border text-sm">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant={ban.is_active ? "destructive" : "secondary"} className="text-xs">
                                  {ban.is_active ? "Active" : "Expired"}
                                </Badge>
                                <Badge variant="outline" className="text-xs">{ban.course?.name}</Badge>
                              </div>
                              <p className="text-muted-foreground text-xs">{ban.reason}</p>
                            </div>
                            <div className="text-right text-xs text-muted-foreground">
                              <p>{format(new Date(ban.ban_start), "dd MMM yyyy")}</p>
                              <p>→ {format(new Date(ban.ban_end), "dd MMM yyyy")}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Submission History */}
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-primary" />
                      সাম্প্রতিক Submissions ({selectedUserDetail.submissions.length})
                    </h4>
                    {selectedUserDetail.submissions.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">কোনো submission নেই</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Course</TableHead>
                            <TableHead>Progress</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Notes</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedUserDetail.submissions.map((sub) => (
                            <TableRow key={sub.id}>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">{sub.course?.name || "Unknown"}</Badge>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm font-medium">{sub.progress_percent}%</span>
                              </TableCell>
                              <TableCell>
                                <span className="text-xs">{format(new Date(sub.submitted_at), "dd MMM yyyy, hh:mm a")}</span>
                              </TableCell>
                              <TableCell>
                                <span className="text-xs text-muted-foreground">{sub.notes || "-"}</span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                </div>
              ) : null}
            </DialogContent>
          </Dialog>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminATCReport;
