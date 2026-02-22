import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Activity, Save } from "lucide-react";

interface ATCSettingsCardProps {
  courseId: string;
  courseName: string;
}

interface ATCSettings {
  id?: string;
  is_enabled: boolean;
  min_weekly_submissions: number;
  ban_duration_days: number;
}

const ATCSettingsCard = ({ courseId, courseName }: ATCSettingsCardProps) => {
  const [settings, setSettings] = useState<ATCSettings>({
    is_enabled: false,
    min_weekly_submissions: 5,
    ban_duration_days: 1,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, [courseId]);

  const fetchSettings = async () => {
    const { data, error } = await supabase
      .from("atc_settings")
      .select("*")
      .eq("course_id", courseId)
      .maybeSingle();

    if (data) {
      setSettings({
        id: data.id,
        is_enabled: data.is_enabled,
        min_weekly_submissions: data.min_weekly_submissions,
        ban_duration_days: data.ban_duration_days,
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);

    if (settings.id) {
      // Update existing
      const { error } = await supabase
        .from("atc_settings")
        .update({
          is_enabled: settings.is_enabled,
          min_weekly_submissions: settings.min_weekly_submissions,
          ban_duration_days: settings.ban_duration_days,
        })
        .eq("id", settings.id);

      if (error) {
        toast.error("সেটিংস আপডেট করতে সমস্যা হয়েছে");
        console.error(error);
      } else {
        toast.success("ATC সেটিংস আপডেট হয়েছে");
      }
    } else {
      // Create new
      const { data, error } = await supabase
        .from("atc_settings")
        .insert({
          course_id: courseId,
          is_enabled: settings.is_enabled,
          min_weekly_submissions: settings.min_weekly_submissions,
          ban_duration_days: settings.ban_duration_days,
        })
        .select("id")
        .single();

      if (error) {
        toast.error("সেটিংস সংরক্ষণ করতে সমস্যা হয়েছে");
        console.error(error);
      } else {
        setSettings((prev) => ({ ...prev, id: data.id }));
        toast.success("ATC সেটিংস সংরক্ষিত হয়েছে");
      }
    }

    setSaving(false);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 flex justify-center">
          <LoadingSpinner size="sm" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="w-4 h-4 text-primary" />
          ATC (Activity Tracking) Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Label className="font-medium">ATC সক্রিয় করুন</Label>
            <p className="text-xs text-muted-foreground">
              এই কোর্সের জন্য daily progress tracking চালু করুন
            </p>
          </div>
          <Switch
            checked={settings.is_enabled}
            onCheckedChange={(checked) =>
              setSettings((prev) => ({ ...prev, is_enabled: checked }))
            }
          />
        </div>

        {settings.is_enabled && (
          <>
            <div className="space-y-2">
              <Label>সাপ্তাহিক minimum submissions</Label>
              <Select
                value={settings.min_weekly_submissions.toString()}
                onValueChange={(val) =>
                  setSettings((prev) => ({
                    ...prev,
                    min_weekly_submissions: parseInt(val),
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                    <SelectItem key={num} value={num.toString()}>
                      {num} দিন
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                প্রতি সপ্তাহে কমপক্ষে কতদিন submit করতে হবে
              </p>
            </div>

            <div className="space-y-2">
              <Label>ব্যান সময়কাল</Label>
              <Select
                value={settings.ban_duration_days.toString()}
                onValueChange={(val) =>
                  setSettings((prev) => ({
                    ...prev,
                    ban_duration_days: parseInt(val),
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                    <SelectItem key={num} value={num.toString()}>
                      {num} দিন
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                নিয়মিত submit না করলে কত দিনের জন্য ban হবে
              </p>
            </div>
          </>
        )}

        <Button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-gradient-primary"
        >
          {saving ? (
            <LoadingSpinner size="sm" />
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              সংরক্ষণ করুন
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};

export default ATCSettingsCard;
