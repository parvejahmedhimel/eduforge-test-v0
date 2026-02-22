import { Bell, BellOff, CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const EnableNotificationCard = () => {
  const { permission, isSubscribed, loading, requestPermission, isSupported } = usePushNotifications();

  // If already granted and subscribed
  if (permission === 'granted' && isSubscribed) {
    return (
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/20">
              <CheckCircle className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium text-foreground">
                নোটিফিকেশন চালু আছে
              </h4>
              <p className="text-sm text-muted-foreground">
                আপনি সকল গুরুত্বপূর্ণ আপডেট পাবেন
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // If denied
  if (permission === 'denied') {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-full bg-destructive/20">
              <BellOff className="w-5 h-5 text-destructive" />
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-destructive">
                নোটিফিকেশন ব্লক করা আছে
              </h4>
              <p className="text-sm text-muted-foreground mt-1">
                নোটিফিকেশন পেতে ব্রাউজার সেটিংস থেকে এই সাইটের জন্য নোটিফিকেশন অনুমতি দিন।
              </p>
              <div className="mt-2 p-2 bg-muted/50 rounded text-xs text-muted-foreground">
                <strong>কিভাবে:</strong> Address bar এ 🔒 আইকনে ক্লিক করুন → Notifications → Allow সিলেক্ট করুন
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // If not supported
  if (!isSupported) {
    return (
      <Card className="border-muted bg-muted/10">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-muted">
              <AlertTriangle className="w-5 h-5 text-muted-foreground" />
            </div>
            <div>
              <h4 className="font-medium text-muted-foreground">
                আপনার ব্রাউজার সাপোর্ট করে না
              </h4>
              <p className="text-sm text-muted-foreground">
                Push notification এই ব্রাউজারে কাজ করে না
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Default state - can enable
  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-full bg-primary/20">
            <Bell className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <h4 className="font-medium">নোটিফিকেশন চালু করুন</h4>
            <p className="text-sm text-muted-foreground mt-1">
              নতুন পরীক্ষা, কোর্স আপডেট ও গুরুত্বপূর্ণ ঘোষণা সরাসরি পেতে নোটিফিকেশন চালু করুন।
            </p>
            <Button 
              onClick={requestPermission}
              disabled={loading}
              size="sm"
              className="mt-3"
            >
              {loading ? "লোড হচ্ছে..." : "নোটিফিকেশন চালু করুন"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EnableNotificationCard;
