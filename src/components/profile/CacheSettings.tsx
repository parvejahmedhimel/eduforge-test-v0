import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { toast } from "sonner";
import { Trash2, Database, RefreshCw } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const CacheSettings = () => {
  const { clearCache, refetch } = useSiteSettings();
  const [clearing, setClearing] = useState(false);

  const getCacheSize = () => {
    try {
      let total = 0;
      for (const key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          total += localStorage.getItem(key)?.length || 0;
        }
      }
      return (total / 1024).toFixed(2); // KB
    } catch {
      return "0";
    }
  };

  const handleClearAllCache = async () => {
    setClearing(true);
    try {
      // Clear site settings cache
      clearCache();
      
      // Clear other app caches
      localStorage.clear();
      
      // Clear service worker caches if available
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }
      
      toast.success("সকল ক্যাশ ডেটা মুছে ফেলা হয়েছে");
      
      // Refetch settings
      await refetch();
    } catch (error) {
      toast.error("ক্যাশ মুছতে সমস্যা হয়েছে");
    } finally {
      setClearing(false);
    }
  };

  const handleClearSiteCache = () => {
    clearCache();
    toast.success("সাইট সেটিংস ক্যাশ মুছে ফেলা হয়েছে");
    refetch();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="w-5 h-5 text-primary" />
          ক্যাশ সেটিংস
        </CardTitle>
        <CardDescription>
          ক্যাশ ডেটা ম্যানেজ করুন (বর্তমান সাইজ: ~{getCacheSize()} KB)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            onClick={handleClearSiteCache}
            className="flex-1"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            সাইট ক্যাশ রিফ্রেশ
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="flex-1">
                <Trash2 className="w-4 h-4 mr-2" />
                সকল ক্যাশ মুছুন
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>সকল ক্যাশ মুছে ফেলবেন?</AlertDialogTitle>
                <AlertDialogDescription>
                  এটি সকল লোকাল স্টোরেজ ডেটা মুছে ফেলবে। আপনাকে পুনরায় সাইটে প্রবেশ করতে হতে পারে।
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>বাতিল</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleClearAllCache}
                  disabled={clearing}
                  className="bg-destructive hover:bg-destructive/90"
                >
                  {clearing ? "মুছছে..." : "হ্যাঁ, মুছে ফেলুন"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <p className="text-xs text-muted-foreground">
          ক্যাশ ডেটা ৭ দিন পর স্বয়ংক্রিয়ভাবে মুছে যায়। ম্যানুয়ালি মুছলে পেজ দ্রুত লোড না হতে পারে প্রথমবার।
        </p>
      </CardContent>
    </Card>
  );
};

export default CacheSettings;
