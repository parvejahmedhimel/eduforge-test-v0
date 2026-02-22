import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Trash2, ExternalLink, FileText, Image } from "lucide-react";

interface Course {
  id: string;
  name: string;
}

interface ActiveRoutine {
  id: string;
  course_id: string;
  title: string;
  url: string;
  created_at: string;
  courses?: { name: string };
}

const AdminRoutines = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [routines, setRoutines] = useState<ActiveRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Form state
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("Active Routine");
  const [url, setUrl] = useState("");

  const fetchData = async () => {
    const [coursesRes, routinesRes] = await Promise.all([
      supabase.from("courses").select("id, name").eq("is_active", true).order("name"),
      supabase.from("active_routines").select("*, courses(name)").order("created_at", { ascending: false }),
    ]);

    if (coursesRes.data) setCourses(coursesRes.data);
    if (routinesRes.data) setRoutines(routinesRes.data as ActiveRoutine[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setCourseId("");
    setTitle("Active Routine");
    setUrl("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !url.trim()) {
      toast.error("কোর্স এবং URL আবশ্যক");
      return;
    }

    setSaving(true);

    // Check if routine already exists for this course
    const existing = routines.find((r) => r.course_id === courseId);
    
    if (existing) {
      // Update existing
      const { error } = await supabase
        .from("active_routines")
        .update({ title, url })
        .eq("id", existing.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("রুটিন আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    } else {
      // Insert new
      const { error } = await supabase.from("active_routines").insert({
        course_id: courseId,
        title,
        url,
      });

      if (error) {
        toast.error("রুটিন যোগ করতে সমস্যা হয়েছে");
      } else {
        toast.success("রুটিন যোগ হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const deleteRoutine = async (id: string) => {
    if (!confirm("এই রুটিন মুছতে চান?")) return;

    const { error } = await supabase.from("active_routines").delete().eq("id", id);
    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("রুটিন মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  const isImage = (url: string) => {
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
  };

  const isPdf = (url: string) => {
    return /\.pdf$/i.test(url);
  };

  // Filter out courses that already have routines
  const availableCourses = courses.filter(
    (c) => !routines.some((r) => r.course_id === c.id)
  );

  return (
    <AdminLayout title="অ্যাক্টিভ রুটিন" description="কোর্স অনুযায়ী চলমান রুটিন ম্যানেজ করুন">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">মোট {routines.length} টি রুটিন</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              রুটিন যোগ করুন
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>নতুন রুটিন যোগ করুন</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>কোর্স নির্বাচন করুন *</Label>
                <Select value={courseId || "none"} onValueChange={(val) => setCourseId(val === "none" ? "" : val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="কোর্স সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">কোর্স নির্বাচন করুন</SelectItem>
                    {availableCourses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {availableCourses.length === 0 && (
                  <p className="text-xs text-muted-foreground">সব কোর্সে ইতিমধ্যে রুটিন আছে</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>রুটিনের শিরোনাম</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="যেমন: Active Routine"
                />
              </div>

              <div className="space-y-2">
                <Label>রুটিন URL (PDF বা Image) *</Label>
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/routine.pdf"
                  type="url"
                />
                <p className="text-xs text-muted-foreground">
                  PDF বা ইমেজ ফাইলের URL দিন (Google Drive, Dropbox ইত্যাদি)
                </p>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  বাতিল
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : "সংরক্ষণ"}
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
      ) : routines.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">কোনো রুটিন যোগ করা হয়নি</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>কোর্স</TableHead>
                  <TableHead>শিরোনাম</TableHead>
                  <TableHead>টাইপ</TableHead>
                  <TableHead>যোগ করা হয়েছে</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routines.map((routine) => (
                  <TableRow key={routine.id}>
                    <TableCell className="font-medium">
                      {routine.courses?.name || "অজানা কোর্স"}
                    </TableCell>
                    <TableCell>{routine.title}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isPdf(routine.url) ? (
                          <>
                            <FileText className="w-4 h-4 text-destructive" />
                            <span className="text-sm">PDF</span>
                          </>
                        ) : isImage(routine.url) ? (
                          <>
                            <Image className="w-4 h-4 text-primary" />
                            <span className="text-sm">Image</span>
                          </>
                        ) : (
                          <>
                            <ExternalLink className="w-4 h-4 text-muted-foreground" />
                            <span className="text-sm">Link</span>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(routine.created_at).toLocaleDateString("bn-BD")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(routine.url, "_blank")}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteRoutine(routine.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </AdminLayout>
  );
};

export default AdminRoutines;
