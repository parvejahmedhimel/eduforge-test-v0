import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from "@/components/ui/loading-spinner";
import AdminRunningRoutines from "@/components/admin/AdminRunningRoutines";
import SiteSettingsTabs from "@/components/admin/SiteSettingsTabs";
import RolePermissionsManager from "@/components/admin/RolePermissionsManager";
import OnlinePaymentSettingsCard from "@/components/admin/OnlinePaymentSettingsCard";
import ManualPaymentSettingsCard from "@/components/admin/ManualPaymentSettingsCard";
import { toast } from "sonner";
import { CreditCard, Save, Calendar, Sparkles, Key, Eye, EyeOff, CheckCircle, AlertCircle, Globe, Shield } from "lucide-react";

interface PaymentSetting {
  id: string;
  method: string;
  account_number: string;
  account_name: string | null;
  payment_type: string;
  is_active: boolean;
  course_id: string | null;
  custom_method_name: string | null;
}

interface Course {
  id: string;
  name: string;
}

interface AIConfig {
  gemini_api_key: string;
  use_custom_key: boolean;
}

const AdminSettings = () => {
  const [paymentSettings, setPaymentSettings] = useState<PaymentSetting[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  // AI Config states
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [useCustomKey, setUseCustomKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingApiKey, setTestingApiKey] = useState(false);
  const [apiKeyStatus, setApiKeyStatus] = useState<"valid" | "invalid" | "unknown">("unknown");
  const [savingAI, setSavingAI] = useState(false);

  const fetchSettings = async () => {
    const [paymentRes, coursesRes] = await Promise.all([
      supabase.from("payment_settings").select("*"),
      supabase.from("courses").select("id, name").order("name"),
    ]);
    
    if (!paymentRes.error && paymentRes.data) {
      setPaymentSettings(paymentRes.data);
    }
    if (!coursesRes.error && coursesRes.data) {
      setCourses(coursesRes.data);
    }
    
    // Fetch AI config from localStorage (since we can't store secrets in DB)
    const savedAIConfig = localStorage.getItem("ai_config");
    if (savedAIConfig) {
      try {
        const config: AIConfig = JSON.parse(savedAIConfig);
        setGeminiApiKey(config.gemini_api_key || "");
        setUseCustomKey(config.use_custom_key || false);
      } catch (e) {
        console.error("Failed to parse AI config:", e);
      }
    }
    
    setLoading(false);
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Test Gemini API Key
  const testApiKey = async () => {
    if (!geminiApiKey.trim()) {
      toast.error("API Key দিন");
      return;
    }
    
    setTestingApiKey(true);
    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models?key=" + geminiApiKey);
      if (response.ok) {
        setApiKeyStatus("valid");
        toast.success("API Key সঠিক!");
      } else {
        setApiKeyStatus("invalid");
        toast.error("API Key ভুল বা অকার্যকর");
      }
    } catch (error) {
      setApiKeyStatus("invalid");
      toast.error("API Key যাচাই করতে সমস্যা হয়েছে");
    }
    setTestingApiKey(false);
  };

  // Save AI Config
  const saveAIConfig = async () => {
    setSavingAI(true);
    try {
      const config: AIConfig = {
        gemini_api_key: geminiApiKey.trim(),
        use_custom_key: useCustomKey,
      };
      localStorage.setItem("ai_config", JSON.stringify(config));
      toast.success("AI সেটিংস সংরক্ষিত হয়েছে");
    } catch (error) {
      toast.error("সংরক্ষণ করতে সমস্যা হয়েছে");
    }
    setSavingAI(false);
  };

  if (loading) {
    return (
      <AdminLayout title="সেটিংস" description="প্ল্যাটফর্ম সেটিংস পরিচালনা করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="সেটিংস" description="প্ল্যাটফর্ম সেটিংস পরিচালনা করুন">
      <Tabs defaultValue="site">
        <TabsList className="mb-6 flex-wrap h-auto gap-1">
          <TabsTrigger value="site" className="gap-2">
            <Globe className="w-4 h-4" />
            ওয়েবসাইট
          </TabsTrigger>
          <TabsTrigger value="roles" className="gap-2">
            <Shield className="w-4 h-4" />
            রোল পারমিশন
          </TabsTrigger>
          <TabsTrigger value="payment" className="gap-2">
            <CreditCard className="w-4 h-4" />
            পেমেন্ট
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-2">
            <Sparkles className="w-4 h-4" />
            AI সেটিংস
          </TabsTrigger>
          <TabsTrigger value="routines" className="gap-2">
            <Calendar className="w-4 h-4" />
            রানিং রুটিন
          </TabsTrigger>
        </TabsList>

        <TabsContent value="site">
          <SiteSettingsTabs />
        </TabsContent>

        <TabsContent value="roles">
          <RolePermissionsManager />
        </TabsContent>

        <TabsContent value="payment">
          <div className="max-w-3xl space-y-6">
            {/* Online Payment Settings */}
            <OnlinePaymentSettingsCard />
            
            {/* Manual Payment Settings */}
            <ManualPaymentSettingsCard 
              paymentSettings={paymentSettings}
              courses={courses}
              onRefresh={fetchSettings}
            />
          </div>
        </TabsContent>

        <TabsContent value="ai">
          <div className="max-w-3xl space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="w-5 h-5" />
                  AI API সেটিংস
                </CardTitle>
                <CardDescription>
                  AI প্রশ্ন জেনারেট করতে Google Gemini ব্যবহার হয়। রেট লিমিট এড়াতে নিজের API Key যোগ করতে পারেন।
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Current Model Info */}
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span className="font-medium text-primary">বর্তমান মডেল</span>
                  </div>
                  <p className="text-sm">
                    {useCustomKey ? (
                      <><span className="font-mono bg-muted px-2 py-1 rounded">gemini-2.0-flash</span> (সর্বশেষ ও দ্রুততম)</>
                    ) : (
                      <><span className="font-mono bg-muted px-2 py-1 rounded">gemini-2.5-flash</span> (Lovable AI Gateway)</>
                    )}
                  </p>
                </div>

                {/* Use Custom Key Toggle */}
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <p className="font-medium">নিজের Gemini API Key ব্যবহার করুন</p>
                    <p className="text-sm text-muted-foreground">
                      রেট লিমিট এড়াতে এবং আনলিমিটেড প্রশ্ন জেনারেট করতে
                    </p>
                  </div>
                  <Switch
                    checked={useCustomKey}
                    onCheckedChange={setUseCustomKey}
                  />
                </div>

                {useCustomKey && (
                  <div className="space-y-4 p-4 rounded-lg border border-border">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Key className="w-4 h-4" />
                        Gemini API Key
                      </Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Input
                            type={showApiKey ? "text" : "password"}
                            value={geminiApiKey}
                            onChange={(e) => {
                              setGeminiApiKey(e.target.value);
                              setApiKeyStatus("unknown");
                            }}
                            placeholder="AIza..."
                            className="pr-10"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                            onClick={() => setShowApiKey(!showApiKey)}
                          >
                            {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </Button>
                        </div>
                        <Button
                          variant="outline"
                          onClick={testApiKey}
                          disabled={testingApiKey || !geminiApiKey.trim()}
                        >
                          {testingApiKey ? <LoadingSpinner size="sm" /> : "টেস্ট"}
                        </Button>
                      </div>
                      {apiKeyStatus !== "unknown" && (
                        <div className={`flex items-center gap-2 text-sm ${apiKeyStatus === "valid" ? "text-success" : "text-destructive"}`}>
                          {apiKeyStatus === "valid" ? (
                            <><CheckCircle className="w-4 h-4" /> API Key সঠিক</>
                          ) : (
                            <><AlertCircle className="w-4 h-4" /> API Key ভুল</>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-border">
                      <p className="text-sm text-muted-foreground mb-3">
                        <strong>🔑 কিভাবে Gemini API Key পাবেন:</strong>
                      </p>
                      <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
                        <li><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">Google AI Studio</a> এ যান</li>
                        <li>"Create API Key" ক্লিক করুন</li>
                        <li>API Key কপি করে এখানে পেস্ট করুন</li>
                        <li>"টেস্ট" বাটনে ক্লিক করে যাচাই করুন</li>
                      </ol>
                      <div className="mt-3 p-3 bg-warning/10 rounded-lg text-sm">
                        <p className="text-warning">
                          <strong>💡 টিপস:</strong> ফ্রি API Key দৈনিক ১৫০০ রিকোয়েস্ট পর্যন্ত সাপোর্ট করে।
                          প্রতি রিকোয়েস্টে ৫০টি পর্যন্ত প্রশ্ন জেনারেট করা যায়।
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <Button 
                  onClick={saveAIConfig} 
                  disabled={savingAI} 
                  className="bg-gradient-primary"
                >
                  {savingAI ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="routines">
          <AdminRunningRoutines />
        </TabsContent>
      </Tabs>
    </AdminLayout>
  );
};

export default AdminSettings;
