import { useEffect, useState } from "react";
import Layout from "@/components/layout/Layout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

const Community = () => {
  const [communityUrl, setCommunityUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCommunityUrl = async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "community")
        .maybeSingle();
      
      if (data?.value && typeof data.value === "object" && "url" in data.value) {
        setCommunityUrl((data.value as { url: string }).url);
      }
      setLoading(false);
    };
    fetchCommunityUrl();
  }, []);

  if (loading) {
    return (
      <Layout hideBottomNav showFooter={false}>
        <div className="container py-8 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  if (!communityUrl) {
    return (
      <Layout hideBottomNav showFooter={false}>
        <div className="container py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-semibold mb-2">কমিউনিটি পেজ</h2>
              <p className="text-muted-foreground">
                কমিউনিটি URL সেট করা হয়নি। অ্যাডমিন সেটিংস থেকে URL সেট করুন।
              </p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout hideBottomNav showFooter={false}>
      <div className="w-full h-[calc(100vh-64px)]">
        <iframe
          src={communityUrl}
          className="w-full h-full border-0"
          title="Community"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    </Layout>
  );
};

export default Community;
