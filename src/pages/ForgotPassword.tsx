import { useState } from "react";
import { Link } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { BookOpen, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import LoadingSpinner from "@/components/ui/loading-spinner";

const ForgotPassword = () => {
  const { settings } = useSiteSettings();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Call custom edge function for Bengali email template
      const { data, error } = await supabase.functions.invoke("send-password-reset", {
        body: {
          email: email,
          redirectUrl: "https://course.parvejahmed.me/reset-password",
          siteName: settings.general.site_name || "EduPlatform",
        },
      });

      if (error) {
        throw error;
      }

      if (!data?.success) {
        throw new Error(data?.error || "Failed to send reset email");
      }

      setEmailSent(true);
      toast.success("ইমেইল পাঠানো হয়েছে!");
    } catch (error: any) {
      console.error("Password reset error:", error);
      toast.error("পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে", {
        description: error.message || "অনুগ্রহ করে আবার চেষ্টা করুন",
      });
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-hero">
      <div className="w-full max-w-md space-y-8 animate-fade-in">
        {/* Logo */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2">
            {settings.general.logo_url ? (
              <img 
                src={settings.general.logo_url} 
                alt={settings.general.site_name || "Logo"} 
                className="w-12 h-12 rounded-xl object-contain"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center">
                <BookOpen className="w-7 h-7 text-primary-foreground" />
              </div>
            )}
            <span className="text-2xl font-bold gradient-text">
              {settings.general.site_name || "EduPlatform"}
            </span>
          </Link>
        </div>

        <Card className="glass border-border/50">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">পাসওয়ার্ড ভুলে গেছেন?</CardTitle>
            <CardDescription>
              আপনার ইমেইল দিন, আমরা পাসওয়ার্ড রিসেট লিংক পাঠাবো
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {emailSent ? (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-green-500/10 flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-green-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">ইমেইল পাঠানো হয়েছে!</h3>
                  <p className="text-muted-foreground mt-2 text-sm">
                    <strong>{email}</strong> এ একটি পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। 
                    আপনার ইনবক্স চেক করুন।
                  </p>
                </div>
                <div className="pt-4 space-y-3">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setEmailSent(false)}
                  >
                    অন্য ইমেইল ব্যবহার করুন
                  </Button>
                  <Link to="/login">
                    <Button variant="ghost" className="w-full">
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      লগ ইন পেজে ফিরে যান
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">ইমেইল</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 bg-gradient-primary hover:opacity-90"
                  disabled={loading}
                >
                  {loading ? <LoadingSpinner size="sm" /> : "রিসেট লিংক পাঠান"}
                </Button>

                <Link to="/login">
                  <Button variant="ghost" className="w-full">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    লগ ইন পেজে ফিরে যান
                  </Button>
                </Link>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPassword;
