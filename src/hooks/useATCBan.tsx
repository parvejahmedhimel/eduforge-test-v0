import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

interface ATCBan {
  id: string;
  course_id: string;
  course_name: string;
  ban_start: string;
  ban_end: string;
  reason: string;
}

interface ATCBanResult {
  loading: boolean;
  isBanned: boolean;
  activeBans: ATCBan[];
  isBannedForCourse: (courseId: string) => boolean;
  getBanForCourse: (courseId: string) => ATCBan | undefined;
  refetch: () => void;
}

export const useATCBan = (): ATCBanResult => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activeBans, setActiveBans] = useState<ATCBan[]>([]);

  const fetchBans = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const now = new Date().toISOString();

      // Fetch active bans for the user
      const { data: bans, error } = await supabase
        .from("atc_bans")
        .select(`
          id,
          course_id,
          ban_start,
          ban_end,
          reason,
          courses:course_id (name)
        `)
        .eq("user_id", user.id)
        .eq("is_active", true)
        .gt("ban_end", now);

      if (error) {
        console.error("Error fetching ATC bans:", error);
        setLoading(false);
        return;
      }

      const formattedBans: ATCBan[] = (bans || []).map((ban: any) => ({
        id: ban.id,
        course_id: ban.course_id,
        course_name: ban.courses?.name || "Unknown Course",
        ban_start: ban.ban_start,
        ban_end: ban.ban_end,
        reason: ban.reason,
      }));

      setActiveBans(formattedBans);
    } catch (error) {
      console.error("Error checking ATC ban:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBans();
  }, [user]);

  // Subscribe to realtime changes on bans
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel("atc_bans_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "atc_bans",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchBans();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const isBannedForCourse = (courseId: string): boolean => {
    return activeBans.some((ban) => ban.course_id === courseId);
  };

  const getBanForCourse = (courseId: string): ATCBan | undefined => {
    return activeBans.find((ban) => ban.course_id === courseId);
  };

  return {
    loading,
    isBanned: activeBans.length > 0,
    activeBans,
    isBannedForCourse,
    getBanForCourse,
    refetch: fetchBans,
  };
};
