import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CoursesByType from "@/components/home/CoursesByType";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import LoadingSpinner from "@/components/ui/loading-spinner";
import {
  GraduationCap,
  Trophy,
  Users,
  BookOpen,
  ArrowRight,
  CheckCircle,
  Zap,
  LayoutDashboard,
} from "lucide-react";

const Index = () => {
  const { user } = useAuth();
  const { settings, loading } = useSiteSettings();

  // Show elegant loader only for first-time visitors (no cache)
  if (loading && !settings.general.site_name) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <LoadingSpinner size="lg" />
          <p className="text-muted-foreground animate-pulse">লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  const stats = [
    { icon: Users, value: settings.stats.students, label: "শিক্ষার্থী" },
    { icon: BookOpen, value: settings.stats.courses, label: "কোর্স" },
    { icon: Trophy, value: settings.stats.success_rate, label: "সাফল্যের হার" },
    { icon: GraduationCap, value: settings.stats.mentors, label: "মেন্টর" },
  ];

  const features = [
    "লাইভ এবং প্র্যাক্টিস পরীক্ষা",
    "বিস্তারিত ফলাফল বিশ্লেষণ",
    "লিডারবোর্ড র‍্যাংকিং",
    "মোবাইল ফ্রেন্ডলি",
    "২৪/৭ সাপোর্ট",
    "সার্টিফিকেট প্রদান",
  ];

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        {/* Background Effects */}
        <div className="absolute inset-0 bg-gradient-hero" />
        <div className="absolute top-20 right-20 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 left-20 w-72 h-72 bg-accent/10 rounded-full blur-3xl animate-float" style={{ animationDelay: "2s" }} />

        <div className="container relative z-10 mx-auto px-4 py-20">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <Badge variant="secondary" className="px-4 py-2 text-sm animate-fade-in">
              <Zap className="w-4 h-4 mr-2 inline text-primary" />
              {settings.general.site_description || "বাংলাদেশের সেরা অনলাইন শিক্ষা প্ল্যাটফর্ম"}
            </Badge>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight animate-fade-in" style={{ animationDelay: "0.1s" }}>
              আপনার{" "}
              <span className="gradient-text">সাফল্যের</span>{" "}
              যাত্রা শুরু করুন
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto animate-fade-in" style={{ animationDelay: "0.2s" }}>
              HSC, বিশ্ববিদ্যালয় ভর্তি, এবং চাকরির প্রস্তুতি নিন বাংলাদেশের সেরা শিক্ষকদের সাথে। লাইভ ক্লাস, মক টেস্ট, এবং আরও অনেক কিছু।
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-in" style={{ animationDelay: "0.3s" }}>
              <Link to="/courses">
                <Button size="lg" className="h-14 px-8 text-lg bg-gradient-primary hover:opacity-90 animate-pulse-glow">
                  কোর্স দেখুন
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <Link to="/how-to-buy">
                <Button size="lg" variant="outline" className="h-14 px-8 text-lg">
                  কিভাবে কিনবেন
                </Button>
              </Link>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-12 animate-fade-in" style={{ animationDelay: "0.4s" }}>
              {stats.map((stat, i) => (
                <div key={i} className="text-center space-y-2">
                  <stat.icon className="w-8 h-8 mx-auto text-primary" />
                  <div className="text-2xl md:text-3xl font-bold">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              কেন <span className="gradient-text">{settings.general.site_name || "EduPlatform"}</span> বেছে নেবেন?
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              আমরা আপনার শিক্ষাকে আরও সহজ এবং কার্যকর করতে প্রতিশ্রুতিবদ্ধ
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <div
                key={i}
                className="flex items-center gap-4 p-6 rounded-xl bg-card border border-border hover:border-primary/30 transition-colors"
              >
                <div className="p-2 rounded-lg bg-primary/10">
                  <CheckCircle className="w-6 h-6 text-primary" />
                </div>
                <span className="font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Courses By Type Section */}
      <CoursesByType />

      {/* CTA Section */}
      <section className="py-20 bg-gradient-primary">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-primary-foreground">
            {user ? "আপনার ড্যাশবোর্ডে যান" : "আজই শুরু করুন আপনার শিক্ষা যাত্রা"}
          </h2>
          <p className="text-primary-foreground/80 mb-8 max-w-2xl mx-auto">
            {user 
              ? "আপনার কোর্স, পরীক্ষা এবং অগ্রগতি দেখতে ড্যাশবোর্ডে যান।"
              : "হাজার হাজার শিক্ষার্থী ইতিমধ্যে আমাদের সাথে সফল হয়েছে। আপনিও যোগ দিন আজই।"
            }
          </p>
          <Link to={user ? "/dashboard" : "/register"}>
            <Button size="lg" variant="secondary" className="h-14 px-8 text-lg">
              {user ? (
                <>
                  <LayoutDashboard className="mr-2 w-5 h-5" />
                  ড্যাশবোর্ডে যান
                </>
              ) : (
                <>
                  ফ্রি রেজিস্ট্রেশন করুন
                  <ArrowRight className="ml-2 w-5 h-5" />
                </>
              )}
            </Button>
          </Link>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
