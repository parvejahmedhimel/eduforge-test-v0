import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface RolePermission {
  id: string;
  role: string;
  permission_key: string;
  permission_name: string;
  is_enabled: boolean;
}

export const useRolePermissions = () => {
  const { user, isAdmin, isModerator } = useAuth();
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPermissions = async () => {
    try {
      const { data, error } = await supabase
        .from("role_permissions")
        .select("*")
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

  // Check if user has a specific permission
  const hasPermission = (permissionKey: string): boolean => {
    // Admins have all permissions
    if (isAdmin) return true;

    // Check if moderator has specific permission
    if (isModerator) {
      const perm = permissions.find(
        (p) => p.role === "moderator" && p.permission_key === permissionKey
      );
      return perm?.is_enabled ?? false;
    }

    return false;
  };

  // Get all permissions for a specific role
  const getRolePermissions = (role: string): RolePermission[] => {
    return permissions.filter((p) => p.role === role);
  };

  // Update a permission
  const updatePermission = async (id: string, isEnabled: boolean) => {
    try {
      const { error } = await supabase
        .from("role_permissions")
        .update({ is_enabled: isEnabled })
        .eq("id", id);

      if (error) throw error;

      setPermissions((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_enabled: isEnabled } : p))
      );
      return { success: true };
    } catch (e) {
      console.error("Failed to update permission:", e);
      return { success: false, error: e };
    }
  };

  return {
    permissions,
    loading,
    hasPermission,
    getRolePermissions,
    updatePermission,
    refetch: fetchPermissions,
  };
};
