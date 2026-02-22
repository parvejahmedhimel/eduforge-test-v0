import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { useFormBySlug, useFormResponses, useDeleteFormResponse } from "@/hooks/useForms";
import { exportResponseToPdf, exportResponsesToCsv, exportAllResponsesToPdf } from "@/lib/formExport";
import { 
  ArrowLeft, 
  Download, 
  Eye, 
  Trash2, 
  FileText, 
  FileSpreadsheet, 
  Users, 
  Calendar, 
  Clock,
  Inbox,
  ExternalLink,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { bn } from "date-fns/locale";

const AdminFormResponses = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: form, isLoading: formLoading } = useFormBySlug(slug || "");
  const { data: responses, isLoading: responsesLoading } = useFormResponses(form?.id || "");
  const deleteResponse = useDeleteFormResponse();

  const [selectedResponse, setSelectedResponse] = useState<any>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  const handleDelete = async (responseId: string) => {
    if (!confirm("এই রেসপন্স মুছে ফেলতে চান?")) return;
    try {
      await deleteResponse.mutateAsync(responseId);
      toast.success("রেসপন্স মুছে ফেলা হয়েছে");
    } catch {
      toast.error("ত্রুটি হয়েছে");
    }
  };

  const handleViewResponse = (response: any) => {
    setSelectedResponse(response);
    setViewDialogOpen(true);
  };

  const handleExportPdf = (response: any) => {
    if (!form) return;
    exportResponseToPdf(form, response);
    toast.success("PDF ডাউনলোড হচ্ছে");
  };

  const handleExportAllPdf = () => {
    if (!form || !responses) return;
    exportAllResponsesToPdf(form, responses);
    toast.success("PDF ডাউনলোড হচ্ছে");
  };

  const handleExportCsv = () => {
    if (!form || !responses) return;
    exportResponsesToCsv(form, responses);
    toast.success("CSV ডাউনলোড হচ্ছে");
  };

  const isLoading = formLoading || responsesLoading;

  // Calculate stats
  const totalResponses = responses?.length || 0;
  const latestResponse = responses?.[0];
  const todayResponses = responses?.filter(r => {
    const submittedDate = new Date(r.submitted_at!);
    const today = new Date();
    return submittedDate.toDateString() === today.toDateString();
  }).length || 0;

  if (isLoading) {
    return (
      <AdminLayout title="ফর্ম রেসপন্স">
        <div className="flex justify-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </AdminLayout>
    );
  }

  if (!form) {
    return (
      <AdminLayout title="ফর্ম পাওয়া যায়নি">
        <div className="flex flex-col items-center justify-center py-16 space-y-4">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold">ফর্ম পাওয়া যায়নি</h2>
          <p className="text-muted-foreground text-center max-w-md">
            এই ফর্মটি মুছে ফেলা হয়েছে অথবা আপনার দেখার অনুমতি নেই।
          </p>
          <Button onClick={() => navigate("/admin/forms")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            ফর্ম লিস্টে যান
          </Button>
        </div>
      </AdminLayout>
    );
  }

  const fields = form.form_fields || [];

  return (
    <AdminLayout title={`${form.title}`} description="ফর্ম রেসপন্স দেখুন ও ম্যানেজ করুন">
      <div className="space-y-6">
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <Button variant="ghost" onClick={() => navigate("/admin/forms")} className="group">
            <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" />
            ফিরে যান
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/forms/${form.slug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-2" />
                ফর্ম দেখুন
              </a>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExportCsv} 
              disabled={!totalResponses}
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              CSV
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExportAllPdf} 
              disabled={!totalResponses}
            >
              <FileText className="h-4 w-4 mr-2" />
              সব PDF
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalResponses}</p>
                  <p className="text-xs text-muted-foreground">মোট রেসপন্স</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-emerald-500/5 to-emerald-500/10 border-emerald-500/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{todayResponses}</p>
                  <p className="text-xs text-muted-foreground">আজকের রেসপন্স</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-500/5 to-amber-500/10 border-amber-500/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-sm font-medium truncate">
                    {latestResponse 
                      ? formatDistanceToNow(new Date(latestResponse.submitted_at!), { addSuffix: true, locale: bn })
                      : "—"
                    }
                  </p>
                  <p className="text-xs text-muted-foreground">সর্বশেষ রেসপন্স</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Form Info */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">{form.title}</CardTitle>
                {form.description && (
                  <CardDescription className="mt-1">{form.description}</CardDescription>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={form.is_private ? "secondary" : "outline"}>
                  {form.is_private ? "🔒 প্রাইভেট" : "🌐 পাবলিক"}
                </Badge>
                <Badge variant={form.is_active ? "default" : "secondary"}>
                  {form.is_active ? "✓ সক্রিয়" : "✕ নিষ্ক্রিয়"}
                </Badge>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Responses Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Inbox className="w-5 h-5" />
              রেসপন্স তালিকা
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!totalResponses ? (
              <div className="flex flex-col items-center justify-center py-16 space-y-4">
                <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                  <Inbox className="w-10 h-10 text-muted-foreground" />
                </div>
                <div className="text-center space-y-2">
                  <h3 className="font-semibold text-lg">কোনো রেসপন্স নেই</h3>
                  <p className="text-muted-foreground max-w-sm">
                    এখনো কেউ এই ফর্মে রেসপন্স দেয়নি। ফর্মের লিংক শেয়ার করুন রেসপন্স পেতে।
                  </p>
                </div>
                <Button variant="outline" asChild>
                  <a href={`/forms/${form.slug}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    ফর্ম লিংক কপি করুন
                  </a>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-12 font-semibold">#</TableHead>
                      <TableHead className="font-semibold">জমা দেওয়ার সময়</TableHead>
                      {fields.slice(0, 3).map((field) => (
                        <TableHead key={field.id} className="max-w-[180px] font-semibold">
                          <span className="truncate block">{field.label}</span>
                        </TableHead>
                      ))}
                      {fields.length > 3 && (
                        <TableHead className="font-semibold text-center">
                          +{fields.length - 3} আরো
                        </TableHead>
                      )}
                      <TableHead className="text-right font-semibold">অ্যাকশন</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {responses.map((response, index) => {
                      const data = response.response_data as Record<string, any>;
                      return (
                        <TableRow 
                          key={response.id} 
                          className="hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => handleViewResponse(response)}
                        >
                          <TableCell className="font-medium text-muted-foreground">
                            {index + 1}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-0.5">
                              <p className="font-medium text-sm">
                                {format(new Date(response.submitted_at!), "dd MMM yyyy", { locale: bn })}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(response.submitted_at!), "hh:mm a", { locale: bn })}
                              </p>
                            </div>
                          </TableCell>
                          {fields.slice(0, 3).map((field) => (
                            <TableCell key={field.id} className="max-w-[180px]">
                              <span className="truncate block text-sm">
                                {Array.isArray(data[field.id])
                                  ? data[field.id].join(", ")
                                  : data[field.id] || <span className="text-muted-foreground">—</span>}
                              </span>
                            </TableCell>
                          ))}
                          {fields.length > 3 && (
                            <TableCell className="text-center">
                              <Badge variant="secondary" className="text-xs">
                                বিস্তারিত দেখুন
                              </Badge>
                            </TableCell>
                          )}
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleViewResponse(response)}
                                title="বিস্তারিত দেখুন"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleExportPdf(response)}
                                title="PDF ডাউনলোড"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleDelete(response.id)}
                                title="মুছে ফেলুন"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* View Response Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              রেসপন্স বিস্তারিত
            </DialogTitle>
            {selectedResponse && (
              <DialogDescription>
                জমা দেওয়ার সময়:{" "}
                {format(new Date(selectedResponse.submitted_at), "dd MMMM yyyy, hh:mm a", { locale: bn })}
              </DialogDescription>
            )}
          </DialogHeader>
          
          <Separator />
          
          <ScrollArea className="max-h-[60vh]">
            {selectedResponse && (
              <div className="p-6 space-y-4">
                {fields.map((field, index) => {
                  const value = (selectedResponse.response_data as Record<string, any>)[field.id];
                  const displayValue = Array.isArray(value) ? value.join(", ") : value;
                  
                  return (
                    <div 
                      key={field.id} 
                      className="p-4 rounded-lg bg-muted/50 border space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">
                          {index + 1}
                        </span>
                        <p className="font-medium text-sm">{field.label}</p>
                        {field.is_required && (
                          <Badge variant="outline" className="text-xs h-5">আবশ্যক</Badge>
                        )}
                      </div>
                      <p className="text-foreground pl-8">
                        {displayValue || <span className="text-muted-foreground italic">উত্তর দেওয়া হয়নি</span>}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
          
          <Separator />
          
          <div className="p-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
              বন্ধ করুন
            </Button>
            {selectedResponse && (
              <Button onClick={() => handleExportPdf(selectedResponse)}>
                <Download className="h-4 w-4 mr-2" />
                PDF ডাউনলোড
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminFormResponses;
