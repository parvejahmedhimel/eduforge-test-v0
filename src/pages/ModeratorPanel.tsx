import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import { 
  BookOpen, Users, CreditCard, FileText, ClipboardList, 
  Bell, Layers, CalendarDays, Sparkles, FileUp, Library,
  Shield, ChevronRight
} from "lucide-react";

interface Permission {
  permission_key: string;
  is_enabled: boolean;
}

interface Stats {
  totalCourses: number;
  totalExams: number;
  totalQuestions: number;
  pendingPayments: number;
}

const ModeratorPanel = () => {
  const { user, loading: authLoading, isModerator, isAdmin } = useAuth();
  const { permissions, loading: permissionsLoading } = useRolePermissions();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({
    totalCourses: 0,
    totalExams: 0,
    totalQuestions: 0,
    pendingPayments: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || permissionsLoading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    // Redirect admins to admin panel
    if (isAdmin) {
      navigate("/admin");
      return;
    }

    // Only moderators can access this page
    if (!isModerator) {
      navigate("/dashboard");
      return;
    }
  }, [user, authLoading, permissionsLoading, isModerator, isAdmin, navigate]);

  useEffect(() => {
    const fetchStats = async () => {
      const [
        { count: coursesCount },
        { count: examsCount },
        { count: questionsCount },
        { count: pendingCount },
      ] = await Promise.all([
        supabase.from("courses").select("*", { count: "exact", head: true }),
        supabase.from("exams").select("*", { count: "exact", head: true }),
        supabase.from("questions").select("*", { count: "exact", head: true }),
        supabase.from("payments").select("*", { count: "exact", head: true }).eq("status", "pending"),
      ]);

      setStats({
        totalCourses: coursesCount || 0,
        totalExams: examsCount || 0,
        totalQuestions: questionsCount || 0,
        pendingPayments: pendingCount || 0,
      });
      setLoading(false);
    };

    if (isModerator && !isAdmin) {
      fetchStats();
    }
  }, [isModerator, isAdmin]);

  const hasPermission = (permissionKey: string): boolean => {
    const perm = permissions.find(
      (p) => p.role === "moderator" && p.permission_key === permissionKey
    );
    return perm?.is_enabled ?? false;
  };

  const menuItems = [
    { href: "/admin/courses", label: "কোর্স ম্যানেজমেন্ট", icon: BookOpen, permission: "view_courses", description: "কোর্স তৈরি ও সম্পাদনা করুন" },
    { href: "/admin/course-types", label: "কোর্স টাইপ", icon: Layers, permission: "view_course_types", description: "কোর্সের ধরন পরিচালনা করুন" },
    { href: "/admin/routines", label: "অ্যাক্টিভ রুটিন", icon: CalendarDays, permission: "view_routines", description: "রুটিন পরিচালনা করুন" },
    { href: "/admin/mentors", label: "মেন্টর ম্যানেজমেন্ট", icon: Users, permission: "view_mentors", description: "মেন্টর যুক্ত ও সম্পাদনা করুন" },
    { href: "/admin/payments", label: "পেমেন্ট ভেরিফিকেশন", icon: CreditCard, permission: "view_payments", description: "পেমেন্ট অনুমোদন করুন" },
    { href: "/admin/questions", label: "প্রশ্ন ব্যাংক", icon: FileText, permission: "view_questions", description: "প্রশ্ন তৈরি ও সম্পাদনা করুন" },
    { href: "/admin/question-bank-types", label: "QB Types", icon: Library, permission: "view_questions", description: "প্রশ্ন ব্যাংক টাইপ পরিচালনা করুন" },
    { href: "/admin/ai-questions", label: "AI প্রশ্ন জেনারেটর", icon: Sparkles, permission: "ai_questions", description: "AI দিয়ে প্রশ্ন তৈরি করুন" },
    { href: "/admin/bulk-import", label: "Bulk Import", icon: FileUp, permission: "bulk_import", description: "একসাথে অনেক প্রশ্ন আপলোড করুন" },
    { href: "/admin/exams", label: "পরীক্ষা ম্যানেজমেন্ট", icon: ClipboardList, permission: "view_exams", description: "পরীক্ষা তৈরি ও পরিচালনা করুন" },
    { href: "/admin/coupons", label: "কুপন ম্যানেজমেন্ট", icon: CreditCard, permission: "view_coupons", description: "ডিসকাউন্ট কুপন পরিচালনা করুন" },
    { href: "/admin/notifications", label: "নোটিফিকেশন", icon: Bell, permission: "view_notifications", description: "নোটিফিকেশন পাঠান" },
  ];

  const filteredMenuItems = menuItems.filter(item => hasPermission(item.permission));

  if (authLoading || permissionsLoading || loading) {
    return <FullPageLoader />;
  }

  return (
    <Layout showFooter={false}>
      <div className="min-h-screen pb-20">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-b">
          <div className="container mx-auto px-4 py-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-gradient-primary">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">মডারেটর প্যানেল</h1>
                <p className="text-sm text-muted-foreground">আপনার অনুমোদিত কাজগুলো পরিচালনা করুন</p>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
              <div className="bg-card/50 backdrop-blur rounded-xl p-3 border border-border/50">
                <p className="text-2xl font-bold text-primary">{stats.totalCourses}</p>
                <p className="text-xs text-muted-foreground">মোট কোর্স</p>
              </div>
              <div className="bg-card/50 backdrop-blur rounded-xl p-3 border border-border/50">
                <p className="text-2xl font-bold text-primary">{stats.totalExams}</p>
                <p className="text-xs text-muted-foreground">মোট পরীক্ষা</p>
              </div>
              <div className="bg-card/50 backdrop-blur rounded-xl p-3 border border-border/50">
                <p className="text-2xl font-bold text-primary">{stats.totalQuestions}</p>
                <p className="text-xs text-muted-foreground">মোট প্রশ্ন</p>
              </div>
              <div className="bg-card/50 backdrop-blur rounded-xl p-3 border border-warning/50">
                <p className="text-2xl font-bold text-warning">{stats.pendingPayments}</p>
                <p className="text-xs text-muted-foreground">পেন্ডিং পেমেন্ট</p>
              </div>
            </div>
          </div>
        </div>

        {/* Menu Items */}
        <div className="container mx-auto px-4 py-6">
          {filteredMenuItems.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">আপনার জন্য কোনো অনুমোদিত কাজ নেই</p>
                <p className="text-sm text-muted-foreground mt-1">অ্যাডমিনের সাথে যোগাযোগ করুন</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMenuItems.map((item) => (
                <Link key={item.href} to={item.href}>
                  <Card className="h-full hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/5 group cursor-pointer">
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="p-3 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                        <item.icon className="w-6 h-6 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold group-hover:text-primary transition-colors">{item.label}</h3>
                        <p className="text-sm text-muted-foreground truncate">{item.description}</p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ModeratorPanel;
