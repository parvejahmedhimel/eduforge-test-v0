import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WifiOff, Database, X, ChevronRight, BookOpen, CheckCircle, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { qbIndexedDB } from "@/lib/qbIndexedDB";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface CachedQBWithSlug {
  typeId: string;
  name: string;
  slug: string;
  questionCount: number;
}

const OfflineBanner = () => {
  const { cachedSession, user } = useAuth();
  const { isOnline } = useOnlineStatus();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(false);
  const [cachedTypes, setCachedTypes] = useState<CachedQBWithSlug[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasAnyCachedData, setHasAnyCachedData] = useState(false);
  const [qbAccessCount, setQbAccessCount] = useState(0);

  // Don't show on exam pages - exam needs uninterrupted experience
  const isExamPage = location.pathname.includes("/exams/") || 
                     location.pathname.includes("/exam-type-") ||
                     location.pathname.match(/\/courses\/[^/]+\/[^/]+$/) !== null;

  // Cache user access data when online
  useEffect(() => {
    const cacheUserAccessData = async () => {
      if (!isOnline || !user) return;
      
      try {
        // Fetch and cache enrollments with course details
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("id, course_id, courses:course_id(id, name, slug)")
          .eq("user_id", user.id);
        
        if (enrollments && enrollments.length > 0) {
          const cachedEnrollments = enrollments.map((e: any) => ({
            id: e.id,
            course_id: e.course_id,
            course_name: e.courses?.name || "",
            course_slug: e.courses?.slug || "",
          }));
          await qbIndexedDB.saveEnrollments(cachedEnrollments);
          await qbIndexedDB.saveUserAccessMeta(user.id);
        }
      } catch (error) {
        console.error("Error caching user access data:", error);
      }
    };
    
    cacheUserAccessData();
  }, [isOnline, user]);

  // Load cached QB types with slugs
  useEffect(() => {
    const loadCachedData = async () => {
      setLoading(true);
      try {
        // Get cache meta from IndexedDB for questions
        const db = await qbIndexedDB.init();
        
        const transaction = db.transaction("cache_meta", "readonly");
        const store = transaction.objectStore("cache_meta");
        
        const request = store.getAll();
        
        request.onsuccess = async () => {
          const metas = request.result || [];
          const validMetas = metas.filter((m: any) => Date.now() < m.expiresAt);
          
          // Also check QB access cache
          const cachedQBAccess = await qbIndexedDB.getQBAccess();
          setQbAccessCount(cachedQBAccess.length);
          
          const hasQBData = validMetas.length > 0;
          const hasAccessData = cachedQBAccess.length > 0;
          setHasAnyCachedData(hasQBData || hasAccessData);
          
          if (validMetas.length === 0) {
            setCachedTypes([]);
            setLoading(false);
            return;
          }
          
           // Use cached type names from meta, or fetch from backend if online
           if (isOnline) {
            const typeIds = validMetas.map((m: any) => m.typeId);
            const { data } = await supabase
              .from("question_bank_types")
              .select("id, name, slug")
              .in("id", typeIds);
            
            if (data) {
              const typesWithSlug = validMetas.map((m: any) => {
                const typeInfo = data.find((t) => t.id === m.typeId);
                return {
                  typeId: m.typeId,
                  name: typeInfo?.name || m.typeName || "প্রশ্ন ব্যাংক",
                  slug: typeInfo?.slug || m.typeId,
                  questionCount: m.questionCount,
                };
              });
              setCachedTypes(typesWithSlug);
              localStorage.setItem("cached_qb_slugs", JSON.stringify(typesWithSlug));
            }
          } else {
            // Use typeName from cache meta or localStorage slugs
            const cachedSlugs = localStorage.getItem("cached_qb_slugs");
            const slugsData = cachedSlugs ? JSON.parse(cachedSlugs) : [];
            
            const typesWithSlug = validMetas.map((m: any) => {
              const cached = slugsData.find((s: any) => s.typeId === m.typeId);
              return {
                typeId: m.typeId,
                name: cached?.name || m.typeName || "প্রশ্ন ব্যাংক",
                slug: cached?.slug || m.typeId,
                questionCount: m.questionCount,
              };
            });
            setCachedTypes(typesWithSlug);
          }
          setLoading(false);
        };
      } catch (error) {
        console.error("Error loading cached types:", error);
        setLoading(false);
      }
    };

    loadCachedData();
  }, [isOnline]);

  // Don't show if online, dismissed, or on exam page
  if (isOnline || dismissed || isExamPage) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 animate-fade-in">
      {/* Compact top banner - always visible when offline */}
      <div className="bg-destructive/90 backdrop-blur-sm text-destructive-foreground px-4 py-2.5 shadow-lg">
        <div className="max-w-screen-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="text-sm font-medium truncate">
              অফলাইন মোড — ইন্টারনেট সংযোগ নেই
            </span>
            {cachedTypes.length > 0 && (
              <Badge variant="secondary" className="text-xs shrink-0 bg-background/20 text-destructive-foreground border-none">
                {cachedTypes.length}টি QB সংরক্ষিত
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {cachedTypes.length > 0 && (
              <Link
                to={`/question-bank/${cachedTypes[0].slug}`}
                className="text-xs underline underline-offset-2 hover:no-underline whitespace-nowrap"
              >
                প্রশ্ন ব্যাংক যান
              </Link>
            )}
            <button
              onClick={() => setDismissed(true)}
              className="p-1 hover:bg-background/20 rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OfflineBanner;