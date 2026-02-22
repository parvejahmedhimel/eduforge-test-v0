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
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Layers, GripVertical } from "lucide-react";

interface CourseType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

const AdminCourseTypes = () => {
  const [courseTypes, setCourseTypes] = useState<CourseType[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<CourseType | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const fetchData = async () => {
    const { data, error } = await supabase
      .from("course_types")
      .select("*")
      .order("display_order", { ascending: true });

    if (data) {
      setCourseTypes(data);
    }
    if (error) {
      console.error("Error fetching course types:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setName("");
    setSlug("");
    setDescription("");
    setDisplayOrder("0");
    setIsActive(true);
    setEditingType(null);
  };

  const openEditDialog = (type: CourseType) => {
    setEditingType(type);
    setName(type.name);
    setSlug(type.slug);
    setDescription(type.description || "");
    setDisplayOrder(type.display_order.toString());
    setIsActive(type.is_active);
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const typeData = {
      name,
      slug: slug || name.toLowerCase().replace(/\s+/g, "-").replace(/[^\w-]/g, ""),
      description: description || null,
      display_order: parseInt(displayOrder) || 0,
      is_active: isActive,
    };

    if (editingType) {
      const { error } = await supabase
        .from("course_types")
        .update(typeData)
        .eq("id", editingType.id);

      if (error) {
        toast.error("কোর্স টাইপ আপডেট করতে সমস্যা হয়েছে");
        console.error(error);
      } else {
        toast.success("কোর্স টাইপ আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    } else {
      const { error } = await supabase.from("course_types").insert(typeData);

      if (error) {
        toast.error("কোর্স টাইপ তৈরি করতে সমস্যা হয়েছে");
        console.error(error);
      } else {
        toast.success("কোর্স টাইপ তৈরি হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchData();
      }
    }

    setSaving(false);
  };

  const deleteType = async (id: string) => {
    if (!confirm("আপনি কি নিশ্চিত এই কোর্স টাইপ মুছতে চান?")) return;

    const { error } = await supabase.from("course_types").delete().eq("id", id);

    if (error) {
      toast.error("কোর্স টাইপ মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("কোর্স টাইপ মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  const toggleActive = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("course_types")
      .update({ is_active: !currentStatus })
      .eq("id", id);

    if (error) {
      toast.error("স্ট্যাটাস পরিবর্তন করতে সমস্যা হয়েছে");
    } else {
      fetchData();
    }
  };

  return (
    <AdminLayout title="কোর্স টাইপ ম্যানেজমেন্ট" description="কোর্স ক্যাটাগরি তৈরি ও পরিচালনা করুন">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">মোট {courseTypes.length} টি কোর্স টাইপ</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              নতুন টাইপ
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingType ? "কোর্স টাইপ সম্পাদনা" : "নতুন কোর্স টাইপ তৈরি"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>টাইপের নাম *</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="একাডেমিক"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>স্লাগ (URL)</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="academic"
                />
              </div>

              <div className="space-y-2">
                <Label>বিবরণ</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="এই টাইপের কোর্সগুলোর বিবরণ..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>প্রদর্শন ক্রম</Label>
                <Input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  placeholder="0"
                />
                <p className="text-xs text-muted-foreground">
                  কম সংখ্যা = আগে দেখাবে (0 = সবার আগে)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <Label>সক্রিয় টাইপ</Label>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  বাতিল
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : editingType ? "আপডেট করুন" : "তৈরি করুন"}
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
      ) : courseTypes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Layers className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">কোনো কোর্স টাইপ নেই</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">ক্রম</TableHead>
                  <TableHead>টাইপ</TableHead>
                  <TableHead>স্লাগ</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courseTypes.map((type) => (
                  <TableRow key={type.id}>
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <GripVertical className="w-4 h-4" />
                        {type.display_order}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{type.name}</p>
                        {type.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {type.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{type.slug}</Badge>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={type.is_active}
                        onCheckedChange={() => toggleActive(type.id, type.is_active)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(type)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteType(type.id)}>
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

export default AdminCourseTypes;
