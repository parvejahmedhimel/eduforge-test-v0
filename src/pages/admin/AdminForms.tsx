import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useForms, useUpdateForm, useDeleteForm } from "@/hooks/useForms";
import { Plus, ExternalLink, Edit, Trash2, FileText, Eye } from "lucide-react";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

const AdminForms = () => {
  const navigate = useNavigate();
  const { data: forms, isLoading } = useForms();
  const updateForm = useUpdateForm();
  const deleteForm = useDeleteForm();

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      await updateForm.mutateAsync({ id, is_active: isActive });
      toast.success(isActive ? "ফর্ম সক্রিয় করা হয়েছে" : "ফর্ম নিষ্ক্রিয় করা হয়েছে");
    } catch {
      toast.error("ত্রুটি হয়েছে");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("এই ফর্মটি মুছে ফেলতে চান? সব রেসপন্সও মুছে যাবে।")) return;
    try {
      await deleteForm.mutateAsync(id);
      toast.success("ফর্ম মুছে ফেলা হয়েছে");
    } catch {
      toast.error("ত্রুটি হয়েছে");
    }
  };

  return (
    <AdminLayout title="ফর্ম ম্যানেজমেন্ট" description="কাস্টম ফর্ম তৈরি ও পরিচালনা করুন">
      <div className="space-y-6">
        <div className="flex justify-end">
          <Button onClick={() => navigate("/admin/forms/new")}>
            <Plus className="h-4 w-4 mr-2" />
            নতুন ফর্ম
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>সব ফর্ম</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
              </div>
            ) : !forms?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                কোনো ফর্ম নেই। উপরের বাটনে ক্লিক করে নতুন ফর্ম তৈরি করুন।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>শিরোনাম</TableHead>
                      <TableHead>স্ট্যাটাস</TableHead>
                      <TableHead>টাইপ</TableHead>
                      <TableHead>ফিল্ড</TableHead>
                      <TableHead>রেসপন্স</TableHead>
                      <TableHead>তৈরির তারিখ</TableHead>
                      <TableHead className="text-right">অ্যাকশন</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {forms.map((form) => (
                      <TableRow key={form.id}>
                        <TableCell className="font-medium">{form.title}</TableCell>
                        <TableCell>
                          <Switch
                            checked={form.is_active ?? true}
                            onCheckedChange={(checked) => handleToggleActive(form.id, checked)}
                          />
                        </TableCell>
                        <TableCell>
                          <Badge variant={form.is_private ? "secondary" : "outline"}>
                            {form.is_private ? "প্রাইভেট" : "পাবলিক"}
                          </Badge>
                        </TableCell>
                        <TableCell>{form.form_fields[0]?.count || 0}</TableCell>
                        <TableCell>{form.form_responses[0]?.count || 0}</TableCell>
                        <TableCell>
                          {form.created_at &&
                            format(new Date(form.created_at), "dd MMM yyyy", { locale: bn })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" asChild>
                              <a
                                href={`/forms/${form.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/admin/forms/${form.slug}/responses`)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/admin/forms/${form.slug}`)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(form.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminForms;
