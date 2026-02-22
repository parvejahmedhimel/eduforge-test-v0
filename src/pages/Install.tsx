import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, Smartphone, Monitor, Bell, CheckCircle2, ArrowRight } from "lucide-react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { usePWAInstall } from "@/hooks/usePWAInstall";

const Install = () => {
  const { canInstall, isInstalled, isInstalling, isIOS, promptInstall } = usePWAInstall();
  const { permission, requestPermission, isSupported } = usePushNotifications();

  const handleInstall = async () => {
    await promptInstall();
  };

  const handleEnableNotifications = async () => {
    await requestPermission();
  };

  return (
    <Layout>
      <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="text-center mb-8">
            <Badge variant="secondary" className="mb-4">
              <Download className="w-4 h-4 mr-2" />
              অ্যাপ ইনস্টল
            </Badge>
            <h1 className="text-3xl md:text-4xl font-bold mb-4">
              EduForge <span className="gradient-text">অ্যাপ</span>
            </h1>
            <p className="text-muted-foreground">
              আপনার ফোন বা কম্পিউটারে EduForge ইনস্টল করুন
            </p>
          </div>

          <div className="space-y-6">
            {/* Install Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5" />
                  অ্যাপ ইনস্টল করুন
                </CardTitle>
                <CardDescription>
                  একটি ক্লিকেই আপনার হোম স্ক্রিনে যোগ করুন
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isInstalled ? (
                  <div className="flex items-center gap-3 text-primary">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>অ্যাপ ইতিমধ্যে ইনস্টল করা আছে!</span>
                  </div>
                ) : isIOS ? (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      iOS-এ ইনস্টল করতে:
                    </p>
                    <ol className="list-decimal list-inside space-y-2 text-sm">
                      <li>Safari ব্রাউজারে এই পেজ খুলুন</li>
                      <li>নীচের Share বাটনে ক্লিক করুন</li>
                      <li>"Add to Home Screen" সিলেক্ট করুন</li>
                      <li>"Add" বাটনে ক্লিক করুন</li>
                    </ol>
                  </div>
                ) : canInstall ? (
                  <Button 
                    onClick={handleInstall} 
                    className="w-full bg-gradient-primary hover:opacity-90" 
                    size="lg"
                    disabled={isInstalling}
                  >
                    <Download className="w-5 h-5 mr-2" />
                    {isInstalling ? "ইনস্টল হচ্ছে..." : "এখনই ইনস্টল করুন"}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      ব্রাউজার মেনু থেকে ইনস্টল করুন:
                    </p>
                    <ol className="list-decimal list-inside space-y-2 text-sm">
                      <li>ব্রাউজারের মেনু (⋮) আইকনে ক্লিক করুন</li>
                      <li>"Install app" বা "Add to Home Screen" সিলেক্ট করুন</li>
                      <li>"Install" বাটনে ক্লিক করুন</li>
                    </ol>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Notifications Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  নোটিফিকেশন
                </CardTitle>
                <CardDescription>
                  গুরুত্বপূর্ণ আপডেট পেতে নোটিফিকেশন চালু করুন
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!isSupported ? (
                  <p className="text-sm text-muted-foreground">
                    আপনার ব্রাউজার নোটিফিকেশন সাপোর্ট করে না
                  </p>
                ) : permission === 'granted' ? (
                  <div className="flex items-center gap-3 text-primary">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>নোটিফিকেশন চালু আছে!</span>
                  </div>
                ) : permission === 'denied' ? (
                  <p className="text-sm text-muted-foreground">
                    নোটিফিকেশন বন্ধ করা হয়েছে। ব্রাউজার সেটিংস থেকে চালু করুন।
                  </p>
                ) : (
                  <Button onClick={handleEnableNotifications} variant="outline" className="w-full">
                    <Bell className="w-4 h-4 mr-2" />
                    নোটিফিকেশন চালু করুন
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Features */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Monitor className="w-5 h-5" />
                  অ্যাপের সুবিধা
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {[
                    "দ্রুত লোডিং এবং অফলাইন সাপোর্ট",
                    "হোম স্ক্রিনে থেকে সরাসরি অ্যাক্সেস",
                    "পুশ নোটিফিকেশন",
                    "নেটিভ অ্যাপের মতো অভিজ্ঞতা"
                  ].map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <ArrowRight className="w-4 h-4 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Install;
