import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { BookOpen, Lock, Eye, EyeOff, CheckCircle, AlertCircle } from "lucide-react";
import LoadingSpinner from "@/components/ui/loading-spinner";

const ResetPassword = () => {
  const { updatePassword } = useAuth();
  const { settings } = useSiteSettings();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    // Handle the recovery token from URL hash or query params
    const handleRecoveryToken = async () => {
      try {
        // First check query params for token_hash (from custom edge function)
        const tokenHash = searchParams.get("token_hash");
        const typeParam = searchParams.get("type");
        
        if (tokenHash && typeParam === "recovery") {
          // Verify OTP directly - bypassing Supabase verify endpoint
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });

          if (!error && data?.session) {
            setIsValidSession(true);
            // Clear the query params from URL for cleaner look
            window.history.replaceState(null, "", window.location.pathname);
          } else {
            console.error("OTP verification failed:", error);
          }
          setCheckingSession(false);
          return;
        }

        // Check URL hash for tokens (legacy Supabase flow)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const type = hashParams.get("type");

        if (accessToken && type === "recovery") {
          // First sign out any existing session to prevent auto-login behavior
          await supabase.auth.signOut();
          
          // Set the session with the recovery tokens
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken || "",
          });

          if (!error) {
            setIsValidSession(true);
            // Clear the hash from URL for cleaner look
            window.history.replaceState(null, "", window.location.pathname);
          }
        } else {
          // Check if we have a recovery session (user might have refreshed the page)
          const { data: { session } } = await supabase.auth.getSession();
          // Only allow if this looks like a recovery session (user came from email link)
          // Don't auto-validate for normal logged-in users
          if (session && window.location.hash.includes("type=recovery")) {
            setIsValidSession(true);
          }
        }
      } catch (error) {
        console.error("Error processing recovery token:", error);
      }
      setCheckingSession(false);
    };

    // Small delay to ensure URL is fully loaded
    const timer = setTimeout(handleRecoveryToken, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error("পাসওয়ার্ড মিলছে না");
      return;
    }

    if (password.length < 6) {
      toast.error("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে");
      return;
    }

    setLoading(true);

    const { error } = await updatePassword(password);

    if (error) {
      toast.error("পাসওয়ার্ড আপডেট ব্যর্থ হয়েছে", {
        description: error.message,
      });
    } else {
      // Sign out after successful password update so user can login fresh
      await supabase.auth.signOut();
      setSuccess(true);
      toast.success("পাসওয়ার্ড সফলভাবে আপডেট হয়েছে!");
    }

    setLoading(false);
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-hero">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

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
            <CardTitle className="text-2xl">নতুন পাসওয়ার্ড সেট করুন</CardTitle>
            <CardDescription>
              আপনার নতুন পাসওয়ার্ড দিন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {success ? (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-green-500/10 flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-green-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">পাসওয়ার্ড আপডেট হয়েছে!</h3>
                  <p className="text-muted-foreground mt-2 text-sm">
                    আপনার পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে। 
                    এখন নতুন পাসওয়ার্ড দিয়ে লগ ইন করতে পারবেন।
                  </p>
                </div>
                <Button
                  onClick={() => navigate("/login")}
                  className="w-full h-12 bg-gradient-primary hover:opacity-90"
                >
                  লগ ইন করুন
                </Button>
              </div>
            ) : !isValidSession ? (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
                  <AlertCircle className="w-8 h-8 text-destructive" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">লিংক মেয়াদোত্তীর্ণ বা অবৈধ</h3>
                  <p className="text-muted-foreground mt-2 text-sm">
                    পাসওয়ার্ড রিসেট লিংকটি মেয়াদোত্তীর্ণ হয়ে গেছে বা অবৈধ। 
                    অনুগ্রহ করে আবার পাসওয়ার্ড রিসেট রিকোয়েস্ট করুন।
                  </p>
                </div>
                <Link to="/forgot-password">
                  <Button className="w-full h-12 bg-gradient-primary hover:opacity-90">
                    আবার রিসেট রিকোয়েস্ট করুন
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">নতুন পাসওয়ার্ড</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">পাসওয়ার্ড নিশ্চিত করুন</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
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
                  {loading ? <LoadingSpinner size="sm" /> : "পাসওয়ার্ড আপডেট করুন"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ResetPassword;
