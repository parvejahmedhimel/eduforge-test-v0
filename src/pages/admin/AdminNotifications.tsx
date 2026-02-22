import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { useNavigate } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Send, History, Users, ExternalLink, Pencil, Trash2 } from "lucide-react";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

interface Notification {
  id: string;
  title: string;
  message: string;
  url: string | null;
  sent_at: string;
  recipients_count: number;
  status: string;
}

const AdminNotifications = () => {
  const { user, loading: authLoading, isAdmin, isModerator } = useAuth();
  const { hasPermission, loading: permissionsLoading } = useRolePermissions();
  const navigate = useNavigate();
  
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [sending, setSending] = useState(false);
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [subscribersCount, setSubscribersCount] = useState(0);
  const [loadingHistory, setLoadingHistory] = useState(true);
  
  // Edit dialog state
  const [editingNotification, setEditingNotification] = useState<Notification | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading || permissionsLoading) return;
    
    if (!user) {
      navigate("/login");
      return;
    }
    
    const canAccess = isAdmin || (isModerator && hasPermission("view_notifications"));
    if (!canAccess) {
      navigate("/dashboard");
    }
  }, [user, authLoading, permissionsLoading, isAdmin, isModerator, hasPermission, navigate]);

  useEffect(() => {
    fetchNotifications();
    fetchSubscribersCount();
  }, []);

  const fetchNotifications = async () => {
    setLoadingHistory(true);
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("sent_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      setNotifications(data);
    }
    setLoadingHistory(false);
  };

  const fetchSubscribersCount = async () => {
    const { count } = await supabase
      .from("push_subscriptions")
      .select("*", { count: "exact", head: true });
    
    setSubscribersCount(count || 0);
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim() || !message.trim()) {
      toast.error("শিরোনাম এবং বার্তা আবশ্যক");
      return;
    }

    setSending(true);
    try {
      // Get all users with their names to send personalized in-app notifications
      const { data: allProfiles } = await supabase
        .from("profiles")
        .select("user_id, full_name");

      if (allProfiles && allProfiles.length > 0) {
        // Create personalized in-app notifications for all users
        const inAppNotifications = allProfiles.map(profile => {
          const userName = profile.full_name || "ব্যবহারকারী";
          const personalizedMessage = `${userName}, ${message}`;
          return {
            user_id: profile.user_id,
            title: title,
            message: personalizedMessage,
            url: url || null,
          };
        });

        await supabase.from("user_notifications").insert(inAppNotifications);
      }

      // Save to notifications history
      await supabase.from("notifications").insert({
        title,
        message,
        url: url || null,
        sent_by: user?.id,
        recipients_count: allProfiles?.length || 0,
        status: "sent",
      });

      toast.success(`ইন-অ্যাপ নোটিফিকেশন পাঠানো হয়েছে (${allProfiles?.length || 0} জনকে)`);
      setTitle("");
      setMessage("");
      setUrl("");
      fetchNotifications();
    } catch (error) {
      console.error("Error:", error);
      toast.error("নোটিফিকেশন পাঠাতে ব্যর্থ");
    } finally {
      setSending(false);
    }
  };

  // Edit notification
  const handleEditClick = (notif: Notification) => {
    setEditingNotification(notif);
    setEditTitle(notif.title);
    setEditMessage(notif.message);
    setEditUrl(notif.url || "");
  };

  const handleSaveEdit = async () => {
    if (!editingNotification) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from("notifications")
        .update({
          title: editTitle,
          message: editMessage,
          url: editUrl || null,
        })
        .eq("id", editingNotification.id);

      if (error) throw error;

      toast.success("নোটিফিকেশন আপডেট হয়েছে");
      setEditingNotification(null);
      fetchNotifications();
    } catch (error) {
      console.error("Error:", error);
      toast.error("আপডেট করতে ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  // Delete notification
  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("নোটিফিকেশন মুছে ফেলা হয়েছে");
      fetchNotifications();
    } catch (error) {
      console.error("Error:", error);
      toast.error("মুছতে ব্যর্থ");
    }
  };

  if (authLoading || permissionsLoading) {
    return (
      <AdminLayout title="পুশ নোটিফিকেশন" description="সকল ব্যবহারকারীকে নোটিফিকেশন পাঠান">
        <div className="flex justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="পুশ নোটিফিকেশন" description="সকল ব্যবহারকারীকে নোটিফিকেশন পাঠান">
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{subscribersCount}</p>
                  <p className="text-sm text-muted-foreground">সাবস্ক্রাইবার</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-accent">
                  <Send className="w-6 h-6 text-accent-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{notifications.length}</p>
                  <p className="text-sm text-muted-foreground">পাঠানো নোটিফিকেশন</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Send Notification Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="w-5 h-5" />
              নতুন নোটিফিকেশন পাঠান
            </CardTitle>
            <CardDescription>
              সকল সাবস্ক্রাইবারকে তাৎক্ষণিক নোটিফিকেশন পাঠান
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSendNotification} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">শিরোনাম *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="নোটিফিকেশনের শিরোনাম"
                  maxLength={100}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="message">বার্তা *</Label>
                <Textarea
                  id="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="নোটিফিকেশনের বার্তা লিখুন"
                  rows={3}
                  maxLength={500}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="url">ক্লিক URL (ঐচ্ছিক)</Label>
                <Input
                  id="url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/page"
                />
              </div>
              
              <Button type="submit" disabled={sending} className="w-full md:w-auto">
                {sending ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    পাঠানো হচ্ছে...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    নোটিফিকেশন পাঠান
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Notification History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="w-5 h-5" />
              নোটিফিকেশন হিস্ট্রি
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingHistory ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : notifications.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                কোনো নোটিফিকেশন পাঠানো হয়নি
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>শিরোনাম</TableHead>
                      <TableHead className="hidden md:table-cell">বার্তা</TableHead>
                      <TableHead>সময়</TableHead>
                      <TableHead className="hidden sm:table-cell">প্রাপক</TableHead>
                      <TableHead>স্ট্যাটাস</TableHead>
                      <TableHead className="text-right">অ্যাকশন</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {notifications.map((notif) => (
                      <TableRow key={notif.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span className="line-clamp-1">{notif.title}</span>
                            {notif.url && (
                              <a href={notif.url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="w-3 h-3 text-muted-foreground" />
                              </a>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs truncate hidden md:table-cell">{notif.message}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {format(new Date(notif.sent_at), "dd MMM yyyy", { locale: bn })}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">{notif.recipients_count}</TableCell>
                        <TableCell>
                          <Badge variant={notif.status === 'sent' ? 'default' : 'destructive'}>
                            {notif.status === 'sent' ? 'পাঠানো' : 'ব্যর্থ'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditClick(notif)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>নোটিফিকেশন মুছে ফেলুন?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    এই নোটিফিকেশন হিস্ট্রি থেকে স্থায়ীভাবে মুছে ফেলা হবে।
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>বাতিল</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDelete(notif.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    মুছে ফেলুন
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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

      {/* Edit Dialog */}
      <Dialog open={!!editingNotification} onOpenChange={(open) => !open && setEditingNotification(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>নোটিফিকেশন সম্পাদনা</DialogTitle>
            <DialogDescription>
              নোটিফিকেশন হিস্ট্রি আপডেট করুন
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">শিরোনাম</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-message">বার্তা</Label>
              <Textarea
                id="edit-message"
                value={editMessage}
                onChange={(e) => setEditMessage(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-url">URL (ঐচ্ছিক)</Label>
              <Input
                id="edit-url"
                type="url"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingNotification(null)}>
              বাতিল
            </Button>
            <Button onClick={handleSaveEdit} disabled={saving}>
              {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminNotifications;
