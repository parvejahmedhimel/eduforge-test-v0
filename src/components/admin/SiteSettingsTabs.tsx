import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { 
  Globe, 
  BarChart3, 
  Phone, 
  FileText, 
  Save,
  Image,
  Type,
  Users,
  BookOpen,
  Trophy,
  GraduationCap,
  Mail,
  MapPin,
  Facebook,
  Youtube,
  Instagram,
  MessageCircle,
  Smartphone,
  Palette,
  Plus,
  Trash2,
  Linkedin,
  Github
} from "lucide-react";

interface GeneralSettings {
  site_name: string;
  site_description: string;
  logo_url: string;
  favicon_url: string;
}

interface CommunitySettings {
  url: string;
}

interface StatsSettings {
  students: string;
  courses: string;
  success_rate: string;
  mentors: string;
}

interface SocialLink {
  id: string;
  name: string;
  url: string;
  icon: string;
}

interface ContactSettings {
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  social_links: SocialLink[];
}

interface FooterSettings {
  brand_name: string;
  brand_description: string;
  copyright_text: string;
}

interface MetaSettings {
  og_title: string;
  og_description: string;
  twitter_site: string;
}

interface PWASettings {
  app_name: string;
  short_name: string;
  icon_192_url: string;
  icon_512_url: string;
  theme_color: string;
  background_color: string;
}

