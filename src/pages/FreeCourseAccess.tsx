import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { CheckCircle, ArrowRight, Gift, AlertCircle } from "lucide-react";
import { toast } from "sonner";

const FreeCourseAccess = () => {
  const { coursename } = useParams<{ coursename: string }>();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [alreadyEnrolled, setAlreadyEnrolled] = useState(false);
  const [courseData, setCourseData] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      // Redirect to login with return URL
      navigate(`/login?redirect=/course/${coursename}/access=free`);
      return;
    }

    checkAndGrantAccess();
  }, [user, authLoading, coursename]);

  const checkAndGrantAccess = async () => {
    if (!user || !coursename) return;

    try {
      // Fetch course
      const { data: course, error: courseError } = await supabase
        .from("courses")
        .select("id, name, price, discounted_price")
        .eq("slug", coursename)
        .eq("is_active", true)
        .maybeSingle();

      if (courseError || !course) {
        setError("কোর্স পাওয়া যায়নি");
        setLoading(false);
        return;
      }

      // Check if course is free
      const effectivePrice = course.discounted_price ?? course.price;
      if (effectivePrice > 0) {
        setError("এই কোর্সটি ফ্রি নয়");
        setLoading(false);
        return;
      }

      setCourseData({ id: course.id, name: course.name });

      // Check if already enrolled
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .maybeSingle();

      if (enrollment) {
        setAlreadyEnrolled(true);
        setAccessGranted(true);
        setLoading(false);
        return;
      }

      // Grant access automatically
      setProcessing(true);
      const { error: enrollError } = await supabase.from("enrollments").insert({
        user_id: user.id,
        course_id: course.id,
        payment_id: null, // Free course, no payment
      });

      if (enrollError) {
        console.error("Enrollment error:", enrollError);
        setError("অ্যাক্সেস দিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
        setProcessing(false);
        setLoading(false);
        return;
      }

      setAccessGranted(true);
      toast.success("ফ্রি কোর্সে অ্যাক্সেস পেয়েছেন! 🎉");
    } catch (err) {
      console.error(err);
      setError("কিছু সমস্যা হয়েছে");
    } finally {
      setProcessing(false);
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center space-y-4">
            <LoadingSpinner size="lg" />
            <p className="text-muted-foreground">
              {processing ? "অ্যাক্সেস দেওয়া হচ্ছে..." : "লোড হচ্ছে..."}
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center px-4">
          <Card className="max-w-md w-full">
            <CardContent className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8 text-destructive" />
              </div>
              <h2 className="text-xl font-bold">{error}</h2>
              <Button onClick={() => navigate("/courses")} variant="outline">
                কোর্স দেখুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen flex items-center justify-center px-4 py-12">
        <Card className="max-w-md w-full border-primary/20">
          <CardContent className="p-8 text-center space-y-6">
            {/* Success Icon */}
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center mx-auto relative">
              <Gift className="w-10 h-10 text-primary" />
              <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-primary-foreground" />
              </div>
            </div>

            {/* Message */}
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-primary">
                {alreadyEnrolled ? "আপনি ইতিমধ্যে ভর্তি আছেন!" : "অ্যাক্সেস সফল! 🎉"}
              </h1>
              {courseData && (
                <p className="text-muted-foreground">
                  <span className="font-semibold">{courseData.name}</span> কোর্সে{" "}
                  {alreadyEnrolled ? "আপনার অ্যাক্সেস আছে" : "ফ্রি অ্যাক্সেস পেয়েছেন"}
                </p>
              )}
            </div>

            {/* Access Confirmed Badge */}
            <div className="py-3 px-4 rounded-xl bg-primary/10 border border-primary/20">
              <div className="flex items-center justify-center gap-2 text-primary">
                <CheckCircle className="w-5 h-5" />
                <span className="font-semibold">অ্যাক্সেস নিশ্চিত হয়েছে</span>
              </div>
            </div>

            {/* CTA Button */}
            <Button
              onClick={() => navigate("/dashboard")}
              className="w-full h-12 text-lg bg-gradient-primary hover:opacity-90"
            >
              ড্যাশবোর্ডে যান
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default FreeCourseAccess;
