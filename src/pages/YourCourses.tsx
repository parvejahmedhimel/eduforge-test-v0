import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/loading-spinner";
import {
  BookOpen,
  Crown,
  ArrowRight,
  CheckCircle,
  ShoppingCart,
  GraduationCap,
  Sparkles,
  Award,
} from "lucide-react";

interface Enrollment {
  id: string;
  course_id: string;
  enrolled_at: string;
  courses: {
    id: string;
    name: string;
    slug: string;
    thumbnail_url: string | null;
    description: string | null;
  };
}

const YourCourses = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEnrollments = async () => {
      if (authLoading) return;
      
      if (!user) {
        navigate("/login");
        return;
      }

      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          id, course_id, enrolled_at,
          courses(id, name, slug, thumbnail_url, description)
        `)
        .eq("user_id", user.id)
        .order("enrolled_at", { ascending: false });

      if (data) {
        setEnrollments(data as unknown as Enrollment[]);
      }
      setLoading(false);
    };

    fetchEnrollments();
  }, [user, authLoading, navigate]);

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
            <div className="p-3 rounded-xl bg-gradient-primary">
              <GraduationCap className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">আমার কোর্সসমূহ</h1>
              <p className="text-sm text-muted-foreground">আপনি যে কোর্সগুলো কিনেছেন</p>
            </div>
          </div>

          {/* Course List */}
          {enrollments.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-16 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-muted flex items-center justify-center">
                  <BookOpen className="w-10 h-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">কোনো কোর্স নেই</h3>
                <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                  আপনি এখনো কোনো কোর্স কেনেননি। নতুন কোর্স কিনে শিখতে শুরু করুন!
                </p>
                <Link to="/courses">
                  <Button className="gap-2 bg-gradient-primary">
                    <ShoppingCart className="w-4 h-4" />
                    কোর্স কিনুন
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {enrollments.map((enrollment, index) => (
                <Card
                  key={enrollment.id}
                  className="overflow-hidden hover:border-primary/30 hover:shadow-lg transition-all duration-300 animate-fade-in"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <CardContent className="p-0">
                    <div className="flex flex-col sm:flex-row">
                      {/* Thumbnail */}
                      <div className="relative sm:w-48 aspect-video sm:aspect-square shrink-0">
                        <img
                          src={enrollment.courses.thumbnail_url || "/placeholder.svg"}
                          alt={enrollment.courses.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent sm:bg-gradient-to-r" />
                        <Badge className="absolute top-3 left-3 bg-primary/90 text-primary-foreground">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          কেনা হয়েছে
                        </Badge>
                      </div>

                      {/* Content */}
                      <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between">
                        <div>
                          <h3 className="text-lg font-semibold mb-1 line-clamp-1">
                            {enrollment.courses.name}
                          </h3>
                          {enrollment.courses.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                              {enrollment.courses.description}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            কেনা হয়েছে: {new Date(enrollment.enrolled_at).toLocaleDateString("bn-BD")}
                          </p>
                        </div>

                        <div className="mt-4">
                          <Link to={`/course/${enrollment.courses.slug}/details/premium=true`}>
                            <Button className="w-full sm:w-auto gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90 text-white">
                              <Crown className="w-4 h-4" />
                              প্রিমিয়াম কন্টেন্ট দেখুন
                              <ArrowRight className="w-4 h-4" />
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Buy More Courses Section */}
          <div className="grid gap-4 mt-8 md:grid-cols-2">
            {/* Certificates Card */}
            <Card className="overflow-hidden border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-transparent to-orange-500/5">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 shrink-0">
                    <Award className="w-8 h-8 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-1">সার্টিফিকেট</h3>
                    <p className="text-sm text-muted-foreground">
                      আপনার অর্জিত সার্টিফিকেট দেখুন ও ডাউনলোড করুন
                    </p>
                  </div>
                  <Link to="/certificates">
                    <Button className="gap-2 shrink-0 bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90">
                      <Award className="w-4 h-4" />
                      দেখুন
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Buy More Courses Card */}
            <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-transparent to-accent/5">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                  <div className="p-4 rounded-2xl bg-gradient-primary shrink-0">
                    <Sparkles className="w-8 h-8 text-primary-foreground" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-1">আরো কোর্স কিনতে চান?</h3>
                    <p className="text-sm text-muted-foreground">
                      আমাদের সকল কোর্স দেখুন এবং আপনার পছন্দের কোর্সে ভর্তি হন
                    </p>
                  </div>
                  <Link to="/courses">
                    <Button variant="outline" className="gap-2 shrink-0">
                      <BookOpen className="w-4 h-4" />
                      সকল কোর্স
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default YourCourses;
