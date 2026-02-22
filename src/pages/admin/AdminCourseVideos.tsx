import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { Plus, Pencil, Trash2, Video, Radio, PlayCircle, GripVertical, FileText } from "lucide-react";
import { toast } from "sonner";

interface Course {
  id: string;
  name: string;
  slug: string;
}

interface Subject {
  id: string;
  name: string;
  question_bank_type_id: string | null;
  question_bank_types?: { id: string; name: string } | null;
}

interface Unit {
  id: string;
  name: string;
  paper_id: string;
}

interface Paper {
  id: string;
  name: string;
  subject_id: string;
}

interface CourseVideo {
  id: string;
  course_id: string;
  title: string;
  youtube_url: string;
  subject_id: string | null;
  unit_id: string | null;
  video_type: string;
  is_all_units: boolean;
  display_order: number;
  is_active: boolean;
  pdf_url: string | null;
  subjects?: { id: string; name: string } | null;
  units?: { id: string; name: string } | null;
}

const AdminCourseVideos = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [videos, setVideos] = useState<CourseVideo[]>([]);
  
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [videosLoading, setVideosLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<CourseVideo | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formPdfUrl, setFormPdfUrl] = useState("");
  const [formSubjectId, setFormSubjectId] = useState<string>("");
  const [formUnitId, setFormUnitId] = useState<string>("");
  const [formIsAllUnits, setFormIsAllUnits] = useState(false);
  const [formVideoType, setFormVideoType] = useState<"recorded" | "live">("recorded");
  const [formIsActive, setFormIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load initial data
  useEffect(() => {
    const fetchData = async () => {
      const [coursesRes, subjectsRes, papersRes, unitsRes] = await Promise.all([
        supabase.from("courses").select("id, name, slug").eq("is_active", true).order("name"),
        supabase.from("subjects").select("id, name, question_bank_type_id, question_bank_types(id, name)").order("name"),
        supabase.from("papers").select("id, name, subject_id").order("name"),
        supabase.from("units").select("id, name, paper_id").order("name"),
      ]);

      if (coursesRes.data) setCourses(coursesRes.data);
      if (subjectsRes.data) setSubjects(subjectsRes.data);
      if (papersRes.data) setPapers(papersRes.data);
      if (unitsRes.data) setUnits(unitsRes.data);
      
      setLoading(false);
    };

    fetchData();
  }, []);

  // Load videos when course is selected
  useEffect(() => {
    if (!selectedCourseId) {
      setVideos([]);
      return;
    }

    const fetchVideos = async () => {
      setVideosLoading(true);
      const { data, error } = await supabase
        .from("course_videos")
        .select(`
          *,
          subjects(id, name),
          units(id, name)
        `)
        .eq("course_id", selectedCourseId)
        .order("display_order");

      if (error) {
        toast.error("ভিডিও লোড করতে সমস্যা হয়েছে");
      } else {
        setVideos(data || []);
      }
      setVideosLoading(false);
    };

    fetchVideos();
  }, [selectedCourseId]);

  // Get units for a subject (through papers)
  const getUnitsForSubject = (subjectId: string): Unit[] => {
    const subjectPapers = papers.filter(p => p.subject_id === subjectId);
    const paperIds = subjectPapers.map(p => p.id);
    return units.filter(u => paperIds.includes(u.paper_id));
  };

  const resetForm = () => {
    setFormTitle("");
    setFormUrl("");
    setFormPdfUrl("");
    setFormSubjectId("");
    setFormUnitId("");
    setFormIsAllUnits(false);
    setFormVideoType("recorded");
    setFormIsActive(true);
    setEditingVideo(null);
  };

  const openEditDialog = (video: CourseVideo) => {
    setEditingVideo(video);
    setFormTitle(video.title);
    setFormUrl(video.youtube_url);
    setFormPdfUrl(video.pdf_url || "");
    setFormSubjectId(video.subject_id || "");
    setFormUnitId(video.unit_id || "");
    setFormIsAllUnits(video.is_all_units);
    setFormVideoType(video.video_type as "recorded" | "live");
    setFormIsActive(video.is_active);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !formUrl.trim()) {
      toast.error("টাইটেল এবং URL দিতে হবে");
      return;
    }

    if (!selectedCourseId) {
      toast.error("প্রথমে একটি কোর্স সিলেক্ট করুন");
      return;
    }

    setSaving(true);

    const videoData = {
      course_id: selectedCourseId,
      title: formTitle.trim(),
      youtube_url: formUrl.trim(),
      pdf_url: formPdfUrl.trim() || null,
      subject_id: formSubjectId || null,
      unit_id: formIsAllUnits ? null : (formUnitId || null),
      is_all_units: formIsAllUnits,
      video_type: formVideoType,
      is_active: formIsActive,
      display_order: editingVideo ? editingVideo.display_order : videos.length,
    };

    if (editingVideo) {
      const { error } = await supabase
        .from("course_videos")
        .update(videoData)
        .eq("id", editingVideo.id);

      if (error) {
        toast.error("ভিডিও আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("ভিডিও আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        // Refresh videos
        const { data } = await supabase
          .from("course_videos")
          .select(`*, subjects(id, name), units(id, name)`)
          .eq("course_id", selectedCourseId)
          .order("display_order");
        if (data) setVideos(data);
      }
    } else {
      const { error } = await supabase
        .from("course_videos")
        .insert(videoData);

      if (error) {
        toast.error("ভিডিও যোগ করতে সমস্যা হয়েছে");
      } else {
        toast.success("ভিডিও যোগ হয়েছে");
        setDialogOpen(false);
        resetForm();
        // Refresh videos
        const { data } = await supabase
          .from("course_videos")
          .select(`*, subjects(id, name), units(id, name)`)
          .eq("course_id", selectedCourseId)
          .order("display_order");
        if (data) setVideos(data);
      }
    }

    setSaving(false);
  };

  const handleDelete = async (videoId: string) => {
    if (!confirm("আপনি কি নিশ্চিত এই ভিডিও ডিলিট করতে চান?")) return;

    const { error } = await supabase
      .from("course_videos")
      .delete()
      .eq("id", videoId);

    if (error) {
      toast.error("ভিডিও ডিলিট করতে সমস্যা হয়েছে");
    } else {
      toast.success("ভিডিও ডিলিট হয়েছে");
      setVideos(videos.filter(v => v.id !== videoId));
    }
  };

  const handleToggleActive = async (video: CourseVideo) => {
    const { error } = await supabase
      .from("course_videos")
      .update({ is_active: !video.is_active })
      .eq("id", video.id);

    if (error) {
      toast.error("স্ট্যাটাস পরিবর্তন করতে সমস্যা হয়েছে");
    } else {
      setVideos(videos.map(v => 
        v.id === video.id ? { ...v, is_active: !v.is_active } : v
      ));
    }
  };

  if (loading) {
    return (
      <AdminLayout title="কোর্স ভিডিও" description="কোর্স অনুযায়ী ভিডিও যোগ ও পরিচালনা করুন">
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="কোর্স ভিডিও" description="কোর্স অনুযায়ী ভিডিও যোগ ও পরিচালনা করুন">
      <div className="space-y-6">
        {/* Course Selector & Add Button */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="w-full sm:w-72">
            <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
              <SelectTrigger>
                <SelectValue placeholder="কোর্স সিলেক্ট করুন" />
              </SelectTrigger>
              <SelectContent>
                {courses.map(course => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Dialog open={dialogOpen} onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button disabled={!selectedCourseId} className="gap-2">
                <Plus className="w-4 h-4" />
                নতুন ভিডিও
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editingVideo ? "ভিডিও এডিট করুন" : "নতুন ভিডিও যোগ করুন"}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>ভিডিও টাইটেল *</Label>
                  <Input
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="গতিবিদ্যা - পর্ব ১"
                  />
                </div>

                <div className="space-y-2">
                  <Label>YouTube URL *</Label>
                  <Input
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                  <p className="text-xs text-muted-foreground">
                    Unlisted video URL দিন সিকিউরিটির জন্য
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>PDF লিংক (ঐচ্ছিক)</Label>
                  <Input
                    value={formPdfUrl}
                    onChange={(e) => setFormPdfUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                  />
                  <p className="text-xs text-muted-foreground">
                    এই ভিডিওর সাথে সম্পর্কিত PDF এর লিংক দিন
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>বিষয় (Subject)</Label>
                  <Select value={formSubjectId || "none"} onValueChange={(val) => {
                    setFormSubjectId(val === "none" ? "" : val);
                    setFormUnitId(""); // Reset unit when subject changes
                  }}>
                    <SelectTrigger>
                      <SelectValue placeholder="বিষয় সিলেক্ট করুন (ঐচ্ছিক)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">কোনো বিষয় নয়</SelectItem>
                      {/* Group subjects by QB type */}
                      {(() => {
                        const grouped = subjects.reduce((acc, subject) => {
                          const qbName = subject.question_bank_types?.name || "অন্যান্য";
                          if (!acc[qbName]) acc[qbName] = [];
                          acc[qbName].push(subject);
                          return acc;
                        }, {} as Record<string, Subject[]>);
                        
                        return Object.entries(grouped).map(([qbName, qbSubjects]) => (
                          <div key={qbName}>
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted/50 border-y border-border -mx-1 mt-1 first:mt-0">
                              {qbName}
                            </div>
                            {qbSubjects.map(subject => (
                              <SelectItem key={subject.id} value={subject.id}>
                                {subject.name}
                              </SelectItem>
                            ))}
                          </div>
                        ));
                      })()}
                    </SelectContent>
                  </Select>
                </div>

                {formSubjectId && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="allUnits"
                        checked={formIsAllUnits}
                        onCheckedChange={(checked) => {
                          setFormIsAllUnits(!!checked);
                          if (checked) setFormUnitId("");
                        }}
                      />
                      <Label htmlFor="allUnits" className="cursor-pointer">সব ইউনিট</Label>
                    </div>

                    {!formIsAllUnits && (
                      <Select value={formUnitId || "none"} onValueChange={(val) => setFormUnitId(val === "none" ? "" : val)}>
                        <SelectTrigger>
                          <SelectValue placeholder="ইউনিট সিলেক্ট করুন" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">ইউনিট নয়</SelectItem>
                          {getUnitsForSubject(formSubjectId).map(unit => (
                            <SelectItem key={unit.id} value={unit.id}>
                              {unit.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <Label>ভিডিও টাইপ</Label>
                  <RadioGroup value={formVideoType} onValueChange={(val) => setFormVideoType(val as "recorded" | "live")}>
                    <div className="flex gap-4">
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="recorded" id="recorded" />
                        <Label htmlFor="recorded" className="cursor-pointer flex items-center gap-1">
                          <PlayCircle className="w-4 h-4" />
                          Recorded
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="live" id="live" />
                        <Label htmlFor="live" className="cursor-pointer flex items-center gap-1">
                          <Radio className="w-4 h-4 text-destructive" />
                          Live
                        </Label>
                      </div>
                    </div>
                  </RadioGroup>
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    id="isActive"
                    checked={formIsActive}
                    onCheckedChange={setFormIsActive}
                  />
                  <Label htmlFor="isActive">সক্রিয়</Label>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}>
                    বাতিল
                  </Button>
                  <Button onClick={handleSave} disabled={saving}>
                    {saving ? <LoadingSpinner size="sm" /> : (editingVideo ? "আপডেট" : "যোগ করুন")}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Videos Table */}
        {!selectedCourseId ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Video className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">একটি কোর্স সিলেক্ট করুন ভিডিওগুলো দেখতে</p>
            </CardContent>
          </Card>
        ) : videosLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : videos.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Video className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">এই কোর্সে কোনো ভিডিও নেই</p>
              <Button className="mt-4" onClick={() => setDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                প্রথম ভিডিও যোগ করুন
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="w-5 h-5" />
                ভিডিও তালিকা ({videos.length}টি)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead>টাইটেল</TableHead>
                    <TableHead>বিষয়</TableHead>
                    <TableHead>ইউনিট</TableHead>
                    <TableHead>টাইপ</TableHead>
                    <TableHead>স্ট্যাটাস</TableHead>
                    <TableHead className="text-right">অ্যাকশন</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {videos.map((video, index) => (
                    <TableRow key={video.id}>
                      <TableCell>
                        <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab" />
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {video.title}
                          {video.pdf_url && (
                            <span title="PDF আছে">
                              <FileText className="w-4 h-4 text-primary" />
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{video.subjects?.name || "-"}</TableCell>
                      <TableCell>
                        {video.is_all_units ? (
                          <Badge variant="secondary">সব ইউনিট</Badge>
                        ) : (
                          video.units?.name || "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {video.video_type === "live" ? (
                          <Badge className="bg-destructive text-destructive-foreground">
                            <Radio className="w-3 h-3 mr-1" />
                            Live
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <PlayCircle className="w-3 h-3 mr-1" />
                            Recorded
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={video.is_active}
                          onCheckedChange={() => handleToggleActive(video)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(video)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(video.id)}
                            className="text-destructive hover:text-destructive"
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
      </div>
    </AdminLayout>
  );
};

export default AdminCourseVideos;
