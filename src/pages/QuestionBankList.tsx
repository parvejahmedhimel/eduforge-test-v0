import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuestionBankAccess } from "@/hooks/useQuestionBankAccess";
import Layout from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Lock, BookOpen, GraduationCap, Building2, Target, Library, FileText, ArrowRight } from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "book": BookOpen,
  "graduation-cap": GraduationCap,
  "building-2": Building2,
  "target": Target,
  "library": Library,
  "file-text": FileText,
};

const QuestionBankList = () => {
  const { user, loading: authLoading } = useAuth();
  const { accessibleTypes, loading: accessLoading } = useQuestionBankAccess();
  const navigate = useNavigate();

  // If user has access to only one type, redirect directly
  useEffect(() => {
    if (!accessLoading && accessibleTypes.length === 1) {
      navigate(`/question-bank/${accessibleTypes[0].slug}`, { replace: true });
    }
  }, [accessibleTypes, accessLoading, navigate]);

  if (authLoading || accessLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">লগইন প্রয়োজন</h2>
              <p className="text-muted-foreground mb-6">
                প্রশ্ন ব্যাংক দেখতে লগইন করুন
              </p>
              <Button onClick={() => navigate("/login")} className="bg-gradient-primary">
                লগইন করুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // If no access at all
  if (accessibleTypes.length === 0) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-12">
          <Card className="max-w-md mx-auto text-center">
            <CardContent className="py-12">
              <Lock className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">অ্যাক্সেস নেই</h2>
              <p className="text-muted-foreground mb-6">
                প্রশ্ন ব্যাংক অ্যাক্সেস পেতে একটি কোর্স কিনুন যেখানে প্রশ্ন ব্যাংক অ্যাক্সেস চালু আছে
              </p>
              <Button onClick={() => navigate("/courses")} className="bg-gradient-primary">
                কোর্স দেখুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Show list of accessible types (only if more than 1)
  return (
    <Layout>
      <div className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold gradient-text">প্রশ্ন ব্যাংক</h1>
          <p className="text-muted-foreground mt-1">
            আপনার অ্যাক্সেস থাকা প্রশ্ন ব্যাংকসমূহ
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {accessibleTypes.map((type) => {
            const IconComp = ICON_MAP["library"] || Library;

            return (
              <Link key={type.id} to={`/question-bank/${type.slug}`}>
                <Card className="relative overflow-hidden transition-all hover:shadow-lg hover:border-primary/50 group cursor-pointer">
                  <CardContent className="p-6">
                    {/* Icon */}
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-gradient-primary/10">
                      <IconComp className="w-7 h-7 text-primary" />
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-semibold mb-2 group-hover:text-primary transition-colors">
                      {type.name} প্রশ্ন ব্যাংক
                    </h3>

                    {/* Action Button */}
                    <Button className="w-full bg-gradient-primary group mt-4">
                      প্রশ্ন দেখুন
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </Layout>
  );
};

export default QuestionBankList;
