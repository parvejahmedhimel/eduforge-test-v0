import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Shield, Users, BookOpen, FileText, CreditCard, Bell, Settings, Calendar, Layers } from "lucide-react";

interface RolePermission {
  id: string;
  role: string;
  permission_key: string;
  permission_name: string;
  is_enabled: boolean;
}

const permissionCategories = [
  {
    name: "প্রশ্ন ব্যাংক",
    icon: BookOpen,
    keys: ["view_questions", "manage_questions", "view_subjects", "manage_subjects", "ai_questions", "bulk_import"],
  },
  {
    name: "কোর্স",
    icon: Layers,
    keys: ["view_courses", "manage_courses", "view_course_types", "manage_course_types"],
  },
  {
    name: "পরীক্ষা",
    icon: FileText,
    keys: ["view_exams", "manage_exams"],
  },
  {
    name: "ইউজার",
    icon: Users,
    keys: ["view_users", "manage_users"],
  },
  {
    name: "পেমেন্ট ও কুপন",
    icon: CreditCard,
    keys: ["view_payments", "manage_payments", "view_coupons", "manage_coupons"],
  },
  {
    name: "মেন্টর",
    icon: Users,
    keys: ["view_mentors", "manage_mentors"],
  },
  {
    name: "নোটিফিকেশন",
    icon: Bell,
    keys: ["view_notifications", "send_notifications"],
  },
  {
    name: "রুটিন",
    icon: Calendar,
    keys: ["view_routines", "manage_routines"],
  },
  {
    name: "সেটিংস",
    icon: Settings,
    keys: ["view_settings", "manage_settings"],
  },
];

const RolePermissionsManager = () => {
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const fetchPermissions = async () => {
    try {
      const { data, error } = await supabase
        .from("role_permissions")
        .select("*")
        .eq("role", "moderator")
        .order("permission_key");

      if (!error && data) {
        setPermissions(data as RolePermission[]);
      }
    } catch (e) {
      console.error("Failed to fetch permissions:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPermissions();
  }, []);

  const togglePermission = async (permission: RolePermission) => {
    setSaving(permission.id);
    try {
      const { error } = await supabase
        .from("role_permissions")
        .update({ is_enabled: !permission.is_enabled })
        .eq("id", permission.id);

      if (error) throw error;

      setPermissions((prev) =>
        prev.map((p) =>
          p.id === permission.id ? { ...p, is_enabled: !p.is_enabled } : p
        )
      );
      toast.success("পারমিশন আপডেট হয়েছে");
    } catch (e) {
      console.error("Failed to update:", e);
      toast.error("আপডেট করতে সমস্যা হয়েছে");
    } finally {
      setSaving(null);
    }
  };

  const getPermissionByKey = (key: string) => {
    return permissions.find((p) => p.permission_key === key);
  };

  const enabledCount = permissions.filter((p) => p.is_enabled).length;

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            মডারেটর পারমিশন
          </CardTitle>
          <CardDescription>
            মডারেটরদের কোন কোন পেজ এবং ফিচার অ্যাক্সেস করতে পারবে তা নির্ধারণ করুন
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Badge variant="secondary" className="text-base px-3 py-1">
              {enabledCount}/{permissions.length} পারমিশন সক্রিয়
            </Badge>
            <p className="text-sm text-muted-foreground">
              অ্যাডমিনদের সব পারমিশন আছে
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Permission Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {permissionCategories.map((category) => {
          const categoryPerms = category.keys
            .map((key) => getPermissionByKey(key))
            .filter(Boolean) as RolePermission[];

          if (categoryPerms.length === 0) return null;

          const enabledInCategory = categoryPerms.filter((p) => p.is_enabled).length;

          return (
            <Card key={category.name}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <category.icon className="w-4 h-4 text-primary" />
                  {category.name}
                  <Badge variant="outline" className="ml-auto">
                    {enabledInCategory}/{categoryPerms.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {categoryPerms.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <Label
                      htmlFor={perm.id}
                      className="text-sm cursor-pointer flex-1"
                    >
                      {perm.permission_name}
                    </Label>
                    {saving === perm.id ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <Switch
                        id={perm.id}
                        checked={perm.is_enabled}
                        onCheckedChange={() => togglePermission(perm)}
                      />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Info */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-primary mt-0.5" />
            <div className="space-y-2 text-sm">
              <p className="font-medium">পারমিশন সিস্টেম সম্পর্কে:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li><strong>অ্যাডমিন:</strong> সব পেজ এবং ফিচারে সম্পূর্ণ অ্যাক্সেস</li>
                <li><strong>মডারেটর:</strong> শুধুমাত্র সক্রিয় পারমিশন অনুযায়ী অ্যাক্সেস</li>
                <li><strong>স্টুডেন্ট:</strong> অ্যাডমিন প্যানেলে অ্যাক্সেস নেই</li>
              </ul>
              <p className="text-muted-foreground pt-2">
                💡 টিপস: "দেখা" পারমিশন সক্রিয় করলে শুধু দেখতে পারবে। "যোগ/সম্পাদনা" সক্রিয় করলে পরিবর্তন করতে পারবে।
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RolePermissionsManager;
