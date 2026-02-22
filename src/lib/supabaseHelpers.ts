import { supabase } from "@/integrations/supabase/client";

const BATCH_SIZE = 1000;

/**
 * Fetches all question IDs linked to a question bank type.
 * Bypasses Supabase's 1000 row limit by paginating through all results.
 */
export async function fetchAllQuestionIdsByType(questionBankTypeId: string): Promise<string[]> {
  const allIds: string[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from("question_question_bank_types")
      .select("question_id")
      .eq("question_bank_type_id", questionBankTypeId)
      .range(from, from + BATCH_SIZE - 1);

    if (error) {
      console.error("Error fetching question IDs:", error);
      break;
    }

    if (data && data.length > 0) {
      allIds.push(...data.map(r => r.question_id));
      from += BATCH_SIZE;
      hasMore = data.length === BATCH_SIZE;
    } else {
      hasMore = false;
    }
  }

  return allIds;
}

/**
 * Fetches all question IDs that match given subject IDs.
 * Bypasses Supabase's 1000 row limit by paginating through all results.
 */
export async function fetchAllQuestionIdsBySubjects(subjectIds: string[]): Promise<string[]> {
  const allIds: string[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from("questions")
      .select("id")
      .in("subject_id", subjectIds)
      .range(from, from + BATCH_SIZE - 1);

    if (error) {
      console.error("Error fetching question IDs by subjects:", error);
      break;
    }

    if (data && data.length > 0) {
      allIds.push(...data.map(r => r.id));
      from += BATCH_SIZE;
      hasMore = data.length === BATCH_SIZE;
    } else {
      hasMore = false;
    }
  }

  return allIds;
}
