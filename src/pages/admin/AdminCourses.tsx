import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, BookOpen, Users, FileText, Layers, X, Activity } from "lucide-react";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import ATCSettingsCard from "@/components/admin/ATCSettingsCard";

interface CourseType {
  id: string;
  name: string;
  slug: string;
}

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
}

interface Course {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discounted_price: number | null;
  discount_end_time: string | null;
  thumbnail_url: string | null;
  features: string[];
  is_active: boolean;
  routine_pdf_url: string | null;
  course_type_id: string | null;
  youtube_video_url: string | null;
  question_bank_access: boolean;
  created_at: string;
}

interface Mentor {
  id: string;
  name: string;
  designation: string | null;
  photo_url: string | null;
}

interface CourseMentor {
  course_id: string;
  mentor_id: string;
}

interface CourseQBAccess {
  course_id: string;
  question_bank_type_id: string;
}

const AdminCourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseTypes, setCourseTypes] = useState<CourseType[]>([]);
  const [questionBankTypes, setQuestionBankTypes] = useState<QuestionBankType[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [courseMentors, setCourseMentors] = useState<CourseMentor[]>([]);
  const [courseQBAccess, setCourseQBAccess] = useState<CourseQBAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mentorDialogOpen, setMentorDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [selectedCourseForMentors, setSelectedCourseForMentors] = useState<Course | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discountedPrice, setDiscountedPrice] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [features, setFeatures] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [selectedMentorIds, setSelectedMentorIds] = useState<string[]>([]);
  const [discountEndTime, setDiscountEndTime] = useState("");
  const [routinePdfUrl, setRoutinePdfUrl] = useState("");
  const [courseTypeId, setCourseTypeId] = useState<string>("");
  const [youtubeVideoUrl, setYoutubeVideoUrl] = useState("");
  const [questionBankAccess, setQuestionBankAccess] = useState(false);
  const [selectedQBTypeIds, setSelectedQBTypeIds] = useState<string[]>([]);

  const fetchData = async () => {
    const [coursesRes, courseTypesRes, qbTypesRes, mentorsRes, courseMentorsRes, courseQBAccessRes] = await Promise.all([
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("course_types").select("id, name, slug").order("display_order", { ascending: true }),
      supabase.from("question_bank_types").select("id, name, slug").order("display_order", { ascending: true }),
      supabase.from("mentors").select("id, name, designation, photo_url"),
      supabase.from("course_mentors").select("course_id, mentor_id"),
      supabase.from("course_question_bank_access").select("course_id, question_bank_type_id"),
    ]);

    if (coursesRes.data) {
      setCourses(
        coursesRes.data.map((c) => ({
          ...c,
          features: Array.isArray(c.features) ? (c.features as unknown[]).map(String) : [],
          discount_end_time: (c as any).discount_end_time || null,
          routine_pdf_url: (c as any).routine_pdf_url || null,
          course_type_id: (c as any).course_type_id || null,
          youtube_video_url: (c as any).youtube_video_url || null,
          question_bank_access: (c as any).question_bank_access || false,
        }))
      );
    }
    if (courseTypesRes.data) setCourseTypes(courseTypesRes.data);
    if (qbTypesRes.data) setQuestionBankTypes(qbTypesRes.data);
    if (mentorsRes.data) setMentors(mentorsRes.data);
    if (courseMentorsRes.data) setCourseMentors(courseMentorsRes.data);
    if (courseQBAccessRes.data) setCourseQBAccess(courseQBAccessRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getCourseMentorIds = (courseId: string) => {
    return courseMentors.filter((cm) => cm.course_id === courseId).map((cm) => cm.mentor_id);
  };

  const getCourseQBTypeIds = (courseId: string) => {
    return courseQBAccess.filter((cq) => cq.course_id === courseId).map((cq) => cq.question_bank_type_id);
  };

  const getCourseQBTypeNames = (courseId: string) => {
    const typeIds = getCourseQBTypeIds(courseId);
    return questionBankTypes.filter((t) => typeIds.includes(t.id)).map((t) => t.name);
  };

  const getCourseMentorNames = (courseId: string) => {
    const mentorIds = getCourseMentorIds(courseId);
    return mentors.filter((m) => mentorIds.includes(m.id)).map((m) => m.name);
  };

  const resetForm = () => {
    setName("");
    setSlug("");
    setDescription("");
    setPrice("");
    setDiscountedPrice("");
    setThumbnailUrl("");
    setFeatures("");
    setIsActive(true);
    setEditingCourse(null);
    setDiscountEndTime("");
    setRoutinePdfUrl("");
    setCourseTypeId("");
    setYoutubeVideoUrl("");
    setQuestionBankAccess(false);
    setSelectedQBTypeIds([]);
  };

  const getCourseTypeName = (typeId: string | null) => {
    if (!typeId) return null;
    const type = courseTypes.find((t) => t.id === typeId);
    return type?.name || null;
  };

  const openEditDialog = (course: Course) => {
    setEditingCourse(course);
    setName(course.name);
    setSlug(course.slug);
    setDescription(course.description || "");
    setPrice(course.price.toString());
    setDiscountedPrice(course.discounted_price?.toString() || "");
    setThumbnailUrl(course.thumbnail_url || "");
    setFeatures(course.features.join("\n"));
    setIsActive(course.is_active);
    setDiscountEndTime(course.discount_end_time ? course.discount_end_time.slice(0, 16) : "");
    setRoutinePdfUrl(course.routine_pdf_url || "");
    setCourseTypeId(course.course_type_id || "");
    setYoutubeVideoUrl(course.youtube_video_url || "");
    setQuestionBankAccess(course.question_bank_access);
    setSelectedQBTypeIds(getCourseQBTypeIds(course.id));
    setDialogOpen(true);
  };

  const openMentorDialog = (course: Course) => {
    setSelectedCourseForMentors(course);
    setSelectedMentorIds(getCourseMentorIds(course.id));
    setMentorDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const courseData = {
      name,
      slug: slug || name.toLowerCase().replace(/\s+/g, "-"),
      description: description || null,
      price: parseFloat(price) || 0,
      discounted_price: discountedPrice ? parseFloat(discountedPrice) : null,
      discount_end_time: discountEndTime ? new Date(discountEndTime).toISOString() : null,
      thumbnail_url: thumbnailUrl || null,
      features: features.split("\n").filter((f) => f.trim()),
      is_active: isActive,
      routine_pdf_url: routinePdfUrl || null,
      course_type_id: courseTypeId || null,
      youtube_video_url: youtubeVideoUrl || null,
      question_bank_access: questionBankAccess,
    };

    if (editingCourse) {
      const { error } = await supabase
        .from("courses")
        .update(courseData)
        .eq("id", editingCourse.id);

      if (error) {
        toast.error("কোর্স আপডেট করতে সমস্যা হয়েছে");
      } else {
        // Update QB Type access
        await saveQBTypeAccess(editingCourse.id);
        toast.success("কোর্স আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    } else {
      const { data: newCourse, error } = await supabase.from("courses").insert(courseData).select("id").single();

      if (error) {
        toast.error("কোর্স তৈরি করতে সমস্যা হয়েছে");
        console.error(error);
      } else {
        // Save QB Type access for new course
        if (newCourse && selectedQBTypeIds.length > 0) {
          await saveQBTypeAccess(newCourse.id);
        }
        toast.success("কোর্স তৈরি হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const saveQBTypeAccess = async (courseId: string) => {
    // Delete existing access
    await supabase.from("course_question_bank_access").delete().eq("course_id", courseId);
    
    // Insert new access
    if (selectedQBTypeIds.length > 0) {
      await supabase.from("course_question_bank_access").insert(
        selectedQBTypeIds.map((typeId) => ({
          course_id: courseId,
          question_bank_type_id: typeId,
        }))
      );
    }
  };

  const toggleQBTypeSelection = (typeId: string) => {
    setSelectedQBTypeIds((prev) =>
      prev.includes(typeId)
        ? prev.filter((id) => id !== typeId)
        : [...prev, typeId]
    );
  };

  const saveMentorAssignments = async () => {
    if (!selectedCourseForMentors) return;
    setSaving(true);

    const courseId = selectedCourseForMentors.id;
    const currentMentorIds = getCourseMentorIds(courseId);

    // Find mentors to add and remove
    const toAdd = selectedMentorIds.filter((id) => !currentMentorIds.includes(id));
    const toRemove = currentMentorIds.filter((id) => !selectedMentorIds.includes(id));

    // Remove mentors
    if (toRemove.length > 0) {
      await supabase
        .from("course_mentors")
        .delete()
        .eq("course_id", courseId)
        .in("mentor_id", toRemove);
    }

    // Add mentors
    if (toAdd.length > 0) {
      await supabase.from("course_mentors").insert(
        toAdd.map((mentorId) => ({
          course_id: courseId,
          mentor_id: mentorId,
        }))
      );
    }

    toast.success("মেন্টর অ্যাসাইন হয়েছে");
    setMentorDialogOpen(false);
    fetchData();
    setSaving(false);
  };

  const deleteCourse = async (id: string) => {
    if (!confirm("আপনি কি নিশ্চিত এই কোর্সটি মুছতে চান?")) return;

    const { error } = await supabase.from("courses").delete().eq("id", id);

    if (error) {
      toast.error("কোর্স মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("কোর্স মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  const toggleActive = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("courses")
      .update({ is_active: !currentStatus })
      .eq("id", id);

    if (error) {
      toast.error("স্ট্যাটাস পরিবর্তন করতে সমস্যা হয়েছে");
    } else {
      fetchData();
    }
  };

  const toggleMentorSelection = (mentorId: string) => {
    setSelectedMentorIds((prev) =>
      prev.includes(mentorId)
        ? prev.filter((id) => id !== mentorId)
        : [...prev, mentorId]
    );
  };

  return (
    <AdminLayout title="কোর্স ম্যানেজমেন্ট" description="কোর্স যোগ, সম্পাদনা ও মুছুন">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">মোট {courses.length} টি কোর্স</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              নতুন কোর্স
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingCourse ? "কোর্স সম্পাদনা" : "নতুন কোর্স তৈরি"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>কোর্সের নাম *</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="HSC Batch 2025"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>স্লাগ (URL)</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="hsc-batch-2025"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>বিবরণ</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="কোর্সের বিস্তারিত বিবরণ..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>মূল্য (৳) *</Label>
                  <Input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="1500"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>ছাড়কৃত মূল্য (৳)</Label>
                  <Input
                    type="number"
                    value={discountedPrice}
                    onChange={(e) => setDiscountedPrice(e.target.value)}
                    placeholder="1200"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>থাম্বনেইল URL</Label>
                <Input
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              {discountedPrice && (
                <div className="space-y-2">
                  <Label>ডিসকাউন্ট শেষ হওয়ার সময়</Label>
                  <DateTimePicker
                    value={discountEndTime}
                    onChange={setDiscountEndTime}
                    placeholder="ডিসকাউন্ট শেষ সময় নির্বাচন করুন"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label>রুটিন PDF URL</Label>
                <Input
                  value={routinePdfUrl}
                  onChange={(e) => setRoutinePdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                />
              </div>

              <div className="space-y-2">
                <Label>ইউটিউব ভিডিও URL (প্রোমোশনাল)</Label>
                <Input
                  value={youtubeVideoUrl}
                  onChange={(e) => setYoutubeVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
                <p className="text-xs text-muted-foreground">
                  কোর্সের প্রোমোশনাল ভিডিও - ডিটেইলস পেজে দেখাবে
                </p>
              </div>

              <div className="space-y-2">
                <Label>ফিচারসমূহ (প্রতি লাইনে একটি)</Label>
                <Textarea
                  value={features}
                  onChange={(e) => setFeatures(e.target.value)}
                  placeholder="৫০+ লাইভ ক্লাস&#10;১০০+ মক টেস্ট&#10;২৪/৭ সাপোর্ট"
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label>কোর্স টাইপ</Label>
                <Select value={courseTypeId || "none"} onValueChange={(val) => setCourseTypeId(val === "none" ? "" : val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="টাইপ নির্বাচন করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">কোনো টাইপ নেই</SelectItem>
                    {courseTypes.map((type) => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                  <Label>সক্রিয় কোর্স</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={questionBankAccess} onCheckedChange={setQuestionBankAccess} />
                  <Label>প্রশ্ন ব্যাংক অ্যাক্সেস</Label>
                </div>
              </div>

              {questionBankAccess && questionBankTypes.length > 0 && (
                <div className="space-y-2">
                  <Label>প্রশ্ন ব্যাংক টাইপ সিলেক্ট করুন</Label>
                  <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-muted/30">
                    {questionBankTypes.map((type) => (
                      <Badge
                        key={type.id}
                        variant={selectedQBTypeIds.includes(type.id) ? "default" : "outline"}
                        className="cursor-pointer px-3 py-1"
                        onClick={() => toggleQBTypeSelection(type.id)}
                      >
                        {type.name}
                        {selectedQBTypeIds.includes(type.id) && (
                          <X className="w-3 h-3 ml-1" />
                        )}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    সিলেক্ট করা টাইপগুলোতে এই কোর্সের স্টুডেন্টরা অ্যাক্সেস পাবে
                  </p>
                </div>
              )}

              {/* ATC Settings - Only show when editing existing course */}
              {editingCourse && (
                <ATCSettingsCard 
                  courseId={editingCourse.id} 
                  courseName={editingCourse.name} 
                />
              )}

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  বাতিল
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : editingCourse ? "আপডেট করুন" : "তৈরি করুন"}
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
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">কোনো কোর্স নেই</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>কোর্স</TableHead>
                  <TableHead>টাইপ</TableHead>
                  <TableHead>মেন্টর</TableHead>
                  <TableHead>মূল্য</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course) => {
                  const mentorNames = getCourseMentorNames(course.id);
                  return (
                    <TableRow key={course.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {course.thumbnail_url && (
                            <img
                              src={course.thumbnail_url}
                              alt={course.name}
                              className="w-12 h-12 rounded-lg object-cover"
                            />
                          )}
                          <div>
                            <p className="font-medium">{course.name}</p>
                            <p className="text-xs text-muted-foreground">{course.slug}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getCourseTypeName(course.course_type_id) ? (
                          <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                            <Layers className="w-3 h-3" />
                            {getCourseTypeName(course.course_type_id)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {mentorNames.length > 0 ? (
                            mentorNames.map((name) => (
                              <Badge key={name} variant="outline" className="text-xs">
                                {name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">কোনো মেন্টর নেই</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {course.discounted_price ? (
                          <div>
                            <span className="font-medium">৳{course.discounted_price}</span>
                            <span className="text-sm text-muted-foreground line-through ml-2">
                              ৳{course.price}
                            </span>
                          </div>
                        ) : (
                          <span className="font-medium">৳{course.price}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={course.is_active}
                          onCheckedChange={() => toggleActive(course.id, course.is_active)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openMentorDialog(course)}
                            title="মেন্টর অ্যাসাইন"
                          >
                            <Users className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openEditDialog(course)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => deleteCourse(course.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Mentor Assignment Dialog */}
      <Dialog open={mentorDialogOpen} onOpenChange={setMentorDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              মেন্টর অ্যাসাইন করুন: {selectedCourseForMentors?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {mentors.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">
                কোনো মেন্টর নেই। প্রথমে মেন্টর যোগ করুন।
              </p>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {mentors.map((mentor) => (
                  <div
                    key={mentor.id}
                    className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50"
                    onClick={() => toggleMentorSelection(mentor.id)}
                  >
                    <Checkbox
                      checked={selectedMentorIds.includes(mentor.id)}
                      onCheckedChange={() => toggleMentorSelection(mentor.id)}
                    />
                    <div className="flex items-center gap-3 flex-1">
                      {mentor.photo_url ? (
                        <img
                          src={mentor.photo_url}
                          alt={mentor.name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                          {mentor.name.charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="font-medium">{mentor.name}</p>
                        {mentor.designation && (
                          <p className="text-xs text-muted-foreground">{mentor.designation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setMentorDialogOpen(false)}>
                বাতিল
              </Button>
              <Button
                onClick={saveMentorAssignments}
                disabled={saving}
                className="bg-gradient-primary"
              >
                {saving ? <LoadingSpinner size="sm" /> : "সংরক্ষণ করুন"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminCourses;
