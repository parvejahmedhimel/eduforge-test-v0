import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import LoadingSpinner, { FullPageLoader } from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Camera, Save, User, Phone, GraduationCap, IdCard, Hash, Calendar, BookOpen, ChevronDown, Edit, Award, ArrowRight, Play } from "lucide-react";
import { Link } from "react-router-dom";
import InstallPromptBanner from "@/components/pwa/InstallPromptBanner";
import PerformanceChart from "@/components/profile/PerformanceChart";
import CacheSettings from "@/components/profile/CacheSettings";
import ChangePasswordSection from "@/components/profile/ChangePasswordSection";
import WelcomeTour from "@/components/WelcomeTour";
import { cn } from "@/lib/utils";

interface RunningRoutine {
  id: string;
  course_id: string;
  routine_data: string[];
  courses: { name: string } | null;
}

const Profile = () => {
  const { user, profile, profileCompletionPercent, loading: authLoading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [userClass, setUserClass] = useState(profile?.class || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [routines, setRoutines] = useState<RunningRoutine[]>([]);
  const [loadingRoutines, setLoadingRoutines] = useState(true);
  const [isProfileFormOpen, setIsProfileFormOpen] = useState(false);
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    if (user) {
      const fetchRoutines = async () => {
        const { data } = await supabase
          .from("running_routines")
          .select("id, course_id, routine_data, courses(name)")
          .eq("user_id", user.id);
        
        if (data) {
          setRoutines(data as unknown as RunningRoutine[]);
        }
        setLoadingRoutines(false);
      };
      fetchRoutines();
    }
  }, [user]);

  // Auto-expand profile form if incomplete
  useEffect(() => {
    if (profileCompletionPercent < 100) {
      setIsProfileFormOpen(true);
    }
  }, [profileCompletionPercent]);

  if (authLoading) {
    return <FullPageLoader />;
  }

  if (!user || !profile) {
    navigate("/login");
    return null;
  }

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("শুধুমাত্র ছবি আপলোড করুন");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("ছবির সাইজ ২MB এর কম হতে হবে");
      return;
    }

    setUploading(true);

    try {
      // Convert file to a proper format to avoid encoding issues
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("profiles")
        .upload(filePath, uint8Array, { 
          upsert: true,
          contentType: file.type 
        });

      if (uploadError) {
        toast.error("ছবি আপলোড করতে সমস্যা হয়েছে");
        console.error(uploadError);
        setUploading(false);
        return;
      }

      const { data: urlData } = supabase.storage.from("profiles").getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ profile_photo_url: urlData.publicUrl })
        .eq("user_id", user.id);

      if (updateError) {
        toast.error("প্রোফাইল আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("প্রোফাইল ছবি আপডেট হয়েছে");
        await refreshProfile();
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("ছবি আপলোড করতে সমস্যা হয়েছে");
    }

    setUploading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        class: userClass.trim() || null,
      })
      .eq("user_id", user.id);

    if (error) {
      toast.error("প্রোফাইল আপডেট করতে সমস্যা হয়েছে");
      console.error(error);
    } else {
      toast.success("প্রোফাইল আপডেট হয়েছে");
      await refreshProfile();
    }

    setSaving(false);
  };

  return (
    <Layout showFooter={false}>
      <div className="min-h-screen py-6 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4 max-w-2xl">
          {/* PWA Install Prompt */}
          <InstallPromptBanner />

          <div className="space-y-6">
            {/* Profile Header */}
            <Card className="border-primary/20">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-center gap-6">
                  {/* Avatar */}
                  <div className="relative">
                    <Avatar className="w-28 h-28 border-4 border-primary/30">
                      <AvatarImage src={profile.profile_photo_url || undefined} />
                      <AvatarFallback className="text-2xl bg-primary/20 text-primary">
                        {profile.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <button
                      onClick={handleAvatarClick}
                      disabled={uploading}
                      className="absolute bottom-0 right-0 p-2 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {uploading ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 text-center md:text-left">
                    <h1 className="text-2xl font-bold">{profile.full_name || "নাম সেট করুন"}</h1>
                    <p className="text-muted-foreground">{user.email}</p>

                    <div className="flex flex-wrap gap-2 mt-3 justify-center md:justify-start">
                      <Badge variant="secondary" className="gap-1">
                        <IdCard className="w-3 h-3" />
                        {profile.unicode_id}
                      </Badge>
                      <Badge variant="secondary" className="gap-1">
                        <Hash className="w-3 h-3" />
                        Roll: {profile.roll_number}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Completion Progress */}
                <div className="mt-6 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>প্রোফাইল সম্পূর্ণতা</span>
                    <span className="font-medium text-primary">{profileCompletionPercent}%</span>
                  </div>
                  <Progress value={profileCompletionPercent} className="h-2" />
                  {profileCompletionPercent < 100 && (
                    <p className="text-xs text-muted-foreground">
                      পরীক্ষায় অংশগ্রহণ করতে প্রোফাইল সম্পূর্ণ করুন
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Profile Edit Form - Collapsible */}
            <Collapsible open={isProfileFormOpen} onOpenChange={setIsProfileFormOpen}>
              <Card className={cn(
                "border-primary/20 transition-all duration-300",
                !isProfileFormOpen && "hover:border-primary/40"
              )}>
                <CollapsibleTrigger asChild>
                  <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Edit className="w-5 h-5 text-primary" />
                          প্রোফাইল তথ্য
                        </CardTitle>
                        <CardDescription>
                          {profileCompletionPercent >= 100 
                            ? "আপনার প্রোফাইল সম্পূর্ণ ✓" 
                            : "আপনার ব্যক্তিগত তথ্য আপডেট করুন"}
                        </CardDescription>
                      </div>
                      <ChevronDown className={cn(
                        "w-5 h-5 text-muted-foreground transition-transform duration-300",
                        isProfileFormOpen && "rotate-180"
                      )} />
                    </div>
                  </CardHeader>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent>
                    <form onSubmit={handleSave} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="fullName">পুরো নাম</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="fullName"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="আপনার পুরো নাম"
                            className="pl-10"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">মোবাইল নম্বর</Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="pl-10"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="class">শ্রেণি / বর্ষ</Label>
                        <div className="relative">
                          <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="class"
                            value={userClass}
                            onChange={(e) => setUserClass(e.target.value)}
                            placeholder="যেমন: HSC 2025, 1st Year"
                            className="pl-10"
                          />
                        </div>
                      </div>

                      <Button
                        type="submit"
                        className="w-full bg-gradient-primary hover:opacity-90"
                        disabled={saving}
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
                    </form>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>

            {/* Running Routines */}
            {!loadingRoutines && routines.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-primary" />
                    রানিং রুটিন
                  </CardTitle>
                  <CardDescription>আপনার বর্তমান কোর্স রুটিন</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {routines.map((routine) => (
                      <div key={routine.id} className="p-4 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2 mb-3">
                          <BookOpen className="w-4 h-4 text-primary" />
                          <span className="font-medium">{routine.courses?.name || "অজানা কোর্স"}</span>
                        </div>
                        <div className="space-y-2">
                          {(routine.routine_data || []).map((item, index) => (
                            <div key={index} className="flex items-start gap-2 text-sm">
                              <span className="text-primary">•</span>
                              <span>{String(item)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
              </CardContent>
            </Card>
            )}

            {/* Certificates Card */}
            <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-transparent to-orange-500/5">
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600">
                      <Award className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold">সার্টিফিকেট</h3>
                      <p className="text-sm text-muted-foreground">আপনার অর্জিত সার্টিফিকেট দেখুন</p>
                    </div>
                  </div>
                  <Link to="/certificates">
                    <Button className="gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-90">
                      <Award className="w-4 h-4" />
                      দেখুন
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Change Password */}
            <ChangePasswordSection userEmail={user.email || ""} />

            {/* Performance Chart */}
            <PerformanceChart userId={user.id} />

            {/* Restart Tour Card */}
            <Card className="border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-primary/10">
                      <Play className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold">প্ল্যাটফর্ম টিউটোরিয়াল</h3>
                      <p className="text-sm text-muted-foreground">প্ল্যাটফর্মের ফিচারগুলো আবার দেখুন</p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    className="gap-2"
                    onClick={() => {
                      navigate("/dashboard");
                      // Small delay to ensure navigation is complete
                      setTimeout(() => setShowTour(true), 500);
                    }}
                  >
                    <Play className="w-4 h-4" />
                    Tour দেখুন
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Cache Settings */}
            <CacheSettings />
          </div>
        </div>
      </div>
      
      {/* Welcome Tour - only when manually triggered */}
      {showTour && (
        <WelcomeTour 
          forceStart={true} 
          onComplete={() => setShowTour(false)} 
        />
      )}
    </Layout>
  );
};

export default Profile;
