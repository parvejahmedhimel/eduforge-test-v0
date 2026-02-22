import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export function useBookmarks() {
  const { user } = useAuth();
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  // Fetch all bookmarked question IDs for the user
  const fetchBookmarks = useCallback(async () => {
    if (!user) {
      setBookmarkedIds(new Set());
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("bookmarked_questions")
        .select("question_id")
        .eq("user_id", user.id);

      if (error) throw error;

      setBookmarkedIds(new Set(data?.map((b) => b.question_id) || []));
    } catch (error) {
      console.error("Error fetching bookmarks:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchBookmarks();
  }, [fetchBookmarks]);

  const isBookmarked = useCallback(
    (questionId: string) => bookmarkedIds.has(questionId),
    [bookmarkedIds]
  );

  const toggleBookmark = useCallback(
    async (questionId: string) => {
      if (!user) {
        toast.error("বুকমার্ক করতে লগইন করুন");
        return;
      }

      const wasBookmarked = bookmarkedIds.has(questionId);

      // Optimistic update
      setBookmarkedIds((prev) => {
        const newSet = new Set(prev);
        if (wasBookmarked) {
          newSet.delete(questionId);
        } else {
          newSet.add(questionId);
        }
        return newSet;
      });

      try {
        if (wasBookmarked) {
          const { error } = await supabase
            .from("bookmarked_questions")
            .delete()
            .eq("user_id", user.id)
            .eq("question_id", questionId);

          if (error) throw error;
          toast.success("বুকমার্ক সরানো হয়েছে");
        } else {
          const { error } = await supabase
            .from("bookmarked_questions")
            .insert({ user_id: user.id, question_id: questionId });

          if (error) throw error;
          toast.success("বুকমার্ক করা হয়েছে");
        }
      } catch (error) {
        console.error("Error toggling bookmark:", error);
        // Revert optimistic update on error
        setBookmarkedIds((prev) => {
          const newSet = new Set(prev);
          if (wasBookmarked) {
            newSet.add(questionId);
          } else {
            newSet.delete(questionId);
          }
          return newSet;
        });
        toast.error("একটি সমস্যা হয়েছে");
      }
    },
    [user, bookmarkedIds]
  );

  return {
    bookmarkedIds,
    isBookmarked,
    toggleBookmark,
    loading,
    refetch: fetchBookmarks,
    count: bookmarkedIds.size,
  };
}
