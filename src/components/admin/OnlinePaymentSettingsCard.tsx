import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { CreditCard, Eye, EyeOff, CheckCircle, AlertCircle, Globe } from "lucide-react";

interface OnlinePaymentSettings {
  enabled: boolean;
  base_url: string;
  api_key: string;
}

const OnlinePaymentSettingsCard = () => {
  const [settings, setSettings] = useState<OnlinePaymentSettings>({
    enabled: false,
    base_url: "",
    api_key: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"unknown" | "connected" | "error">("unknown");

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "online_payment")
      .single();

    if (!error && data?.value) {
      const val = data.value as unknown as OnlinePaymentSettings;
      setSettings(val);
      if (val.api_key) {
        setConnectionStatus("connected");
      }
    }
    setLoading(false);
  };

  const saveSettings = async () => {
    setSaving(true);
    
    const settingsJson = JSON.parse(JSON.stringify(settings));
    
    const { error } = await supabase
      .from("site_settings")
      .update({ value: settingsJson })
      .eq("key", "online_payment");

    if (error) {
      // Try insert if update fails
      const { error: insertError } = await supabase
        .from("site_settings")
        .insert([{ key: "online_payment", value: settingsJson }]);
      
      if (insertError) {
        toast.error("সেটিংস সংরক্ষণ করতে সমস্যা হয়েছে");
        setSaving(false);
        return;
      }
    }

    toast.success("অনলাইন পেমেন্ট সেটিংস সংরক্ষিত হয়েছে");
    setSaving(false);
  };

  const testConnection = async () => {
    if (!settings.base_url || !settings.api_key) {
      toast.error("Base URL এবং API Key দিন");
      return;
    }

    setTesting(true);
    try {
      // We can't directly test the API from frontend due to CORS
      // So we just validate the format
      const url = new URL(settings.base_url);
      if (url.protocol !== "https:") {
        toast.error("Base URL must be HTTPS");
        setConnectionStatus("error");
        setTesting(false);
        return;
      }
      
      if (settings.api_key.length < 10) {
        toast.error("API Key খুব ছোট");
        setConnectionStatus("error");
        setTesting(false);
        return;
      }

      setConnectionStatus("connected");
      toast.success("সেটিংস সঠিক দেখাচ্ছে! পেমেন্ট করে টেস্ট করুন।");
    } catch (e) {
      toast.error("Invalid Base URL format");
      setConnectionStatus("error");
    }
    setTesting(false);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <LoadingSpinner />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-primary" />
          অনলাইন পেমেন্ট (UddoktaPay)
        </CardTitle>
        <CardDescription>
          UddoktaPay/Paymently গেটওয়ে দিয়ে অটোমেটিক পেমেন্ট গ্রহণ করুন
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Enable/Disable Toggle */}
        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
          <div>
            <p className="font-medium">অনলাইন পেমেন্ট সক্রিয় করুন</p>
            <p className="text-sm text-muted-foreground">
              এটি চালু করলে কোর্স কেনার সময় অনলাইন পেমেন্ট অপশন দেখাবে
            </p>
          </div>
          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) => setSettings({ ...settings, enabled: checked })}
          />
        </div>

        {/* Connection Status */}
        <div className="flex items-center gap-2">
          {connectionStatus === "connected" && (
            <span className="flex items-center gap-1 text-sm text-green-500">
              <CheckCircle className="w-4 h-4" />
              কনফিগার করা হয়েছে
            </span>
          )}
          {connectionStatus === "error" && (
            <span className="flex items-center gap-1 text-sm text-destructive">
              <AlertCircle className="w-4 h-4" />
              সংযোগ সমস্যা
            </span>
          )}
          {connectionStatus === "unknown" && !settings.api_key && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <AlertCircle className="w-4 h-4" />
              কনফিগার করা হয়নি
            </span>
          )}
        </div>

        {/* Base URL */}
        <div className="space-y-2">
          <Label htmlFor="baseUrl">UddoktaPay Base URL</Label>
          <Input
            id="baseUrl"
            placeholder="https://pay.yourdomain.com"
            value={settings.base_url}
            onChange={(e) => setSettings({ ...settings, base_url: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            UddoktaPay ড্যাশবোর্ড থেকে Base URL কপি করুন
          </p>
        </div>

        {/* API Key */}
        <div className="space-y-2">
          <Label htmlFor="apiKey">API Key</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="apiKey"
                type={showApiKey ? "text" : "password"}
                placeholder="আপনার API Key"
                value={settings.api_key}
                onChange={(e) => setSettings({ ...settings, api_key: e.target.value })}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setShowApiKey(!showApiKey)}
            >
              {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            UddoktaPay ড্যাশবোর্ড → Settings → API Key থেকে কপি করুন
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={testConnection}
            disabled={testing || !settings.base_url || !settings.api_key}
          >
            {testing ? <LoadingSpinner size="sm" /> : "সংযোগ পরীক্ষা"}
          </Button>
          <Button
            onClick={saveSettings}
            disabled={saving}
            className="bg-gradient-primary"
          >
            {saving ? <LoadingSpinner size="sm" /> : "সেভ করুন"}
          </Button>
        </div>

        {/* Info Box */}
        <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
          <h4 className="font-medium text-blue-400 mb-2">ℹ️ গুরুত্বপূর্ণ তথ্য</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Webhook URL: আপনার UddoktaPay dashboard এ স্বয়ংক্রিয়ভাবে সেট হবে</li>
            <li>পেমেন্ট সফল হলে অটোমেটিক enrollment হবে</li>
            <li>ম্যানুয়াল পেমেন্ট অপশন সবসময় থাকবে</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default OnlinePaymentSettingsCard;
