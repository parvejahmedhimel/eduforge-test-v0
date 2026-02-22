import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Users, Upload, Link, ImageIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Mentor {
  id: string;
  name: string;
  designation: string | null;
  bio: string | null;
  photo_url: string | null;
  created_at: string;
}

const AdminMentors = () => {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMentor, setEditingMentor] = useState<Mentor | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [bio, setBio] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [imageInputType, setImageInputType] = useState<"upload" | "url">("upload");

  const fetchMentors = async () => {
    const { data, error } = await supabase
      .from("mentors")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setMentors(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMentors();
  }, []);

  const resetForm = () => {
    setName("");
    setDesignation("");
    setBio("");
    setPhotoUrl("");
    setEditingMentor(null);
    setImageInputType("upload");
  };

  const openEditDialog = (mentor: Mentor) => {
    setEditingMentor(mentor);
    setName(mentor.name);
    setDesignation(mentor.designation || "");
    setBio(mentor.bio || "");
    setPhotoUrl(mentor.photo_url || "");
    // If mentor has a URL, default to URL tab
    setImageInputType(mentor.photo_url ? "url" : "upload");
    setDialogOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("শুধুমাত্র ছবি আপলোড করুন");
      return;
    }

    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("ছবির সাইজ ৫ MB এর বেশি হতে পারবে না");
      return;
    }

    setUploading(true);

    try {
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `mentor-${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `mentors/${fileName}`;

      // Upload file directly without conversion
      const { error: uploadError } = await supabase.storage
        .from("profiles")
        .upload(filePath, file, { 
          upsert: true,
          contentType: file.type,
          cacheControl: "3600"
        });

      if (uploadError) {
        console.error("Upload error:", uploadError);
        toast.error(`আপলোড ব্যর্থ: ${uploadError.message}`);
        setUploading(false);
        return;
      }

      const { data: urlData } = supabase.storage.from("profiles").getPublicUrl(filePath);
      setPhotoUrl(urlData.publicUrl);
      toast.success("ছবি আপলোড হয়েছে");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("ছবি আপলোড করতে সমস্যা হয়েছে");
    }
    
    setUploading(false);
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const mentorData = {
      name,
      designation: designation || null,
      bio: bio || null,
      photo_url: photoUrl || null,
    };

    if (editingMentor) {
      const { error } = await supabase
        .from("mentors")
        .update(mentorData)
        .eq("id", editingMentor.id);

      if (error) {
        toast.error("মেন্টর আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("মেন্টর আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchMentors();
      }
    } else {
      const { error } = await supabase.from("mentors").insert(mentorData);

      if (error) {
        toast.error("মেন্টর তৈরি করতে সমস্যা হয়েছে");
      } else {
        toast.success("মেন্টর যোগ হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchMentors();
      }
    }

    setSaving(false);
  };

  const deleteMentor = async (id: string) => {
    if (!confirm("আপনি কি নিশ্চিত এই মেন্টর মুছতে চান?")) return;

    const { error } = await supabase.from("mentors").delete().eq("id", id);

    if (error) {
      toast.error("মেন্টর মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("মেন্টর মুছে ফেলা হয়েছে");
      fetchMentors();
    }
  };

  return (
    <AdminLayout title="মেন্টর ম্যানেজমেন্ট" description="মেন্টর যোগ, সম্পাদনা ও মুছুন">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">মোট {mentors.length} জন মেন্টর</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              নতুন মেন্টর
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingMentor ? "মেন্টর সম্পাদনা" : "নতুন মেন্টর যোগ"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Photo Section */}
              <div className="space-y-4">
                {/* Preview */}
                <div className="flex justify-center">
                  <Avatar className="w-24 h-24">
                    <AvatarImage src={photoUrl || undefined} />
                    <AvatarFallback className="text-2xl bg-primary/20 text-primary">
                      {name.charAt(0) || "M"}
                    </AvatarFallback>
                  </Avatar>
                </div>

                {/* Image Input Tabs */}
                <Tabs value={imageInputType} onValueChange={(v) => setImageInputType(v as "upload" | "url")}>
                  <TabsList className="w-full grid grid-cols-2">
                    <TabsTrigger value="upload" className="gap-2">
                      <Upload className="w-4 h-4" />
                      আপলোড
                    </TabsTrigger>
                    <TabsTrigger value="url" className="gap-2">
                      <Link className="w-4 h-4" />
                      URL
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="upload" className="mt-3">
                    <div className="flex flex-col items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="w-full"
                      >
                        {uploading ? (
                          <>
                            <LoadingSpinner size="sm" />
                            <span className="ml-2">আপলোড হচ্ছে...</span>
                          </>
                        ) : (
                          <>
                            <ImageIcon className="w-4 h-4 mr-2" />
                            ছবি সিলেক্ট করুন
                          </>
                        )}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        JPG, PNG, WebP (সর্বোচ্চ ৫ MB)
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="url" className="mt-3">
                    <div className="space-y-2">
                      <Input
                        type="url"
                        value={photoUrl}
                        onChange={(e) => setPhotoUrl(e.target.value)}
                        placeholder="https://example.com/image.jpg"
                      />
                      <p className="text-xs text-muted-foreground">
                        সরাসরি ছবির URL দিন (Google Drive, ImgBB, ইত্যাদি)
                      </p>
                    </div>
                  </TabsContent>
                </Tabs>

                {/* Clear photo button */}
                {photoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPhotoUrl("")}
                    className="w-full text-muted-foreground"
                  >
                    ছবি সরান
                  </Button>
                )}
              </div>

              <div className="space-y-2">
                <Label>নাম *</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="মেন্টরের নাম"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>পদবি</Label>
                <Input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="যেমন: সিনিয়র লেকচারার"
                />
              </div>

              <div className="space-y-2">
                <Label>বায়ো</Label>
                <Textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="মেন্টর সম্পর্কে সংক্ষিপ্ত বিবরণ..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  বাতিল
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : editingMentor ? "আপডেট করুন" : "যোগ করুন"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : mentors.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">কোনো মেন্টর নেই</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mentors.map((mentor) => (
            <Card key={mentor.id}>
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <Avatar className="w-16 h-16">
                    <AvatarImage src={mentor.photo_url || undefined} />
                    <AvatarFallback className="text-xl bg-primary/20 text-primary">
                      {mentor.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{mentor.name}</h3>
                    {mentor.designation && (
                      <p className="text-sm text-muted-foreground">{mentor.designation}</p>
                    )}
                    {mentor.bio && (
                      <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{mentor.bio}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-4 justify-end">
                  <Button size="sm" variant="outline" onClick={() => openEditDialog(mentor)}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => deleteMentor(mentor.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminMentors;
