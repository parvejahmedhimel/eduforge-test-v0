import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { qbIndexedDB, CachedATCCourse } from "@/lib/qbIndexedDB";

interface ATCCourse {
  id: string;
  name: string;
  slug: string;
}

interface ATCAccessResult {
  loading: boolean;
  hasAccess: boolean;
  atcCourses: ATCCourse[];
}

export const useATCAccess = (): ATCAccessResult => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [atcCourses, setAtcCourses] = useState<ATCCourse[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Listen for online/offline
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const fetchATCAccess = async () => {
      if (!user) {
        // When no user but offline, try to use cached data
        if (!isOnline) {
          try {
            const cachedCourses = await qbIndexedDB.getATCCourses();
            if (cachedCourses.length > 0) {
              setAtcCourses(cachedCourses);
              setLoading(false);
              return;
            }
          } catch (error) {
            console.error("Error loading cached ATC courses:", error);
          }
        }
        setLoading(false);
        return;
      }

      // Try cached data first when offline
      if (!isOnline) {
        try {
          const cachedCourses = await qbIndexedDB.getATCCourses();
          if (cachedCourses.length > 0) {
            setAtcCourses(cachedCourses);
            setLoading(false);
            return;
          }
        } catch (error) {
          console.error("Error loading cached ATC courses:", error);
        }
        setLoading(false);
        return;
      }

      // Online: fetch from database
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("user_id", user.id);

      if (!enrollments || enrollments.length === 0) {
        setLoading(false);
        return;
      }

      const courseIds = enrollments.map((e) => e.course_id);

      // Get ATC-enabled settings for enrolled courses
      const { data: atcSettings } = await supabase
        .from("atc_settings")
        .select("course_id")
        .in("course_id", courseIds)
        .eq("is_enabled", true);

      if (!atcSettings || atcSettings.length === 0) {
        // Clear cache if no ATC courses
        await qbIndexedDB.saveATCCourses([]);
        setLoading(false);
        return;
      }

      const atcCourseIds = atcSettings.map((s) => s.course_id);

      // Get course details
      const { data: courses } = await supabase
        .from("courses")
        .select("id, name, slug")
        .in("id", atcCourseIds);

      if (courses) {
        setAtcCourses(courses);
        // Cache for offline use
        await qbIndexedDB.saveATCCourses(courses as CachedATCCourse[]);
        await qbIndexedDB.saveUserAccessMeta(user.id);
      }

      setLoading(false);
    };

    fetchATCAccess();
  }, [user, isOnline]);

  return {
    loading,
    hasAccess: atcCourses.length > 0,
    atcCourses,
  };
};
