import { useState, useEffect } from "react";
import { Bell, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const NotificationPrompt = () => {
  const { permission, isSubscribed, loading, requestPermission, isSupported, user } = usePushNotifications();
  const [dismissed, setDismissed] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showDelay, setShowDelay] = useState(true);

  useEffect(() => {
    // Check if user already dismissed (use user-specific key if logged in)
    const storageKey = user ? `notification_prompt_dismissed_${user.id}` : 'notification_prompt_dismissed';
    const wasDismissed = localStorage.getItem(storageKey);
    
    if (wasDismissed) {
      // Check if it was dismissed more than 7 days ago
      const dismissedTime = parseInt(wasDismissed, 10);
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      if (Date.now() - dismissedTime < sevenDays) {
        setDismissed(true);
      }
    }
  }, [user]);

  useEffect(() => {
    // Delay showing the popup for 2 seconds after page load
    const timer = setTimeout(() => setShowDelay(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Start bell animation after popup appears
    if (!showDelay) {
      const timer = setTimeout(() => setIsAnimating(true), 500);
      return () => clearTimeout(timer);
    }
  }, [showDelay]);

  const handleDismiss = () => {
    setDismissed(true);
    const storageKey = user ? `notification_prompt_dismissed_${user.id}` : 'notification_prompt_dismissed';
    localStorage.setItem(storageKey, Date.now().toString());
  };

  const handleEnable = async () => {
    await requestPermission();
    setDismissed(true);
    // If granted, don't save to localStorage so we don't ask again
  };
  
  // Don't show during initial delay
  if (showDelay) return null;

  // Don't show if not supported, already granted/denied, subscribed, or dismissed
  if (!isSupported || permission !== 'default' || isSubscribed || dismissed) {
    return null;
  }

  return (
    <>
      {/* Backdrop overlay for mobile */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-300"
        onClick={handleDismiss}
      />
      
      {/* Popup card */}
      <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-x-auto md:translate-y-0 md:top-auto md:bottom-4 md:right-4 md:w-[380px] z-50 animate-in fade-in zoom-in-95 duration-300">
        <div className="relative overflow-hidden bg-gradient-to-br from-card via-card to-primary/5 border border-border/50 rounded-2xl shadow-2xl shadow-primary/10">
          {/* Decorative gradient orbs */}
          <div className="absolute -top-12 -right-12 w-32 h-32 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-primary/15 rounded-full blur-2xl" />
          
          {/* Close button */}
          <button
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted transition-all duration-200 z-10"
          >
            <X className="w-4 h-4" />
          </button>
          
          {/* Content */}
          <div className="relative p-5">
            {/* Icon with animation */}
            <div className="flex justify-center mb-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-lg shadow-primary/30">
                  <Bell className={`w-8 h-8 text-primary-foreground ${isAnimating ? 'animate-bounce' : ''}`} />
                </div>
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center animate-pulse">
                  <Sparkles className="w-3 h-3 text-white" />
                </div>
              </div>
            </div>
            
            {/* Text content */}
            <div className="text-center mb-5">
              <h4 className="text-lg font-semibold mb-2">🔔 নোটিফিকেশন চালু করুন</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">
                নতুন পরীক্ষা, কোর্স আপডেট ও গুরুত্বপূর্ণ খবর
                <br />
                <span className="text-primary font-medium">সবার আগে জানতে পারবেন!</span>
              </p>
            </div>
            
            {/* Buttons */}
            <div className="flex flex-col gap-2">
              <Button 
                onClick={handleEnable}
                disabled={loading}
                className="w-full h-11 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-primary-foreground font-medium rounded-xl shadow-lg shadow-primary/25 transition-all duration-200"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    লোড হচ্ছে...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Bell className="w-4 h-4" />
                    হ্যাঁ, চালু করুন
                  </span>
                )}
              </Button>
              <Button 
                variant="ghost" 
                onClick={handleDismiss}
                className="w-full h-10 text-muted-foreground hover:text-foreground rounded-xl"
              >
                পরে করব
              </Button>
            </div>
            
            {/* Footer note */}
            <p className="text-[10px] text-muted-foreground/60 text-center mt-4">
              যেকোনো সময় সেটিংস থেকে বন্ধ করতে পারবেন
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

export default NotificationPrompt;
