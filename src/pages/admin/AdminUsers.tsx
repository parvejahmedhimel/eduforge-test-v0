import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Search, Shield, Eye, Ban, Trash2, UserCheck, BookOpen, X, Award, Download } from "lucide-react";
import { generateCertificateId, generateCertificate } from "@/lib/certificateGenerator";
import { useSiteSettings } from "@/hooks/useSiteSettings";

interface User {
  id: string;
  user_id: string;
  unicode_id: string;
  roll_number: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  class: string | null;
  profile_photo_url: string | null;
  created_at: string;
  is_banned: boolean | null;
  banned_at: string | null;
  ban_reason: string | null;
}

interface UserRole {
  id: string;
  user_id: string;
  role: string;
}

interface UserEnrollment {
  id: string;
  course_id: string;
  enrolled_at: string;
  courses: {
    name: string;
    slug: string;
  };
}

interface UserCertificate {
  id: string;
  certificate_id: string;
  completed_at: string;
  course_id: string;
  courses: {
    name: string;
  };
}

const AdminUsers = () => {
  const { settings } = useSiteSettings();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [removeEnrollmentDialogOpen, setRemoveEnrollmentDialogOpen] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [userEnrollments, setUserEnrollments] = useState<UserEnrollment[]>([]);
  const [enrollmentToRemove, setEnrollmentToRemove] = useState<UserEnrollment | null>(null);
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [userToAction, setUserToAction] = useState<User | null>(null);
  const [userCertificates, setUserCertificates] = useState<UserCertificate[]>([]);
  const [selectedCourseForCert, setSelectedCourseForCert] = useState<string>("");
  const [issuingCert, setIssuingCert] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState<string | null>(null);

  // Download certificate PDF
  const downloadCertificate = async (cert: UserCertificate) => {
    if (!selectedUser) return;
    setDownloadingCert(cert.id);
    
    try {
      await generateCertificate({
        studentName: selectedUser.full_name || "Student",
        courseName: cert.courses?.name || "Course",
        completionDate: cert.completed_at,
        certificateId: cert.certificate_id,
        siteName: settings?.general?.site_name || "SolveSphere",
        logoUrl: settings?.general?.logo_url || "/logo.png",
      });
      toast.success("সার্টিফিকেট ডাউনলোড হচ্ছে");
    } catch (error) {
      toast.error("সার্টিফিকেট ডাউনলোড করতে সমস্যা");
    }
    setDownloadingCert(null);
  };

  const fetchData = async () => {
    const [usersRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
    ]);

    if (usersRes.data) setUsers(usersRes.data as unknown as User[]);
    if (rolesRes.data) setRoles(rolesRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getUserRoles = (userId: string) => {
    return roles.filter((r) => r.user_id === userId).map((r) => r.role);
  };

  const addRole = async (userId: string, role: "admin" | "moderator" | "student") => {
    setSaving(true);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) {
      if (error.code === "23505") {
        toast.error("এই রোল ইতিমধ্যে আছে");
      } else {
        toast.error("রোল যোগ করতে সমস্যা হয়েছে");
      }
    } else {
      toast.success("রোল যোগ হয়েছে");
      fetchData();
    }
    setSaving(false);
  };

  const removeRole = async (userId: string, role: "admin" | "moderator" | "student") => {
    if (role === "student") {
      toast.error("স্টুডেন্ট রোল মুছা যাবে না");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role);
    
    if (error) {
      toast.error("রোল মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("রোল মুছে ফেলা হয়েছে");
      fetchData();
    }
    setSaving(false);
  };

  const banUser = async () => {
    if (!userToAction) return;
    setSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        is_banned: true,
        banned_at: new Date().toISOString(),
        ban_reason: banReason || "নীতিমালা লঙ্ঘন",
      } as any)
      .eq("user_id", userToAction.user_id);

    if (error) {
      toast.error("ব্যান করতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউজার ব্যান করা হয়েছে");
      setBanDialogOpen(false);
      setBanReason("");
      setUserToAction(null);
      setSelectedUser(null);
      fetchData();
    }
    setSaving(false);
  };

  const unbanUser = async (user: User) => {
    setSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        is_banned: false,
        banned_at: null,
        ban_reason: null,
      } as any)
      .eq("user_id", user.user_id);

    if (error) {
      toast.error("আনব্যান করতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউজার আনব্যান হয়েছে");
      fetchData();
    }
    setSaving(false);
  };

  const deleteUser = async () => {
    if (!userToAction) return;
    setSaving(true);

    // Delete all related data first
    const userId = userToAction.user_id;
    
    // Delete enrollments
    await supabase.from("enrollments").delete().eq("user_id", userId);
    
    // Delete payments
    await supabase.from("payments").delete().eq("user_id", userId);
    
    // Delete exam attempts
    await supabase.from("exam_attempts").delete().eq("user_id", userId);
    
    // Delete user roles
    await supabase.from("user_roles").delete().eq("user_id", userId);
    
    // Delete profile
    const { error } = await supabase.from("profiles").delete().eq("user_id", userId);

    if (error) {
      toast.error("ইউজার মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("ইউজার এবং সংশ্লিষ্ট সকল ডেটা মুছে ফেলা হয়েছে");
      setDeleteDialogOpen(false);
      setUserToAction(null);
      setSelectedUser(null);
      fetchData();
    }
    setSaving(false);
  };

  const openBanDialog = (user: User) => {
    setUserToAction(user);
    setBanDialogOpen(true);
  };

  const openDeleteDialog = (user: User) => {
    setUserToAction(user);
    setDeleteDialogOpen(true);
  };

  const fetchUserEnrollments = async (userId: string) => {
    setLoadingEnrollments(true);
    
    const [enrollmentsRes, certificatesRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id, course_id, enrolled_at, courses(name, slug)")
        .eq("user_id", userId)
        .order("enrolled_at", { ascending: false }),
      supabase
        .from("course_completions")
        .select("id, certificate_id, completed_at, course_id, courses(name)")
        .eq("user_id", userId)
        .order("completed_at", { ascending: false })
    ]);
    
    if (enrollmentsRes.data) {
      setUserEnrollments(enrollmentsRes.data as unknown as UserEnrollment[]);
    }
    if (certificatesRes.data) {
      setUserCertificates(certificatesRes.data as unknown as UserCertificate[]);
    }
    setLoadingEnrollments(false);
  };

  const issueCertificate = async () => {
    if (!selectedUser || !selectedCourseForCert) return;
    setIssuingCert(true);

    const certificateId = generateCertificateId();
    
    const { error } = await supabase
      .from("course_completions")
      .insert({
        user_id: selectedUser.user_id,
        course_id: selectedCourseForCert,
        certificate_id: certificateId,
        completed_at: new Date().toISOString(),
      });

    if (error) {
      if (error.code === "23505") {
        toast.error("এই কোর্সের সার্টিফিকেট আগেই দেওয়া হয়েছে");
      } else {
        toast.error("সার্টিফিকেট দিতে সমস্যা হয়েছে");
      }
    } else {
      toast.success("সার্টিফিকেট সফলভাবে দেওয়া হয়েছে");
      setSelectedCourseForCert("");
      fetchUserEnrollments(selectedUser.user_id);
    }
    setIssuingCert(false);
  };

  const removeEnrollment = async () => {
    if (!enrollmentToRemove) return;
    setSaving(true);
    
    const { error } = await supabase
      .from("enrollments")
      .delete()
      .eq("id", enrollmentToRemove.id);
    
    if (error) {
      toast.error("এনরোলমেন্ট মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("কোর্স অ্যাক্সেস সরিয়ে দেওয়া হয়েছে");
      setRemoveEnrollmentDialogOpen(false);
      setEnrollmentToRemove(null);
      // Refresh enrollments
      if (selectedUser) {
        fetchUserEnrollments(selectedUser.user_id);
      }
    }
    setSaving(false);
  };

  const openRemoveEnrollmentDialog = (enrollment: UserEnrollment) => {
    setEnrollmentToRemove(enrollment);
    setRemoveEnrollmentDialogOpen(true);
  };

  // Fetch enrollments when user is selected
  useEffect(() => {
    if (selectedUser) {
      fetchUserEnrollments(selectedUser.user_id);
    } else {
      setUserEnrollments([]);
      setUserCertificates([]);
      setSelectedCourseForCert("");
    }
  }, [selectedUser]);

  const filteredUsers = users.filter((u) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(query) ||
      u.email?.toLowerCase().includes(query) ||
      u.unicode_id.toLowerCase().includes(query) ||
      u.roll_number.includes(query) ||
      u.phone?.includes(query)
    );
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "admin":
        return <Badge className="bg-destructive">অ্যাডমিন</Badge>;
      case "moderator":
        return <Badge className="bg-warning text-warning-foreground">মডারেটর</Badge>;
      default:
        return <Badge variant="secondary">স্টুডেন্ট</Badge>;
    }
  };

  return (
    <AdminLayout title="ইউজার ম্যানেজমেন্ট" description="ইউজার এবং রোল পরিচালনা করুন">
      {/* Search */}
      <div className="flex gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="নাম, ইমেইল, বা রোল নম্বর দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <p className="text-muted-foreground mb-4">মোট {filteredUsers.length} জন ইউজার</p>

      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ইউজার</TableHead>
                  <TableHead>আইডি</TableHead>
                  <TableHead>যোগাযোগ</TableHead>
                  <TableHead>রোল</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => {
                  const userRoles = getUserRoles(user.user_id);
                  return (
                    <TableRow key={user.id} className={user.is_banned ? "opacity-60" : ""}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="w-10 h-10">
                            <AvatarImage src={user.profile_photo_url || undefined} />
                            <AvatarFallback className="bg-primary/20 text-primary">
                              {user.full_name?.charAt(0) || "U"}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{user.full_name || "N/A"}</p>
                            <p className="text-xs text-muted-foreground">{user.class || "ক্লাস নেই"}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="font-mono">{user.unicode_id}</p>
                          <p className="text-xs text-muted-foreground">Roll: {user.roll_number}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p>{user.email || "N/A"}</p>
                          <p className="text-xs text-muted-foreground">{user.phone || "ফোন নেই"}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {userRoles.map((role) => (
                            <span key={role}>{getRoleBadge(role)}</span>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.is_banned ? (
                          <Badge variant="destructive" className="gap-1">
                            <Ban className="w-3 h-3" />
                            ব্যানড
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-success border-success">
                            সক্রিয়
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          <Button size="sm" variant="outline" onClick={() => setSelectedUser(user)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          {user.is_banned ? (
                            <Button size="sm" variant="outline" onClick={() => unbanUser(user)} title="আনব্যান">
                              <UserCheck className="w-4 h-4" />
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => openBanDialog(user)} title="ব্যান">
                              <Ban className="w-4 h-4" />
                            </Button>
                          )}
                          <Button size="sm" variant="destructive" onClick={() => openDeleteDialog(user)} title="ডিলিট">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* User Details Dialog */}
      <Dialog open={!!selectedUser} onOpenChange={() => setSelectedUser(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle>ইউজার বিস্তারিত</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6 overflow-y-auto pr-2">
              <div className="flex items-center gap-4">
                <Avatar className="w-16 h-16">
                  <AvatarImage src={selectedUser.profile_photo_url || undefined} />
                  <AvatarFallback className="text-xl bg-primary/20 text-primary">
                    {selectedUser.full_name?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold text-lg">{selectedUser.full_name || "N/A"}</h3>
                  <p className="text-sm text-muted-foreground">{selectedUser.unicode_id}</p>
                  {selectedUser.is_banned && (
                    <Badge variant="destructive" className="mt-1">ব্যানড</Badge>
                  )}
                </div>
              </div>

              {selectedUser.is_banned && selectedUser.ban_reason && (
                <div className="p-4 bg-destructive/10 rounded-lg">
                  <p className="text-sm font-medium text-destructive">ব্যানের কারণ:</p>
                  <p className="text-sm">{selectedUser.ban_reason}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    ব্যান হয়েছে: {new Date(selectedUser.banned_at!).toLocaleDateString("bn-BD")}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">ইমেইল</p>
                  <p className="font-medium">{selectedUser.email || "N/A"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">ফোন</p>
                  <p className="font-medium">{selectedUser.phone || "N/A"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">রোল নম্বর</p>
                  <p className="font-medium">{selectedUser.roll_number}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">ক্লাস</p>
                  <p className="font-medium">{selectedUser.class || "N/A"}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground">যোগদান</p>
                  <p className="font-medium">
                    {new Date(selectedUser.created_at).toLocaleDateString("bn-BD")}
                  </p>
                </div>
              </div>

              {/* Role Management */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  রোল ম্যানেজমেন্ট
                </Label>
                <div className="flex flex-wrap gap-2">
                  {getUserRoles(selectedUser.user_id).map((role) => (
                    <Badge
                      key={role}
                      variant={role === "student" ? "secondary" : "outline"}
                      className={cn(
                        role !== "student" && "cursor-pointer hover:bg-destructive hover:text-destructive-foreground transition-colors"
                      )}
                      onClick={() => {
                        if (role !== "student") {
                          removeRole(selectedUser.user_id, role as "admin" | "moderator" | "student");
                        }
                      }}
                    >
                      {role === "admin" ? "অ্যাডমিন" : role === "moderator" ? "মডারেটর" : "স্টুডেন্ট"}
                      {role !== "student" && (
                        <span className="ml-1 text-xs">✕</span>
                      )}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  রোল সরাতে ব্যাজে ক্লিক করুন (স্টুডেন্ট ছাড়া)
                </p>
                <div className="flex gap-2">
                  <Select 
                    onValueChange={(value) => addRole(selectedUser.user_id, value as "admin" | "moderator" | "student")}
                    disabled={saving}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="নতুন রোল যোগ করুন" />
                    </SelectTrigger>
                    <SelectContent>
                      {!getUserRoles(selectedUser.user_id).includes("admin") && (
                        <SelectItem value="admin">অ্যাডমিন</SelectItem>
                      )}
                      {!getUserRoles(selectedUser.user_id).includes("moderator") && (
                        <SelectItem value="moderator">মডারেটর</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Enrolled Courses */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  এনরোল করা কোর্স ({userEnrollments.length})
                </Label>
                {loadingEnrollments ? (
                  <div className="flex justify-center py-4">
                    <LoadingSpinner size="sm" />
                  </div>
                ) : userEnrollments.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">কোনো কোর্সে এনরোল নেই</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {userEnrollments.map((enrollment) => (
                      <div 
                        key={enrollment.id} 
                        className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{enrollment.courses?.name || "Unknown"}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(enrollment.enrolled_at).toLocaleDateString("bn-BD")}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive ml-2 shrink-0"
                          onClick={() => openRemoveEnrollmentDialog(enrollment)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Certificates Section */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Award className="w-4 h-4" />
                  সার্টিফিকেট ({userCertificates.length})
                </Label>
                
                {/* Existing Certificates */}
                {userCertificates.length > 0 && (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {userCertificates.map((cert) => (
                      <div 
                        key={cert.id} 
                        className="flex items-center justify-between p-2 bg-warning/10 rounded-lg border border-warning/20"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{cert.courses?.name || "Unknown"}</p>
                          <p className="text-xs text-muted-foreground">
                            ID: {cert.certificate_id}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadCertificate(cert)}
                            disabled={downloadingCert === cert.id}
                            className="h-7 gap-1"
                          >
                            {downloadingCert === cert.id ? (
                              <LoadingSpinner size="sm" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            PDF
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Issue New Certificate */}
                {userEnrollments.filter(e => !userCertificates.some(c => c.course_id === e.course_id)).length > 0 && (
                  <div className="flex gap-2">
                    <Select 
                      value={selectedCourseForCert}
                      onValueChange={setSelectedCourseForCert}
                      disabled={issuingCert}
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="কোর্স সিলেক্ট করুন" />
                      </SelectTrigger>
                      <SelectContent>
                        {userEnrollments
                          .filter(e => !userCertificates.some(c => c.course_id === e.course_id))
                          .map((enrollment) => (
                            <SelectItem key={enrollment.id} value={enrollment.course_id}>
                              {enrollment.courses?.name || "Unknown"}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      onClick={issueCertificate}
                      disabled={!selectedCourseForCert || issuingCert}
                      className="gap-1 bg-warning hover:bg-warning/90 text-warning-foreground"
                    >
                      {issuingCert ? <LoadingSpinner size="sm" /> : <Award className="w-4 h-4" />}
                      দিন
                    </Button>
                  </div>
                )}

                {userEnrollments.length === 0 && (
                  <p className="text-sm text-muted-foreground py-2">এনরোল না থাকায় সার্টিফিকেট দেওয়া যাবে না</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                {selectedUser.is_banned ? (
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => unbanUser(selectedUser)}
                    disabled={saving}
                  >
                    <UserCheck className="w-4 h-4 mr-2" />
                    আনব্যান করুন
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => openBanDialog(selectedUser)}
                  >
                    <Ban className="w-4 h-4 mr-2" />
                    ব্যান করুন
                  </Button>
                )}
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => openDeleteDialog(selectedUser)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  ডিলিট করুন
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Ban Confirmation Dialog */}
      <AlertDialog open={banDialogOpen} onOpenChange={setBanDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ইউজার ব্যান করুন</AlertDialogTitle>
            <AlertDialogDescription>
              আপনি কি নিশ্চিত {userToAction?.full_name || "এই ইউজার"} কে ব্যান করতে চান?
              ব্যান করা হলে এই ইউজার আর লগইন করতে পারবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label>ব্যানের কারণ</Label>
            <Textarea
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="কেন ব্যান করা হচ্ছে..."
              rows={3}
              className="mt-2"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setBanDialogOpen(false); setBanReason(""); setUserToAction(null); }}>
              বাতিল
            </AlertDialogCancel>
            <AlertDialogAction onClick={banUser} className="bg-destructive hover:bg-destructive/90">
              {saving ? <LoadingSpinner size="sm" /> : "ব্যান করুন"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ইউজার ডিলিট করুন</AlertDialogTitle>
            <AlertDialogDescription>
              আপনি কি নিশ্চিত {userToAction?.full_name || "এই ইউজার"} কে ডিলিট করতে চান?
              এটি স্থায়ীভাবে এই ইউজারের সকল ডেটা (এনরোলমেন্ট, পেমেন্ট, পরীক্ষার ফলাফল) মুছে ফেলবে।
              এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না!
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setDeleteDialogOpen(false); setUserToAction(null); }}>
              বাতিল
            </AlertDialogCancel>
            <AlertDialogAction onClick={deleteUser} className="bg-destructive hover:bg-destructive/90">
              {saving ? <LoadingSpinner size="sm" /> : "স্থায়ীভাবে ডিলিট করুন"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Enrollment Confirmation Dialog */}
      <AlertDialog open={removeEnrollmentDialogOpen} onOpenChange={setRemoveEnrollmentDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>কোর্স অ্যাক্সেস সরান</AlertDialogTitle>
            <AlertDialogDescription>
              আপনি কি নিশ্চিত "{enrollmentToRemove?.courses?.name}" কোর্স থেকে {selectedUser?.full_name || "এই ইউজার"} এর অ্যাক্সেস সরাতে চান?
              এর ফলে ইউজার আর এই কোর্সের কন্টেন্ট দেখতে পারবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setRemoveEnrollmentDialogOpen(false); setEnrollmentToRemove(null); }}>
              বাতিল
            </AlertDialogCancel>
            <AlertDialogAction onClick={removeEnrollment} className="bg-destructive hover:bg-destructive/90">
              {saving ? <LoadingSpinner size="sm" /> : "অ্যাক্সেস সরান"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default AdminUsers;
