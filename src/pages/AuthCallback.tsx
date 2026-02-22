import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import LoadingSpinner from "@/components/ui/loading-spinner";

const AuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Handle the OAuth callback from Supabase
    const handleCallback = async () => {
      try {
        // Get the hash from the URL - Supabase will have set session from URL params
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error("[v0] OAuth callback error:", error);
          navigate("/login");
          return;
        }

        if (session) {
          // Session is established, redirect to dashboard
          navigate("/dashboard");
        } else {
          // No session, redirect to login
          navigate("/login");
        }
      } catch (error) {
        console.error("[v0] OAuth callback exception:", error);
        navigate("/login");
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-hero">
      <LoadingSpinner size="lg" />
    </div>
  );
};

export default AuthCallback;
