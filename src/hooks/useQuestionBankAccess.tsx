import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { qbIndexedDB, CachedQBAccess } from "@/lib/qbIndexedDB";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

interface QuestionBankAccessResult {
  hasAccess: boolean;
  loading: boolean;
  accessibleTypeIds: string[];
  accessibleTypes: QuestionBankType[];
}

export const useQuestionBankAccess = (): QuestionBankAccessResult => {
  const { user } = useAuth();
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessibleTypeIds, setAccessibleTypeIds] = useState<string[]>([]);
  const [accessibleTypes, setAccessibleTypes] = useState<QuestionBankType[]>([]);
  const { isOnline } = useOnlineStatus();

  useEffect(() => {
    const checkAccess = async () => {
      if (!user) {
        // When no user but offline, try to use cached data
        if (!isOnline) {
          try {
            const cachedTypes = await qbIndexedDB.getQBAccess();
            if (cachedTypes.length > 0) {
              setAccessibleTypes(cachedTypes);
              setAccessibleTypeIds(cachedTypes.map((t) => t.id));
              setHasAccess(true);
              setLoading(false);
              return;
            }
          } catch (error) {
            console.error("Error loading cached QB access:", error);
          }
        }
        setHasAccess(false);
        setAccessibleTypeIds([]);
        setAccessibleTypes([]);
        setLoading(false);
        return;
      }

      // Try cached data first when offline
      if (!isOnline) {
        try {
          const cachedTypes = await qbIndexedDB.getQBAccess();
          if (cachedTypes.length > 0) {
            setAccessibleTypes(cachedTypes);
            setAccessibleTypeIds(cachedTypes.map((t) => t.id));
            setHasAccess(true);
            setLoading(false);
            return;
          }
        } catch (error) {
          console.error("Error loading cached QB access:", error);
        }
        setHasAccess(false);
        setAccessibleTypeIds([]);
        setAccessibleTypes([]);
        setLoading(false);
        return;
      }

      try {
        // Get user's enrollments
        const { data: enrollments, error: enrollmentError } = await supabase
          .from("enrollments")
          .select("course_id")
          .eq("user_id", user.id);

        if (enrollmentError) {
          console.error("Error fetching enrollments:", enrollmentError);
          setLoading(false);
          return;
        }

        if (!enrollments || enrollments.length === 0) {
          setHasAccess(false);
          setAccessibleTypeIds([]);
          setAccessibleTypes([]);
          await qbIndexedDB.saveQBAccess([]);
          setLoading(false);
          return;
        }

        const courseIds = enrollments.map((e) => e.course_id);

        // Get question bank types accessible through these courses
        const { data: accessData, error: accessError } = await supabase
          .from("course_question_bank_access")
          .select("question_bank_type_id")
          .in("course_id", courseIds);

        if (accessError) {
          console.error("Error fetching course access:", accessError);
          setLoading(false);
          return;
        }

        const typeIds = [...new Set((accessData || []).map((a) => a.question_bank_type_id))];
        
        if (typeIds.length === 0) {
          setHasAccess(false);
          setAccessibleTypeIds([]);
          setAccessibleTypes([]);
          await qbIndexedDB.saveQBAccess([]);
          setLoading(false);
          return;
        }

        // Get type details
        const { data: types } = await supabase
          .from("question_bank_types")
          .select("id, name, slug")
          .in("id", typeIds)
          .eq("is_active", true);

        const typesData = types || [];
        setAccessibleTypeIds(typeIds);
        setAccessibleTypes(typesData);
        setHasAccess(typeIds.length > 0);

        // Cache for offline use
        await qbIndexedDB.saveQBAccess(typesData as CachedQBAccess[]);
        await qbIndexedDB.saveUserAccessMeta(user.id);
      } catch (error) {
        console.error("Error checking question bank access:", error);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [user, isOnline]);

  return { hasAccess, loading, accessibleTypeIds, accessibleTypes };
};
