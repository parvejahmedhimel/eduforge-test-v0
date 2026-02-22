import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FullPageLoader } from "@/components/ui/loading-spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  CreditCard,
  FileText,
  ClipboardList,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  Shield,
  Bell,
  Layers,
  CalendarDays,
  Sparkles,
  FileUp,
  Library,
  Database,
  FolderTree,
  GraduationCap,
  Building2,
  Target,
  Activity,
  PlayCircle,
  LucideIcon,
} from "lucide-react";

// Icon mapping for dynamic QB types
const QB_ICON_MAP: Record<string, LucideIcon> = {
  "book": BookOpen,
  "graduation-cap": GraduationCap,
  "building-2": Building2,
  "target": Target,
  "library": Library,
  "file-text": FileText,
};

const getQbIcon = (iconName: string | null): LucideIcon => {
  if (!iconName) return BookOpen;
  return QB_ICON_MAP[iconName] || BookOpen;
};

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
}

interface Permission {
  permission_key: string;
  is_enabled: boolean;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
}

// Main nav items (before QB section)
const mainNavItems = [
  { href: "/admin", label: "ড্যাশবোর্ড", icon: LayoutDashboard, permission: null },
  { href: "/admin/courses", label: "কোর্স ম্যানেজমেন্ট", icon: BookOpen, permission: "view_courses" },
  { href: "/admin/course-types", label: "কোর্স টাইপ", icon: Layers, permission: "view_course_types" },
  { href: "/admin/routines", label: "অ্যাক্টিভ রুটিন", icon: CalendarDays, permission: "view_routines" },
  { href: "/admin/mentors", label: "মেন্টর ম্যানেজমেন্ট", icon: Users, permission: "view_mentors" },
  { href: "/admin/payments", label: "পেমেন্ট ভেরিফিকেশন", icon: CreditCard, permission: "view_payments" },
];

// QB-related nav items (will be in collapsible)
const staticQbNavItems = [
  { href: "/admin/questions", label: "Global QB", icon: Database, permission: "view_questions" },
  { href: "/admin/question-bank-types", label: "QB Types", icon: FolderTree, permission: "view_questions" },
  { href: "/admin/ai-questions", label: "AI প্রশ্ন জেনারেটর", icon: Sparkles, permission: "ai_questions" },
  { href: "/admin/bulk-import", label: "Bulk Import", icon: FileUp, permission: "bulk_import" },
  { href: "/admin/testmoz-import", label: "Import by Testmoz", icon: FileUp, permission: "bulk_import" },
];

// Nav items after QB section
const otherNavItems = [
  { href: "/admin/exams", label: "পরীক্ষা ম্যানেজমেন্ট", icon: ClipboardList, permission: "view_exams" },
  { href: "/admin/forms", label: "ফর্ম বিল্ডার", icon: FileText, permission: "view_settings" },
  { href: "/admin/course-videos", label: "কোর্স ভিডিও", icon: PlayCircle, permission: "view_courses" },
  { href: "/admin/atc", label: "ATC Report", icon: Activity, permission: "view_users" },
  { href: "/admin/coupons", label: "কুপন ম্যানেজমেন্ট", icon: CreditCard, permission: "view_coupons" },
  { href: "/admin/notifications", label: "নোটিফিকেশন", icon: Bell, permission: "view_notifications" },
  { href: "/admin/users", label: "ইউজার ম্যানেজমেন্ট", icon: UserCog, permission: "view_users" },
  { href: "/admin/settings", label: "সেটিংস", icon: Settings, permission: "view_settings" },
];

