import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { generateCertificate } from "@/lib/certificateGenerator";
import { toast } from "sonner";
import {
  Award,
  Download,
  Calendar,
  BookOpen,
  CheckCircle,
} from "lucide-react";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

interface CourseCompletion {
  id: string;
  certificate_id: string;
  completed_at: string;
  course_id: string;
  courses: {
    id: string;
    name: string;
    slug: string;
    thumbnail_url: string | null;
  };
}

const Certificates = () => {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSiteSettings();
  const navigate = useNavigate();
  const [completions, setCompletions] = useState<CourseCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<{ full_name: string } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (authLoading) return;

      if (!user) {
        navigate("/login");
        return;
      }

      // Fetch profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .single();

      if (profileData) {
        setProfiles(profileData);
      }

      // Fetch completions
      const { data: completionData } = await supabase
        .from("course_completions")
        .select(`
          id, certificate_id, completed_at, course_id,
          courses(id, name, slug, thumbnail_url)
        `)
        .eq("user_id", user.id)
        .order("completed_at", { ascending: false });

      if (completionData) {
        setCompletions(completionData as unknown as CourseCompletion[]);
      }

      setLoading(false);
    };

    fetchData();
  }, [user, authLoading, navigate]);

  const handleDownloadCertificate = async (completion: CourseCompletion) => {
    try {
      setGenerating(completion.id);
      
      await generateCertificate({
        studentName: profiles?.full_name || "Student",
        courseName: completion.courses.name,
        completionDate: completion.completed_at,
        certificateId: completion.certificate_id,
        siteName: settings?.general?.site_name || "SolveSphere",
        logoUrl: settings?.general?.logo_url || "/logo.png",
      });

      toast.success("সার্টিফিকেট ডাউনলোড হয়েছে!");
    } catch (error) {
      toast.error("সার্টিফিকেট ডাউনলোড করতে সমস্যা হয়েছে");
    } finally {
      setGenerating(null);
    }
  };

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen pb-28 md:pb-24 lg:pb-12 py-6 md:py-8">
        <div className="container mx-auto px-4">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-warning">
              <Award className="w-6 h-6 text-warning-foreground" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">সার্টিফিকেট</h1>
              <p className="text-sm text-muted-foreground">আপনার অর্জিত সার্টিফিকেটসমূহ</p>
            </div>
          </div>

          {/* Earned Certificates */}
          {completions.length > 0 ? (
            <div className="mb-8">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-primary" />
                অর্জিত সার্টিফিকেট ({completions.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {completions.map((completion) => (
                  <Card
                    key={completion.id}
                    className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 hover:shadow-lg transition-all"
                  >
                    <CardContent className="p-0">
                      <div className="flex">
                        {/* Thumbnail */}
                        <div className="relative w-24 sm:w-32 shrink-0">
                          <img
                            src={completion.courses.thumbnail_url || "/placeholder.svg"}
                            alt={completion.courses.name}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent to-card/80" />
                        </div>

                        {/* Content */}
                        <div className="flex-1 p-4 flex flex-col justify-between">
                          <div>
                            <Badge className="mb-2 bg-primary/20 text-primary border-primary/30">
                              <Award className="w-3 h-3 mr-1" />
                              সম্পন্ন
                            </Badge>
                            <h3 className="font-semibold line-clamp-1 mb-1">
                              {completion.courses.name}
                            </h3>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(completion.completed_at), "dd MMM, yyyy", { locale: bn })}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              ID: {completion.certificate_id}
                            </p>
                          </div>

                          <Button
                            size="sm"
                            onClick={() => handleDownloadCertificate(completion)}
                            disabled={generating === completion.id}
                            className="mt-3 gap-2 bg-warning hover:bg-warning/90 text-warning-foreground"
                          >
                            {generating === completion.id ? (
                              <LoadingSpinner size="sm" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                            ডাউনলোড
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <Card className="border-dashed">
              <CardContent className="py-16 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-muted flex items-center justify-center">
                  <Award className="w-10 h-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">কোনো সার্টিফিকেট নেই</h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                  কোর্সে ভর্তি হয়ে শেষ করলে এডমিন সার্টিফিকেট দিবেন
                </p>
                <Button
                  onClick={() => navigate("/courses")}
                  className="gap-2 bg-gradient-primary"
                >
                  <BookOpen className="w-4 h-4" />
                  কোর্স দেখুন
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Certificates;
