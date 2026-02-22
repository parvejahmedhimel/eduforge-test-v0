import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { qbIndexedDB, CachedQuestion, CachedSubject, CachedPaper, CachedUnit, CacheMeta } from "@/lib/qbIndexedDB";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface UseQBCacheOptions {
  typeId: string | null;
  typeName?: string;
  enabled?: boolean;
}

interface UseQBCacheResult {
  // Cache status
  isCacheValid: boolean;
  cacheInfo: CacheMeta | null;
  isOnline: boolean;
  
  // Download state
  isDownloading: boolean;
  downloadProgress: number;
  downloadStatus: string;
  
  // Actions
  downloadCache: () => Promise<void>;
  refreshCache: () => Promise<void>;
  clearCache: () => Promise<void>;
  
  // Get cached data
  getCachedQuestions: () => Promise<CachedQuestion[]>;
  getCachedSubjects: () => Promise<CachedSubject[]>;
  getCachedPapers: () => Promise<CachedPaper[]>;
  getCachedUnits: () => Promise<CachedUnit[]>;
  
  // Should use cache flag
  shouldUseCache: boolean;
}

const BATCH_SIZE = 500;

export const useQBCache = ({ typeId, typeName, enabled = true }: UseQBCacheOptions): UseQBCacheResult => {
  const [isCacheValid, setIsCacheValid] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<CacheMeta | null>(null);
  const { isOnline } = useOnlineStatus();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStatus, setDownloadStatus] = useState("");

  // Check cache validity on mount and when typeId changes
  useEffect(() => {
    const checkCache = async () => {
      if (!typeId || !enabled) return;

      try {
        const valid = await qbIndexedDB.isCacheValid(typeId);
        setIsCacheValid(valid);

        const meta = await qbIndexedDB.getCacheMeta(typeId);
        setCacheInfo(meta);
      } catch (error) {
        console.error("Error checking cache:", error);
        setIsCacheValid(false);
      }
    };

    checkCache();
  }, [typeId, enabled]);

  const downloadCache = useCallback(async () => {
    if (!typeId || isDownloading) return;

    setIsDownloading(true);
    setDownloadProgress(0);
    setDownloadStatus("ডাউনলোড শুরু হচ্ছে...");

    try {
      // First, clear existing cache for this type
      await qbIndexedDB.clearCacheForType(typeId);

      // Get total count first using junction table
      setDownloadStatus("প্রশ্ন গণনা করা হচ্ছে...");
      const { count: totalCount } = await supabase
        .from("questions")
        .select("*, question_question_bank_types!inner(question_bank_type_id)", { count: "exact", head: true })
        .eq("question_question_bank_types.question_bank_type_id", typeId);

      const total = totalCount || 0;
      let downloaded = 0;

      // Download questions in batches via junction table
      setDownloadStatus(`${total} টি প্রশ্ন ডাউনলোড হচ্ছে...`);

      while (downloaded < total) {
        const { data: questions, error } = await supabase
          .from("questions")
          .select(`
            id, question_text, options, correct_answer, explanation, is_latex, difficulty, 
            subject_id, paper_id, unit_id, question_bank_type_id, image_url,
            question_question_bank_types!inner(question_bank_type_id)
          `)
          .eq("question_question_bank_types.question_bank_type_id", typeId)
          .range(downloaded, downloaded + BATCH_SIZE - 1);

        if (error) throw error;

        if (questions && questions.length > 0) {
          // Map and add the type_id for local indexing
          const mappedQuestions = questions.map(q => ({
            ...q,
            question_bank_type_id: typeId, // Ensure it has the type_id for IndexedDB index
          })) as CachedQuestion[];
          
          await qbIndexedDB.saveQuestions(mappedQuestions);
          downloaded += questions.length;
          setDownloadProgress(Math.round((downloaded / total) * 100));
          setDownloadStatus(`${downloaded}/${total} প্রশ্ন ডাউনলোড হয়েছে`);
        } else {
          break;
        }
      }

      // Download subjects, papers, units
      setDownloadStatus("বিষয়, পত্র, অধ্যায় ডাউনলোড হচ্ছে...");

      const [subjectsRes, papersRes, unitsRes] = await Promise.all([
        supabase.from("subjects").select("*").eq("question_bank_type_id", typeId),
        supabase.from("papers").select("*").eq("question_bank_type_id", typeId),
        supabase.from("units").select("*").eq("question_bank_type_id", typeId),
      ]);

      if (subjectsRes.data) await qbIndexedDB.saveSubjects(subjectsRes.data as CachedSubject[]);
      if (papersRes.data) await qbIndexedDB.savePapers(papersRes.data as CachedPaper[]);
      if (unitsRes.data) await qbIndexedDB.saveUnits(unitsRes.data as CachedUnit[]);

      // Save cache metadata
      const meta: CacheMeta = {
        typeId,
        typeName: typeName || "প্রশ্ন ব্যাংক",
        downloadedAt: Date.now(),
        questionCount: downloaded,
        expiresAt: qbIndexedDB.getExpiryDate(),
      };
      await qbIndexedDB.setCacheMeta(meta);

      setIsCacheValid(true);
      setCacheInfo(meta);
      setDownloadProgress(100);
      setDownloadStatus("ডাউনলোড সম্পন্ন!");
    } catch (error) {
      console.error("Download error:", error);
      setDownloadStatus("ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setIsDownloading(false);
    }
  }, [typeId, isDownloading]);

  const refreshCache = useCallback(async () => {
    if (!typeId) return;
    await qbIndexedDB.clearCacheForType(typeId);
    setIsCacheValid(false);
    setCacheInfo(null);
    await downloadCache();
  }, [typeId, downloadCache]);

  const clearCache = useCallback(async () => {
    if (!typeId) return;
    await qbIndexedDB.clearCacheForType(typeId);
    setIsCacheValid(false);
    setCacheInfo(null);
    setDownloadProgress(0);
    setDownloadStatus("");
  }, [typeId]);

  const getCachedQuestions = useCallback(async (): Promise<CachedQuestion[]> => {
    if (!typeId) return [];
    return qbIndexedDB.getQuestionsByType(typeId);
  }, [typeId]);

  const getCachedSubjects = useCallback(async (): Promise<CachedSubject[]> => {
    if (!typeId) return [];
    return qbIndexedDB.getSubjectsByType(typeId);
  }, [typeId]);

  const getCachedPapers = useCallback(async (): Promise<CachedPaper[]> => {
    if (!typeId) return [];
    return qbIndexedDB.getPapersByType(typeId);
  }, [typeId]);

  const getCachedUnits = useCallback(async (): Promise<CachedUnit[]> => {
    if (!typeId) return [];
    return qbIndexedDB.getUnitsByType(typeId);
  }, [typeId]);

  // Determine if we should use cache
  const shouldUseCache = !isOnline && isCacheValid;

  return {
    isCacheValid,
    cacheInfo,
    isOnline,
    isDownloading,
    downloadProgress,
    downloadStatus,
    downloadCache,
    refreshCache,
    clearCache,
    getCachedQuestions,
    getCachedSubjects,
    getCachedPapers,
    getCachedUnits,
    shouldUseCache,
  };
};