const SiteSettingsTabs = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  // Settings states
  const [general, setGeneral] = useState<GeneralSettings>({
    site_name: "",
    site_description: "",
    logo_url: "",
    favicon_url: "",
  });

  const [community, setCommunity] = useState<CommunitySettings>({
    url: "",
  });

  const [stats, setStats] = useState<StatsSettings>({
    students: "",
    courses: "",
    success_rate: "",
    mentors: "",
  });

  const [contact, setContact] = useState<ContactSettings>({
    phone: "",
    email: "",
    whatsapp: "",
    address: "",
    social_links: [],
  });

  const [footer, setFooter] = useState<FooterSettings>({
    brand_name: "",
    brand_description: "",
    copyright_text: "",
  });

  const [meta, setMeta] = useState<MetaSettings>({
    og_title: "",
    og_description: "",
    twitter_site: "",
  });

  const [pwa, setPwa] = useState<PWASettings>({
    app_name: "",
    short_name: "",
    icon_192_url: "",
    icon_512_url: "",
    theme_color: "#8b5cf6",
    background_color: "#09090b",
  });

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select("key, value");

      if (!error && data) {
        data.forEach((item: { key: string; value: unknown }) => {
          switch (item.key) {
            case "general":
              setGeneral(item.value as GeneralSettings);
              break;
            case "stats":
              setStats(item.value as StatsSettings);
              break;
            case "contact":
              setContact(item.value as ContactSettings);
              break;
            case "footer":
              setFooter(item.value as FooterSettings);
              break;
            case "meta":
              setMeta(item.value as MetaSettings);
              break;
            case "pwa":
              setPwa(item.value as PWASettings);
              break;
            case "community":
              setCommunity(item.value as CommunitySettings);
              break;
          }
        });
      }
    } catch (e) {
      console.error("Failed to fetch settings:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const saveSetting = async (key: string, value: GeneralSettings | StatsSettings | ContactSettings | FooterSettings | MetaSettings | PWASettings | CommunitySettings) => {
    setSaving(key);
    try {
      const { error } = await supabase
        .from("site_settings")
        .update({ value: JSON.parse(JSON.stringify(value)) })
        .eq("key", key);

      if (error) throw error;
      toast.success("সেটিংস সংরক্ষিত হয়েছে");
      
      // Clear cache so changes take effect immediately
      localStorage.removeItem("site_settings_cache");
    } catch (e) {
      console.error("Failed to save:", e);
      toast.error("সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <Tabs defaultValue="general" className="w-full">
      <TabsList className="mb-6 flex-wrap h-auto gap-1">
        <TabsTrigger value="general" className="gap-2">
          <Globe className="w-4 h-4" />
          সাধারণ
        </TabsTrigger>
        <TabsTrigger value="stats" className="gap-2">
          <BarChart3 className="w-4 h-4" />
          পরিসংখ্যান
        </TabsTrigger>
        <TabsTrigger value="contact" className="gap-2">
          <Phone className="w-4 h-4" />
          যোগাযোগ
        </TabsTrigger>
        <TabsTrigger value="footer" className="gap-2">
          <FileText className="w-4 h-4" />
          ফুটার
        </TabsTrigger>
        <TabsTrigger value="meta" className="gap-2">
          <Type className="w-4 h-4" />
          SEO/Meta
        </TabsTrigger>
        <TabsTrigger value="pwa" className="gap-2">
          <Smartphone className="w-4 h-4" />
          PWA/App
        </TabsTrigger>
        <TabsTrigger value="community" className="gap-2">
          <Users className="w-4 h-4" />
          কমিউনিটি
        </TabsTrigger>
      </TabsList>

      {/* General Settings */}
      <TabsContent value="general">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              সাধারণ সেটিংস
            </CardTitle>
            <CardDescription>
              ওয়েবসাইটের নাম, বর্ণনা, লোগো এবং ফেভিকন সেট করুন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Type className="w-4 h-4" />
                  ওয়েবসাইটের নাম
                </Label>
                <Input
                  value={general.site_name}
                  onChange={(e) => setGeneral({ ...general, site_name: e.target.value })}
                  placeholder="EduForge"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  লোগো URL
                </Label>
                <Input
                  value={general.logo_url}
                  onChange={(e) => setGeneral({ ...general, logo_url: e.target.value })}
                  placeholder="https://example.com/logo.png"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>সাইট বর্ণনা</Label>
              <Textarea
                value={general.site_description}
                onChange={(e) => setGeneral({ ...general, site_description: e.target.value })}
                placeholder="HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত..."
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Image className="w-4 h-4" />
                ফেভিকন URL
              </Label>
              <Input
                value={general.favicon_url}
                onChange={(e) => setGeneral({ ...general, favicon_url: e.target.value })}
                placeholder="https://example.com/favicon.ico"
              />
              <p className="text-xs text-muted-foreground">
                ফেভিকন হলো ব্রাউজার ট্যাবে দেখানো ছোট আইকন
              </p>
            </div>

            {(general.logo_url || general.favicon_url) && (
              <div className="flex gap-4 p-4 rounded-lg bg-muted/50">
                {general.logo_url && (
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">লোগো প্রিভিউ</p>
                    <img 
                      src={general.logo_url} 
                      alt="Logo Preview" 
                      className="h-12 object-contain rounded"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
                {general.favicon_url && (
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">ফেভিকন প্রিভিউ</p>
                    <img 
                      src={general.favicon_url} 
                      alt="Favicon Preview" 
                      className="h-8 w-8 object-contain rounded"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
              </div>
            )}

            <Button 
              onClick={() => saveSetting("general", general)} 
              disabled={saving === "general"}
              className="bg-gradient-primary"
            >
              {saving === "general" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Stats Settings */}
      <TabsContent value="stats">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              হোম পেজ পরিসংখ্যান
            </CardTitle>
            <CardDescription>
              হোম পেজে দেখানো শিক্ষার্থী, কোর্স, মেন্টর সংখ্যা সেট করুন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  শিক্ষার্থী সংখ্যা
                </Label>
                <Input
                  value={stats.students}
                  onChange={(e) => setStats({ ...stats, students: e.target.value })}
                  placeholder="১০,০০০+"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  কোর্স সংখ্যা
                </Label>
                <Input
                  value={stats.courses}
                  onChange={(e) => setStats({ ...stats, courses: e.target.value })}
                  placeholder="৫০+"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Trophy className="w-4 h-4" />
                  সাফল্যের হার
                </Label>
                <Input
                  value={stats.success_rate}
                  onChange={(e) => setStats({ ...stats, success_rate: e.target.value })}
                  placeholder="৯৫%"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4" />
                  মেন্টর সংখ্যা
                </Label>
                <Input
                  value={stats.mentors}
                  onChange={(e) => setStats({ ...stats, mentors: e.target.value })}
                  placeholder="২০০+"
                />
              </div>
            </div>

            <Button 
              onClick={() => saveSetting("stats", stats)} 
              disabled={saving === "stats"}
              className="bg-gradient-primary"
            >
              {saving === "stats" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Contact Settings */}
      <TabsContent value="contact">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="w-5 h-5" />
              যোগাযোগ তথ্য
            </CardTitle>
            <CardDescription>
              যোগাযোগ পেজ এবং ফুটারে দেখানো তথ্য সেট করুন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  ফোন নম্বর
                </Label>
                <Input
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  placeholder="+880 1XXX-XXXXXX"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  ইমেইল
                </Label>
                <Input
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  placeholder="support@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp নম্বর
                </Label>
                <Input
                  value={contact.whatsapp}
                  onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })}
                  placeholder="+880 1XXX-XXXXXX"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  ঠিকানা
                </Label>
                <Input
                  value={contact.address}
                  onChange={(e) => setContact({ ...contact, address: e.target.value })}
                  placeholder="ঢাকা, বাংলাদেশ"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium">সোশ্যাল মিডিয়া লিংক</h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newLink: SocialLink = {
                      id: crypto.randomUUID(),
                      name: "",
                      url: "",
                      icon: "facebook"
                    };
                    setContact({
                      ...contact,
                      social_links: [...(contact.social_links || []), newLink]
                    });
                  }}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  নতুন যোগ করুন
                </Button>
              </div>
              
              {(!contact.social_links || contact.social_links.length === 0) ? (
                <div className="text-center py-8 text-muted-foreground border border-dashed rounded-lg">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">কোনো সোশ্যাল মিডিয়া লিংক নেই</p>
                  <p className="text-xs">উপরের বাটন দিয়ে যোগ করুন</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {contact.social_links.map((link, index) => (
                    <div key={link.id} className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg">
                      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">প্লাটফর্ম</Label>
                          <Select
                            value={link.icon}
                            onValueChange={(value) => {
                              const updated = [...contact.social_links];
                              updated[index] = { ...link, icon: value };
                              // Auto-set name based on icon if name is empty
                              if (!link.name) {
                                const names: Record<string, string> = {
                                  facebook: "Facebook",
                                  youtube: "YouTube",
                                  instagram: "Instagram",
                                  telegram: "Telegram",
                                  twitter: "Twitter/X",
                                  tiktok: "TikTok",
                                  linkedin: "LinkedIn",
                                  whatsapp: "WhatsApp",
                                  discord: "Discord",
                                  github: "GitHub"
                                };
                                updated[index].name = names[value] || value;
                              }
                              setContact({ ...contact, social_links: updated });
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="facebook">
                                <div className="flex items-center gap-2">
                                  <Facebook className="w-4 h-4" /> Facebook
                                </div>
                              </SelectItem>
                              <SelectItem value="youtube">
                                <div className="flex items-center gap-2">
                                  <Youtube className="w-4 h-4" /> YouTube
                                </div>
                              </SelectItem>
                              <SelectItem value="instagram">
                                <div className="flex items-center gap-2">
                                  <Instagram className="w-4 h-4" /> Instagram
                                </div>
                              </SelectItem>
                              <SelectItem value="telegram">
                                <div className="flex items-center gap-2">
                                  <MessageCircle className="w-4 h-4" /> Telegram
                                </div>
                              </SelectItem>
                              <SelectItem value="twitter">
                                <div className="flex items-center gap-2">
                                  <MessageCircle className="w-4 h-4" /> Twitter/X
                                </div>
                              </SelectItem>
                              <SelectItem value="tiktok">
                                <div className="flex items-center gap-2">
                                  <MessageCircle className="w-4 h-4" /> TikTok
                                </div>
                              </SelectItem>
                              <SelectItem value="linkedin">
                                <div className="flex items-center gap-2">
                                  <Linkedin className="w-4 h-4" /> LinkedIn
                                </div>
                              </SelectItem>
                              <SelectItem value="whatsapp">
                                <div className="flex items-center gap-2">
                                  <MessageCircle className="w-4 h-4" /> WhatsApp
                                </div>
                              </SelectItem>
                              <SelectItem value="discord">
                                <div className="flex items-center gap-2">
                                  <MessageCircle className="w-4 h-4" /> Discord
                                </div>
                              </SelectItem>
                              <SelectItem value="github">
                                <div className="flex items-center gap-2">
                                  <Github className="w-4 h-4" /> GitHub
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">নাম (Display)</Label>
                          <Input
                            value={link.name}
                            onChange={(e) => {
                              const updated = [...contact.social_links];
                              updated[index] = { ...link, name: e.target.value };
                              setContact({ ...contact, social_links: updated });
                            }}
                            placeholder="Facebook Page"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">URL</Label>
                          <Input
                            value={link.url}
                            onChange={(e) => {
                              const updated = [...contact.social_links];
                              updated[index] = { ...link, url: e.target.value };
                              setContact({ ...contact, social_links: updated });
                            }}
                            placeholder="https://..."
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 mt-5"
                        onClick={() => {
                          const updated = contact.social_links.filter((_, i) => i !== index);
                          setContact({ ...contact, social_links: updated });
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button 
              onClick={() => saveSetting("contact", contact)} 
              disabled={saving === "contact"}
              className="bg-gradient-primary"
            >
              {saving === "contact" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Footer Settings */}
      <TabsContent value="footer">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              ফুটার সেটিংস
            </CardTitle>
            <CardDescription>
              ওয়েবসাইটের ফুটারে দেখানো তথ্য সেট করুন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>ব্র্যান্ড নাম</Label>
              <Input
                value={footer.brand_name}
                onChange={(e) => setFooter({ ...footer, brand_name: e.target.value })}
                placeholder="EduPlatform"
              />
            </div>

            <div className="space-y-2">
              <Label>ব্র্যান্ড বর্ণনা</Label>
              <Textarea
                value={footer.brand_description}
                onChange={(e) => setFooter({ ...footer, brand_description: e.target.value })}
                placeholder="বাংলাদেশের সেরা অনলাইন শিক্ষা প্ল্যাটফর্ম..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>কপিরাইট টেক্সট</Label>
              <Input
                value={footer.copyright_text}
                onChange={(e) => setFooter({ ...footer, copyright_text: e.target.value })}
                placeholder="সর্বস্বত্ব সংরক্ষিত।"
              />
            </div>

            <Button 
              onClick={() => saveSetting("footer", footer)} 
              disabled={saving === "footer"}
              className="bg-gradient-primary"
            >
              {saving === "footer" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Meta/SEO Settings */}
      <TabsContent value="meta">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Type className="w-5 h-5" />
              SEO/Meta সেটিংস
            </CardTitle>
            <CardDescription>
              সার্চ ইঞ্জিন এবং সোশ্যাল মিডিয়া শেয়ারিং এর জন্য মেটা তথ্য
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>OG Title (সোশ্যাল শেয়ারিং টাইটেল)</Label>
              <Input
                value={meta.og_title}
                onChange={(e) => setMeta({ ...meta, og_title: e.target.value })}
                placeholder="EduForge - শিক্ষা প্ল্যাটফর্ম"
              />
            </div>

            <div className="space-y-2">
              <Label>OG Description (সোশ্যাল শেয়ারিং বর্ণনা)</Label>
              <Textarea
                value={meta.og_description}
                onChange={(e) => setMeta({ ...meta, og_description: e.target.value })}
                placeholder="HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত..."
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Twitter Handle</Label>
              <Input
                value={meta.twitter_site}
                onChange={(e) => setMeta({ ...meta, twitter_site: e.target.value })}
                placeholder="@EduForge"
              />
            </div>

            <Button 
              onClick={() => saveSetting("meta", meta)} 
              disabled={saving === "meta"}
              className="bg-gradient-primary"
            >
              {saving === "meta" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* PWA/App Settings */}
      <TabsContent value="pwa">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              PWA/App সেটিংস
            </CardTitle>
            <CardDescription>
              মোবাইল অ্যাপ ইনস্টলের জন্য আইকন এবং থিম সেট করুন
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Type className="w-4 h-4" />
                  অ্যাপ নাম (পূর্ণ)
                </Label>
                <Input
                  value={pwa.app_name}
                  onChange={(e) => setPwa({ ...pwa, app_name: e.target.value })}
                  placeholder="EduForge - শিক্ষা প্ল্যাটফর্ম"
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Type className="w-4 h-4" />
                  অ্যাপ নাম (সংক্ষিপ্ত)
                </Label>
                <Input
                  value={pwa.short_name}
                  onChange={(e) => setPwa({ ...pwa, short_name: e.target.value })}
                  placeholder="EduForge"
                />
                <p className="text-xs text-muted-foreground">
                  হোম স্ক্রিনে দেখানো হবে (১২ অক্ষরের কম রাখুন)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  অ্যাপ আইকন (192x192)
                </Label>
                <Input
                  value={pwa.icon_192_url}
                  onChange={(e) => setPwa({ ...pwa, icon_192_url: e.target.value })}
                  placeholder="https://example.com/icon-192.png"
                />
                <p className="text-xs text-muted-foreground">
                  PNG ফরম্যাটে 192x192 পিক্সেল
                </p>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  অ্যাপ আইকন (512x512)
                </Label>
                <Input
                  value={pwa.icon_512_url}
                  onChange={(e) => setPwa({ ...pwa, icon_512_url: e.target.value })}
                  placeholder="https://example.com/icon-512.png"
                />
                <p className="text-xs text-muted-foreground">
                  PNG ফরম্যাটে 512x512 পিক্সেল (স্প্ল্যাশ স্ক্রিনে ব্যবহার হবে)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  থিম কালার
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={pwa.theme_color}
                    onChange={(e) => setPwa({ ...pwa, theme_color: e.target.value })}
                    className="w-14 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={pwa.theme_color}
                    onChange={(e) => setPwa({ ...pwa, theme_color: e.target.value })}
                    placeholder="#8b5cf6"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  ব্রাউজার বার ও স্ট্যাটাস বারের রং
                </p>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  ব্যাকগ্রাউন্ড কালার
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={pwa.background_color}
                    onChange={(e) => setPwa({ ...pwa, background_color: e.target.value })}
                    className="w-14 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={pwa.background_color}
                    onChange={(e) => setPwa({ ...pwa, background_color: e.target.value })}
                    placeholder="#09090b"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  স্প্ল্যাশ স্ক্রিনের ব্যাকগ্রাউন্ড রং
                </p>
              </div>
            </div>

            {/* Preview */}
            {(pwa.icon_192_url || pwa.icon_512_url) && (
              <div className="flex gap-4 p-4 rounded-lg bg-muted/50">
                {pwa.icon_192_url && (
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">192x192 প্রিভিউ</p>
                    <img 
                      src={pwa.icon_192_url} 
                      alt="Icon 192 Preview" 
                      className="w-12 h-12 object-contain rounded-lg"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
                {pwa.icon_512_url && (
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-2">512x512 প্রিভিউ</p>
                    <img 
                      src={pwa.icon_512_url} 
                      alt="Icon 512 Preview" 
                      className="w-16 h-16 object-contain rounded-lg"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-2">থিম কালার</p>
                  <div 
                    className="w-12 h-12 rounded-lg border"
                    style={{ backgroundColor: pwa.theme_color }}
                  />
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-2">ব্যাকগ্রাউন্ড</p>
                  <div 
                    className="w-12 h-12 rounded-lg border"
                    style={{ backgroundColor: pwa.background_color }}
                  />
                </div>
              </div>
            )}

            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-sm text-amber-600 dark:text-amber-400">
                <strong>দ্রষ্টব্য:</strong> PWA আইকন পরিবর্তন করলে ব্যবহারকারীদের অ্যাপ পুনরায় ইনস্টল করতে হতে পারে নতুন আইকন দেখতে।
              </p>
            </div>

            <Button 
              onClick={() => saveSetting("pwa", pwa)} 
              disabled={saving === "pwa"}
              className="bg-gradient-primary"
            >
              {saving === "pwa" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Community Settings */}
      <TabsContent value="community">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              কমিউনিটি সেটিংস
            </CardTitle>
            <CardDescription>
              কমিউনিটি পেজে দেখানো iframe URL সেট করুন (যেমন: Telegram Group, Discord, Facebook Group)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Globe className="w-4 h-4" />
                কমিউনিটি URL
              </Label>
              <Input
                value={community.url}
                onChange={(e) => setCommunity({ ...community, url: e.target.value })}
                placeholder="https://t.me/yourchannel"
              />
              <p className="text-xs text-muted-foreground">
                এই URL /community পেজে iframe এ দেখানো হবে। Telegram Group Widget, Discord Widget, বা যেকোনো embed URL ব্যবহার করতে পারেন।
              </p>
            </div>

            <Button 
              onClick={() => saveSetting("community", community)} 
              disabled={saving === "community"}
              className="bg-gradient-primary"
            >
              {saving === "community" ? <LoadingSpinner size="sm" /> : <><Save className="w-4 h-4 mr-2" /> সংরক্ষণ করুন</>}
            </Button>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
};

export default SiteSettingsTabs;
