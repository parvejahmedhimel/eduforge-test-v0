import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFormBySlug, useSaveFormFields, FormField as FormFieldType } from "@/hooks/useForms";
import { FieldTypeSelector } from "@/components/forms/FieldTypeSelector";
import { ArrowLeft, Plus, Trash2, GripVertical, Save, Eye } from "lucide-react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";

interface LocalField {
  id: string;
  label: string;
  field_type: string;
  placeholder: string;
  is_required: boolean;
  options: string[];
  display_order: number;
  isNew?: boolean;
}

const AdminFormBuilder = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const isNewForm = slug === "new";

  const { data: existingForm, isLoading } = useFormBySlug(isNewForm ? "" : slug || "");
  const saveFields = useSaveFormFields();

  const [form, setForm] = useState({
    title: "",
    slug: "",
    description: "",
    is_active: true,
    is_private: false,
  });

  const [fields, setFields] = useState<LocalField[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existingForm && !isNewForm) {
      setForm({
        title: existingForm.title,
        slug: existingForm.slug,
        description: existingForm.description || "",
        is_active: existingForm.is_active ?? true,
        is_private: existingForm.is_private ?? false,
      });

      if (existingForm.form_fields) {
        setFields(
          existingForm.form_fields.map((f) => ({
            id: f.id,
            label: f.label,
            field_type: f.field_type,
            placeholder: f.placeholder || "",
            is_required: f.is_required ?? false,
            options: Array.isArray(f.options) ? (f.options as string[]) : [],
            display_order: f.display_order ?? 0,
          }))
        );
      }
    }
  }, [existingForm, isNewForm]);

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .substring(0, 50);
  };

  const addField = () => {
    const newField: LocalField = {
      id: `new-${Date.now()}`,
      label: "",
      field_type: "text",
      placeholder: "",
      is_required: false,
      options: [],
      display_order: fields.length,
      isNew: true,
    };
    setFields([...fields, newField]);
  };

  const updateField = (index: number, updates: Partial<LocalField>) => {
    const updated = [...fields];
    updated[index] = { ...updated[index], ...updates };
    setFields(updated);
  };

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const items = Array.from(fields);
    const [reordered] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reordered);
    setFields(items.map((f, i) => ({ ...f, display_order: i })));
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error("ফর্মের শিরোনাম দিন");
      return;
    }

    if (!form.slug.trim()) {
      toast.error("ফর্মের slug দিন");
      return;
    }

    setSaving(true);
    
    // Debug logging
    console.log("[FormBuilder] handleSave called", {
      slug,
      isNewForm,
      existingFormId: existingForm?.id,
      formData: form,
    });

    try {
      // Get current user first
      const { data: userData, error: authError } = await supabase.auth.getUser();
      
      if (authError) {
        console.error("[FormBuilder] Auth error:", authError);
        throw new Error("লগইন সমস্যা: " + authError.message);
      }
      
      const currentUserId = userData.user?.id;
      if (!currentUserId) {
        throw new Error("লগইন করা নেই—দয়া করে আবার লগইন করে চেষ্টা করুন");
      }

      console.log("[FormBuilder] User authenticated:", currentUserId);

      let formId: string;

      if (isNewForm) {
        // Create new form
        const newFormId = crypto.randomUUID();
        console.log("[FormBuilder] Creating new form with ID:", newFormId);

        const { error: insertError } = await supabase.from("forms").insert({
          id: newFormId,
          title: form.title,
          slug: form.slug,
          description: form.description || null,
          is_active: form.is_active,
          is_private: form.is_private,
          created_by: currentUserId,
        });

        if (insertError) {
          console.error("[FormBuilder] Insert error:", insertError);
          throw insertError;
        }
        
        console.log("[FormBuilder] Form created successfully");
        formId = newFormId;
      } else {
        // Update existing form
        if (!existingForm?.id) {
          console.error("[FormBuilder] No existing form found for editing");
          throw new Error("ফর্মটি পাওয়া যায়নি অথবা আপনার অনুমতি নেই");
        }

        console.log("[FormBuilder] Updating form:", existingForm.id);

        const { error: updateError } = await supabase
          .from("forms")
          .update({
            title: form.title,
            slug: form.slug,
            description: form.description || null,
            is_active: form.is_active,
            is_private: form.is_private,
          })
          .eq("id", existingForm.id);

        if (updateError) {
          console.error("[FormBuilder] Update error:", updateError);
          throw updateError;
        }
        
        formId = existingForm.id;
      }

      // Save fields
      console.log("[FormBuilder] Saving fields for form:", formId);
      await saveFields.mutateAsync({
        formId: formId,
        fields: fields.map((f, i) => ({
          id: f.isNew ? undefined : f.id,
          label: f.label,
          field_type: f.field_type,
          placeholder: f.placeholder || null,
          is_required: f.is_required,
          options: f.options.length > 0 ? f.options : null,
          display_order: i,
        })),
      });

      toast.success(isNewForm ? "ফর্ম তৈরি হয়েছে" : "ফর্ম আপডেট হয়েছে");
      
      if (isNewForm) {
        navigate(`/admin/forms/${form.slug}`);
      }
    } catch (error: any) {
      console.error("[FormBuilder] Save error:", error);
      const message = String(error?.message || "ত্রুটি হয়েছে");

      // Friendlier messages for common DB errors
      if (message.toLowerCase().includes("duplicate") && message.toLowerCase().includes("slug")) {
        toast.error("এই slug ইতিমধ্যে আছে—অন্য একটি slug দিন");
      } else if (message.toLowerCase().includes("row-level security") || message.toLowerCase().includes("rls")) {
        toast.error("আপনার এই কাজটি করার অনুমতি নেই (RLS Policy)");
      } else if (message.toLowerCase().includes("violates")) {
        toast.error("ডাটাবেস এরর: " + message);
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (isLoading && !isNewForm) {
    return (
      <AdminLayout title="ফর্ম বিল্ডার">
        <div className="flex justify-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title={isNewForm ? "নতুন ফর্ম তৈরি করুন" : "ফর্ম সম্পাদনা"}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate("/admin/forms")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            ফিরে যান
          </Button>
          <div className="flex gap-2">
            {!isNewForm && (
              <Button variant="outline" asChild>
                <a href={`/forms/${form.slug}`} target="_blank" rel="noopener noreferrer">
                  <Eye className="h-4 w-4 mr-2" />
                  প্রিভিউ
                </a>
              </Button>
            )}
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
            </Button>
          </div>
        </div>

        {/* Form Settings */}
        <Card>
          <CardHeader>
            <CardTitle>ফর্ম সেটিংস</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>শিরোনাম *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => {
                    setForm({ ...form, title: e.target.value });
                    if (isNewForm) {
                      setForm((f) => ({ ...f, slug: generateSlug(e.target.value) }));
                    }
                  }}
                  placeholder="ফর্মের শিরোনাম"
                />
              </div>
              <div className="space-y-2">
                <Label>Slug *</Label>
                <Input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="form-slug"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>বিবরণ</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="ফর্মের বিবরণ (ঐচ্ছিক)"
                rows={3}
              />
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(checked) => setForm({ ...form, is_active: checked })}
                />
                <Label>সক্রিয়</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={form.is_private}
                  onCheckedChange={(checked) => setForm({ ...form, is_private: checked })}
                />
                <Label>প্রাইভেট (লগইন প্রয়োজন)</Label>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Form Fields */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>ফর্ম ফিল্ড</CardTitle>
            <Button onClick={addField} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              ফিল্ড যোগ করুন
            </Button>
          </CardHeader>
          <CardContent>
            {fields.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                কোনো ফিল্ড নেই। উপরের বাটনে ক্লিক করে ফিল্ড যোগ করুন।
              </div>
            ) : (
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="fields">
                  {(provided) => (
                    <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                      {fields.map((field, index) => (
                        <Draggable key={field.id} draggableId={field.id} index={index}>
                          {(provided) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className="border rounded-lg p-4 bg-card"
                            >
                              <div className="flex items-start gap-4">
                                <div {...provided.dragHandleProps} className="pt-2 cursor-grab">
                                  <GripVertical className="h-5 w-5 text-muted-foreground" />
                                </div>
                                <div className="flex-1 space-y-4">
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="space-y-2">
                                      <Label>লেবেল *</Label>
                                      <Input
                                        value={field.label}
                                        onChange={(e) => updateField(index, { label: e.target.value })}
                                        placeholder="ফিল্ড লেবেল"
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>টাইপ</Label>
                                      <FieldTypeSelector
                                        value={field.field_type}
                                        onChange={(type) => updateField(index, { field_type: type })}
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>প্লেসহোল্ডার</Label>
                                      <Input
                                        value={field.placeholder}
                                        onChange={(e) => updateField(index, { placeholder: e.target.value })}
                                        placeholder="প্লেসহোল্ডার টেক্সট"
                                      />
                                    </div>
                                  </div>

                                  {["select", "radio", "checkbox"].includes(field.field_type) && (
                                    <div className="space-y-2">
                                      <Label>অপশন (কমা বা নতুন লাইনে আলাদা করুন)</Label>
                                      <Textarea
                                        value={field.options.join("\n")}
                                        onChange={(e) => {
                                          const value = e.target.value;
                                          // Split by newline or comma, trim each, filter empty
                                          const options = value
                                            .split(/[\n,]/)
                                            .map((o) => o.trim())
                                            .filter((o) => o.length > 0);
                                          updateField(index, { options });
                                        }}
                                        placeholder="অপশন ১, অপশন ২, অপশন ৩&#10;অথবা প্রতি লাইনে একটি"
                                        rows={3}
                                      />
                                    </div>
                                  )}

                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={field.is_required}
                                      onCheckedChange={(checked) => updateField(index, { is_required: checked })}
                                    />
                                    <Label>আবশ্যক</Label>
                                  </div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => removeField(index)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminFormBuilder;
