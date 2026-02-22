import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Home, ArrowLeft, Search } from "lucide-react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary/5 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-primary/5 rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-primary/5 rounded-full" />
      </div>

      <div className="relative z-10 text-center px-4 max-w-lg mx-auto">
        {/* Animated 404 Number */}
        <div className="relative mb-8">
          <h1 className="text-[150px] sm:text-[200px] font-black text-transparent bg-clip-text bg-gradient-to-b from-primary/30 to-primary/5 leading-none select-none">
            404
          </h1>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-6xl sm:text-8xl font-bold text-foreground animate-bounce">
              🔍
            </div>
          </div>
        </div>

        {/* Message */}
        <div className="space-y-4 mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            পেজ খুঁজে পাওয়া যায়নি
          </h2>
          <p className="text-muted-foreground text-lg">
            আপনি যে পেজটি খুঁজছেন সেটি সরানো হয়েছে, নাম পরিবর্তন করা হয়েছে, 
            অথবা সাময়িকভাবে অনুপলব্ধ।
          </p>
          <p className="text-sm text-muted-foreground/70 font-mono bg-muted/50 px-4 py-2 rounded-lg inline-block">
            {location.pathname}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button asChild size="lg" className="gap-2 bg-gradient-primary hover:opacity-90 transition-opacity">
            <Link to="/">
              <Home className="w-5 h-5" />
              হোমে যান
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="gap-2">
            <Link to="/dashboard">
              <ArrowLeft className="w-5 h-5" />
              ড্যাশবোর্ডে ফিরুন
            </Link>
          </Button>
        </div>

        {/* Helpful links */}
        <div className="mt-12 pt-8 border-t border-border/50">
          <p className="text-sm text-muted-foreground mb-4">
            আপনি হয়তো খুঁজছেন:
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            <Link 
              to="/courses" 
              className="text-sm text-primary hover:underline px-3 py-1 bg-primary/5 rounded-full transition-colors hover:bg-primary/10"
            >
              কোর্সসমূহ
            </Link>
            <Link 
              to="/dashboard" 
              className="text-sm text-primary hover:underline px-3 py-1 bg-primary/5 rounded-full transition-colors hover:bg-primary/10"
            >
              ড্যাশবোর্ড
            </Link>
            <Link 
              to="/question-bank" 
              className="text-sm text-primary hover:underline px-3 py-1 bg-primary/5 rounded-full transition-colors hover:bg-primary/10"
            >
              প্রশ্ন ব্যাংক
            </Link>
            <Link 
              to="/contact" 
              className="text-sm text-primary hover:underline px-3 py-1 bg-primary/5 rounded-full transition-colors hover:bg-primary/10"
            >
              যোগাযোগ
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
