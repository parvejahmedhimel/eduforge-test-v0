import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Badge } from "@/components/ui/badge";
import { BookOpen, ChevronRight, Database, Wifi, WifiOff } from "lucide-react";
import { qbIndexedDB } from "@/lib/qbIndexedDB";
import { supabase } from "@/integrations/supabase/client";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

type CachedQBWithSlug = {
  typeId: string;
  name: string;
  slug: string;
  questionCount: number;
};

const OfflineQuestionBank = () => {
  const { isOnline } = useOnlineStatus();
  const [searchParams] = useSearchParams();
  const status = searchParams.get("status");

  const [loading, setLoading] = useState(true);
  const [cachedTypes, setCachedTypes] = useState<CachedQBWithSlug[]>([]);

  const offlineMode = useMemo(() => status === "offline", [status]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const db = await qbIndexedDB.init();
        const tx = db.transaction("cache_meta", "readonly");
        const store = tx.objectStore("cache_meta");

        const metas = await new Promise<any[]>((resolve, reject) => {
          const req = store.getAll();
          req.onerror = () => reject(req.error);
          req.onsuccess = () => resolve(req.result || []);
        });

        // When offline, we still want to show the downloaded QB entries even if meta expired,
        // otherwise users see "no question" until they come online.
        const validMetas = metas.filter((m: any) => Date.now() < m.expiresAt);
        const metasToUse = isOnline ? validMetas : metas;

        if (metasToUse.length === 0) {
          setCachedTypes([]);
          return;
        }

        let slugsData: Array<{ typeId: string; name: string; slug: string }> = [];
        try {
          slugsData = JSON.parse(localStorage.getItem("cached_qb_slugs") || "[]");
        } catch {
          slugsData = [];
        }

        if (isOnline) {
          const typeIds = metasToUse.map((m: any) => m.typeId);
          const { data } = await supabase
            .from("question_bank_types")
            .select("id, name, slug")
            .in("id", typeIds);

          if (data && data.length > 0) {
            const typesWithSlug = metasToUse.map((m: any) => {
              const typeInfo = data.find((t) => t.id === m.typeId);
              return {
                typeId: m.typeId,
                name: typeInfo?.name || m.typeName || "প্রশ্ন ব্যাংক",
                slug:
                  typeInfo?.slug ||
                  slugsData.find((s) => s.typeId === m.typeId)?.slug ||
                  m.typeId,
                questionCount: m.questionCount,
              };
            });
            setCachedTypes(typesWithSlug);
            localStorage.setItem(
              "cached_qb_slugs",
              JSON.stringify(typesWithSlug.map(({ typeId, name, slug }) => ({ typeId, name, slug })))
            );
            return;
          }
        }

        const typesWithSlug = metasToUse.map((m: any) => {
          const cached = slugsData.find((s) => s.typeId === m.typeId);
          return {
            typeId: m.typeId,
            name: cached?.name || m.typeName || "প্রশ্ন ব্যাংক",
            slug: cached?.slug || m.typeId,
            questionCount: m.questionCount,
          };
        });
        setCachedTypes(typesWithSlug);
      } catch (e) {
        console.error("Error loading offline QB list:", e);
        setCachedTypes([]);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [isOnline]);

  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        <div className="flex items-start justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold gradient-text">অফলাইন প্রশ্ন ব্যাংক</h1>
            <p className="text-sm text-muted-foreground mt-1">
              ডাউনলোড করা প্রশ্ন ব্যাংকগুলো এখান থেকে খুলতে পারবেন
            </p>
          </div>
          <Badge variant="secondary" className="shrink-0">
            {isOnline ? (
              <span className="inline-flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5" /> অনলাইন
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5" /> অফলাইন
              </span>
            )}
          </Badge>
        </div>

        {offlineMode && (
          <div className="mb-4">
            <Badge className="bg-primary/10 text-primary border-primary/20" variant="outline">
              Offline mode view
            </Badge>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center min-h-[40vh]">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <div className="space-y-4">
            {cachedTypes.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center">
                  <Database className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="font-semibold">কোনো প্রশ্ন ব্যাংক ডাউনলোড করা নেই</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    অনলাইনে গিয়ে প্রশ্ন ব্যাংকে ঢুকে “Download/Refresh” দিন
                  </p>
                  <div className="mt-4">
                    <Button asChild className="bg-gradient-primary">
                      <Link to="/question-bank">প্রশ্ন ব্যাংকে যান</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {cachedTypes.map((t) => (
                  <Link key={t.typeId} to={`/questionbank/${t.slug}?status=offline`} className="block">
                    <Card className="hover:border-primary/40 transition-colors">
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <BookOpen className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{t.name}</p>
                            <p className="text-xs text-muted-foreground">{t.questionCount} প্রশ্ন</p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default OfflineQuestionBank;