const AdminLayout = ({ children, title, description }: AdminLayoutProps) => {
  const { user, profile, isAdmin, isModerator, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [qbTypes, setQbTypes] = useState<QuestionBankType[]>([]);
  
  // Check if user is on a QB-related page for auto-expand
  const isOnQbPage = location.pathname.includes('/admin/qb') || 
                     location.pathname.includes('/admin/questions') ||
                     location.pathname.includes('/admin/question-bank') ||
                     location.pathname.includes('/admin/ai-questions') ||
                     location.pathname.includes('/admin/bulk-import') ||
                     location.pathname.includes('/admin/testmoz-import');
  const [qbSectionOpen, setQbSectionOpen] = useState(isOnQbPage);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch permissions for moderators
      if (isModerator && !isAdmin) {
        const { data } = await supabase
          .from("role_permissions")
          .select("permission_key, is_enabled")
          .eq("role", "moderator");
        if (data) setPermissions(data);
      }
      
      // Fetch QB types for dynamic nav items
      const { data: types } = await supabase
        .from("question_bank_types")
        .select("id, name, slug, icon")
        .eq("is_active", true)
        .order("display_order");
      if (types) setQbTypes(types);
      
      setPermissionsLoading(false);
    };
    
    if (!loading) {
      fetchData();
    }
  }, [isModerator, isAdmin, loading]);

  if (loading || permissionsLoading) {
    return <FullPageLoader />;
  }

  if (!user || (!isAdmin && !isModerator)) {
    navigate("/");
    return null;
  }

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const hasPermission = (permissionKey: string | null): boolean => {
    if (isAdmin) return true;
    if (!permissionKey) return true; // Dashboard is always accessible
    return permissions.find(p => p.permission_key === permissionKey)?.is_enabled ?? false;
  };

  // Build QB nav items with dynamic QB types
  const qbNavItems = [
    ...staticQbNavItems.slice(0, 2), // Global QB and QB Types
    // Add dynamic QB type nav items
    ...qbTypes.map(type => ({
      href: `/admin/qb/${type.slug}`,
      label: `${type.name} QB`,
      icon: getQbIcon(type.icon),
      permission: "view_questions",
    })),
    ...staticQbNavItems.slice(2), // AI Generator and Bulk Import
  ];

  // Filter nav items based on permissions
  const filteredMainNavItems = mainNavItems.filter(item => hasPermission(item.permission));
  const filteredQbNavItems = qbNavItems.filter(item => hasPermission(item.permission));
  const filteredOtherNavItems = otherNavItems.filter(item => hasPermission(item.permission));
  
  // Check if any QB item is active
  const isAnyQbItemActive = filteredQbNavItems.some(item => location.pathname === item.href);

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-sidebar-border">
            <Link to="/admin" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-primary flex items-center justify-center">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <span className="text-lg font-bold text-sidebar-foreground">Admin</span>
                <p className="text-xs text-sidebar-foreground/60">
                  {isAdmin ? "অ্যাডমিন" : "মডারেটর"}
                </p>
              </div>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {/* Main nav items */}
            {filteredMainNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                  {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                </Link>
              );
            })}

            {/* QB Collapsible Section */}
            {filteredQbNavItems.length > 0 && (
              <Collapsible open={qbSectionOpen} onOpenChange={setQbSectionOpen}>
                <CollapsibleTrigger
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors w-full",
                    isAnyQbItemActive
                      ? "bg-sidebar-primary/20 text-sidebar-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}
                >
                  <Library className="w-5 h-5" />
                  <span className="font-medium flex-1 text-left">প্রশ্ন ব্যাংক</span>
                  <ChevronDown className={cn(
                    "w-4 h-4 transition-transform duration-200",
                    qbSectionOpen && "rotate-180"
                  )} />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-1 mt-1">
                  {filteredQbNavItems.map((item) => {
                    const isActive = location.pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={cn(
                          "flex items-center gap-3 pl-10 pr-4 py-2.5 rounded-lg transition-colors",
                          isActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground"
                            : "text-sidebar-foreground hover:bg-sidebar-accent"
                        )}
                      >
                        <item.icon className="w-4 h-4" />
                        <span className="text-sm">{item.label}</span>
                        {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Other nav items */}
            {filteredOtherNavItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                  {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                </Link>
              );
            })}
          </nav>

          {/* User Info */}
          <div className="p-4 border-t border-sidebar-border">
            <div className="flex items-center gap-3 mb-4">
              <Avatar className="w-10 h-10">
                <AvatarImage src={profile?.profile_photo_url || undefined} />
                <AvatarFallback className="bg-sidebar-primary/20 text-sidebar-primary">
                  {profile?.full_name?.charAt(0) || "A"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-sidebar-foreground truncate">
                  {profile?.full_name || "Admin"}
                </p>
                <p className="text-xs text-sidebar-foreground/60 truncate">
                  {user.email}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={handleSignOut}
            >
              <LogOut className="w-4 h-4 mr-2" />
              লগ আউট
            </Button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Header */}
        <header className="sticky top-0 z-30 glass border-b border-border">
          <div className="flex items-center justify-between px-4 py-4 lg:px-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-lg hover:bg-muted lg:hidden"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl font-bold">{title}</h1>
                {description && (
                  <p className="text-sm text-muted-foreground">{description}</p>
                )}
              </div>
            </div>
            <Link to="/">
              <Button variant="outline" size="sm">
                সাইট দেখুন
              </Button>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};

export default AdminLayout;
