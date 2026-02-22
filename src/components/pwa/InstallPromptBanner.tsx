import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, X, Smartphone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { usePWAInstall } from "@/hooks/usePWAInstall";

const InstallPromptBanner = () => {
  const { canInstall, isInstalled, isInstalling, isIOS, promptInstall } = usePWAInstall();
  const [isDismissed, setIsDismissed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if dismissed in this session
    const dismissed = sessionStorage.getItem("pwa-install-dismissed");
    if (dismissed) {
      setIsDismissed(true);
    }
  }, []);

  const handleInstall = async () => {
    if (canInstall) {
      // Direct install if prompt is available
      await promptInstall();
    } else if (isIOS) {
      // iOS needs manual instructions - go to install page
      navigate("/install");
    } else {
      // Fallback: navigate to install page for browser menu instructions
      navigate("/install");
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem("pwa-install-dismissed", "true");
  };

  // Don't show if installed or dismissed
  if (isInstalled || isDismissed) {
    return null;
  }

  return (
    <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 mb-4 overflow-hidden relative">
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6 text-muted-foreground hover:text-foreground"
        onClick={handleDismiss}
      >
        <X className="h-4 w-4" />
      </Button>
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
              <Smartphone className="w-6 h-6 text-primary" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm">অ্যাপ ইনস্টল করুন</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {canInstall 
                ? "এক ক্লিকে ইনস্টল করুন" 
                : "হোম স্ক্রিনে যোগ করুন"}
            </p>
          </div>
          <Button 
            size="sm" 
            onClick={handleInstall}
            disabled={isInstalling}
            className="bg-primary hover:bg-primary/90 gap-1.5 flex-shrink-0"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">
              {isInstalling ? "..." : "ইনস্টল"}
            </span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default InstallPromptBanner;
