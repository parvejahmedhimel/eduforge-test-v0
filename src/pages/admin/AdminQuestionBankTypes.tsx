import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GripVertical, Library, GraduationCap, Building2, BookOpen, Target, FileText } from "lucide-react";

interface QuestionBankType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  display_order: number;
  is_active: boolean;
}

const ICON_OPTIONS = [
  { value: "book", label: "Book", icon: BookOpen },
  { value: "graduation-cap", label: "Graduation Cap", icon: GraduationCap },
  { value: "building-2", label: "Building", icon: Building2 },
  { value: "target", label: "Target", icon: Target },
  { value: "library", label: "Library", icon: Library },
  { value: "file-text", label: "File", icon: FileText },
];

const getIconComponent = (iconName: string) => {
  const found = ICON_OPTIONS.find((opt) => opt.value === iconName);
  return found?.icon || BookOpen;
};

const AdminQuestionBankTypes = () => {
  const [types, setTypes] = useState<QuestionBankType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<QuestionBankType | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("book");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    fetchTypes();
  }, []);

  const fetchTypes = async () => {
    const { data, error } = await supabase
      .from("question_bank_types")
      .select("*")
      .order("display_order");

    if (error) {
      console.error("Error fetching types:", error);
      toast.error("লোড করতে সমস্যা হয়েছে");
    } else {
      setTypes(data || []);
    }
    setLoading(false);
  };

  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09FF\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .trim();
  };

  const resetForm = () => {
    setName("");
    setSlug("");
    setDescription("");
    setIcon("book");
    setIsActive(true);
    setEditingType(null);
  };

  const openEditDialog = (type: QuestionBankType) => {
    setEditingType(type);
    setName(type.name);
    setSlug(type.slug);
    setDescription(type.description || "");
    setIcon(type.icon || "book");
    setIsActive(type.is_active);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("নাম লিখুন");
      return;
    }
    if (!slug.trim()) {
      toast.error("Slug লিখুন");
      return;
    }

    setSaving(true);

    const typeData = {
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim() || null,
      icon,
      is_active: isActive,
    };

    if (editingType) {
      const { error } = await supabase
        .from("question_bank_types")
        .update(typeData)
        .eq("id", editingType.id);

      if (error) {
        toast.error("আপডেট করতে সমস্যা হয়েছে");
      } else {
        toast.success("আপডেট হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchTypes();
      }
    } else {
      const maxOrder = types.length > 0 ? Math.max(...types.map((t) => t.display_order)) : 0;
      const { error } = await supabase
        .from("question_bank_types")
        .insert({ ...typeData, display_order: maxOrder + 1 });

      if (error) {
        if (error.code === "23505") {
          toast.error("এই Slug আগে থেকেই আছে");
        } else {
          toast.error("তৈরি করতে সমস্যা হয়েছে");
        }
      } else {
        toast.success("Question Bank Type তৈরি হয়েছে");
        setDialogOpen(false);
        resetForm();
        fetchTypes();
      }
    }

    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("এই Question Bank Type মুছতে চান? এর সাথে সংযুক্ত প্রশ্নগুলো থেকে এই type সরে যাবে।")) return;

    const { error } = await supabase.from("question_bank_types").delete().eq("id", id);

    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("মুছে ফেলা হয়েছে");
      fetchTypes();
    }
  };

  const toggleActive = async (type: QuestionBankType) => {
    const { error } = await supabase
      .from("question_bank_types")
      .update({ is_active: !type.is_active })
      .eq("id", type.id);

    if (error) {
      toast.error("আপডেট করতে সমস্যা হয়েছে");
    } else {
      fetchTypes();
    }
  };

  const moveType = async (index: number, direction: "up" | "down") => {
    if (
      (direction === "up" && index === 0) ||
      (direction === "down" && index === types.length - 1)
    ) return;

    const newIndex = direction === "up" ? index - 1 : index + 1;
    const updates = [
      { id: types[index].id, display_order: types[newIndex].display_order },
      { id: types[newIndex].id, display_order: types[index].display_order },
    ];

    for (const update of updates) {
      await supabase
        .from("question_bank_types")
        .update({ display_order: update.display_order })
        .eq("id", update.id);
    }

    fetchTypes();
  };

  if (loading) {
    return (
      <AdminLayout title="Question Bank Types" description="বিভিন্ন ধরনের প্রশ্ন ব্যাংক পরিচালনা করুন">
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Question Bank Types" description="বিভিন্ন ধরনের প্রশ্ন ব্যাংক পরিচালনা করুন">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">
              মোট {types.length}টি Question Bank Type
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-primary">
                <Plus className="w-4 h-4 mr-2" />
                নতুন Type
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingType ? "Type এডিট করুন" : "নতুন Question Bank Type"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>নাম *</Label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!editingType) {
                        setSlug(generateSlug(e.target.value));
                      }
                    }}
                    placeholder="যেমন: HSC Level"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Slug (URL) *</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(generateSlug(e.target.value))}
                    placeholder="hsc-level"
                  />
                  <p className="text-xs text-muted-foreground">
                    URL: /question-bank/{slug || "slug"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>বর্ণনা</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="এই প্রশ্ন ব্যাংক সম্পর্কে সংক্ষেপে..."
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <Label>আইকন</Label>
                  <Select value={icon} onValueChange={setIcon}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ICON_OPTIONS.map((opt) => {
                        const IconComp = opt.icon;
                        return (
                          <SelectItem key={opt.value} value={opt.value}>
                            <div className="flex items-center gap-2">
                              <IconComp className="w-4 h-4" />
                              {opt.label}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                  <Label>সক্রিয়</Label>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>
                    বাতিল
                  </Button>
                  <Button onClick={handleSave} disabled={saving} className="bg-gradient-primary">
                    {saving ? <LoadingSpinner size="sm" /> : editingType ? "আপডেট" : "তৈরি করুন"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Types List */}
        {types.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Library className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">কোনো Question Bank Type নেই</p>
              <p className="text-sm text-muted-foreground mt-1">নতুন Type তৈরি করুন</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {types.map((type, index) => {
              const IconComp = getIconComponent(type.icon);
              return (
                <Card key={type.id} className={!type.is_active ? "opacity-60" : ""}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      {/* Drag Handle & Order Controls */}
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => moveType(index, "up")}
                          disabled={index === 0}
                          className="p-1 hover:bg-muted rounded disabled:opacity-30"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                          </svg>
                        </button>
                        <button
                          onClick={() => moveType(index, "down")}
                          disabled={index === types.length - 1}
                          className="p-1 hover:bg-muted rounded disabled:opacity-30"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                      </div>

                      {/* Icon */}
                      <div className="w-12 h-12 rounded-xl bg-gradient-primary/10 flex items-center justify-center shrink-0">
                        <IconComp className="w-6 h-6 text-primary" />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{type.name}</h3>
                          <Badge variant={type.is_active ? "default" : "secondary"}>
                            {type.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">/question-bank/{type.slug}</p>
                        {type.description && (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{type.description}</p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={type.is_active}
                          onCheckedChange={() => toggleActive(type)}
                        />
                        <Button size="sm" variant="ghost" onClick={() => openEditDialog(type)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(type.id)} className="hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Info */}
        <Card className="border-dashed">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              💡 <strong>টিপস:</strong> Question Bank Type তৈরি করলে এটি Navigation এ দেখাবে। 
              শিক্ষার্থীরা শুধু সেই Type এর প্রশ্ন দেখতে পাবে যেগুলো তাদের কেনা কোর্সে অ্যাক্সেস আছে।
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminQuestionBankTypes;
