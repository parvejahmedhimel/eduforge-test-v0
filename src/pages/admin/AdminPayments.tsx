import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { CheckCircle, XCircle, Clock, Search, Eye, CreditCard } from "lucide-react";

interface Payment {
  id: string;
  amount: number;
  payment_method: string;
  transaction_id: string;
  sender_number: string;
  status: string;
  rejection_reason: string | null;
  created_at: string;
  user_id: string;
  course_id: string;
  user_profile: { full_name: string | null; unicode_id: string; email: string | null } | null;
  course: { name: string } | null;
}

const AdminPayments = () => {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [approvalFeedback, setApprovalFeedback] = useState("");
  const [processing, setProcessing] = useState(false);

  const fetchPayments = async () => {
    // Fetch payments first
    const { data: paymentsData, error: paymentsError } = await supabase
      .from("payments")
      .select("*")
      .order("created_at", { ascending: false });

    if (paymentsError) {
      console.error("Error fetching payments:", paymentsError);
      setLoading(false);
      return;
    }

    if (!paymentsData || paymentsData.length === 0) {
      setPayments([]);
      setLoading(false);
      return;
    }

    // Get unique user_ids and course_ids
    const userIds = [...new Set(paymentsData.map(p => p.user_id))];
    const courseIds = [...new Set(paymentsData.map(p => p.course_id))];

    // Fetch profiles and courses separately
    const [profilesRes, coursesRes] = await Promise.all([
      supabase.from("profiles").select("user_id, full_name, unicode_id, email").in("user_id", userIds),
      supabase.from("courses").select("id, name").in("id", courseIds)
    ]);

    const profilesMap = new Map(
      (profilesRes.data || []).map(p => [p.user_id, p])
    );
    const coursesMap = new Map(
      (coursesRes.data || []).map(c => [c.id, c])
    );

    // Combine data
    const enrichedPayments: Payment[] = paymentsData.map(payment => ({
      ...payment,
      user_profile: profilesMap.get(payment.user_id) || null,
      course: coursesMap.get(payment.course_id) || null
    }));

    setPayments(enrichedPayments);
    setLoading(false);
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const verifyPayment = async (payment: Payment, feedback?: string) => {
    if (!user) return;
    setProcessing(true);

    // Update payment status
    const { error: paymentError } = await supabase
      .from("payments")
      .update({
        status: "verified",
        verified_by: user.id,
        verified_at: new Date().toISOString(),
      })
      .eq("id", payment.id);

    if (paymentError) {
      toast.error("পেমেন্ট ভেরিফাই করতে সমস্যা হয়েছে");
      setProcessing(false);
      return;
    }

    // Create enrollment
    const { error: enrollmentError } = await supabase.from("enrollments").insert({
      user_id: payment.user_id,
      course_id: payment.course_id,
      payment_id: payment.id,
    });

    if (enrollmentError) {
      toast.error("এনরোলমেন্ট তৈরি করতে সমস্যা হয়েছে");
    } else {
      // Send in-app notification to user
      const notificationMessage = feedback 
        ? `আপনার "${payment.course?.name}" কোর্সে এনরোলমেন্ট সম্পন্ন হয়েছে। অ্যাডমিন মন্তব্য: ${feedback}`
        : `আপনার "${payment.course?.name}" কোর্সে এনরোলমেন্ট সম্পন্ন হয়েছে। এখন থেকে সকল পরীক্ষায় অংশ নিতে পারবেন।`;

      await supabase.from("user_notifications").insert({
        user_id: payment.user_id,
        title: "🎉 পেমেন্ট অনুমোদিত!",
        message: notificationMessage,
        url: "/dashboard",
      });

      toast.success("পেমেন্ট ভেরিফাই এবং এনরোল সম্পন্ন হয়েছে");
      setSelectedPayment(null);
      setApprovalFeedback("");
      fetchPayments();
    }

    setProcessing(false);
  };

  const rejectPayment = async (payment: Payment) => {
    if (!rejectionReason.trim()) {
      toast.error("রিজেকশনের কারণ লিখুন");
      return;
    }

    setProcessing(true);

    const { error } = await supabase
      .from("payments")
      .update({
        status: "rejected",
        rejection_reason: rejectionReason,
        verified_by: user?.id,
        verified_at: new Date().toISOString(),
      })
      .eq("id", payment.id);

    if (error) {
      toast.error("পেমেন্ট রিজেক্ট করতে সমস্যা হয়েছে");
    } else {
      // Send in-app notification about rejection
      await supabase.from("user_notifications").insert({
        user_id: payment.user_id,
        title: "❌ পেমেন্ট বাতিল",
        message: `আপনার "${payment.course?.name}" কোর্সের পেমেন্ট বাতিল করা হয়েছে। কারণ: ${rejectionReason}`,
        url: "/dashboard",
      });

      toast.success("পেমেন্ট রিজেক্ট করা হয়েছে");
      setSelectedPayment(null);
      setRejectionReason("");
      fetchPayments();
    }

    setProcessing(false);
  };

  const filterPayments = (status: string) => {
    return payments.filter((p) => {
      const matchesStatus = status === "all" || p.status === status;
      const matchesSearch =
        !searchQuery ||
        p.transaction_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.sender_number.includes(searchQuery) ||
        p.user_profile?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.user_profile?.unicode_id.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "verified":
        return <Badge className="bg-success text-success-foreground">ভেরিফাইড</Badge>;
      case "rejected":
        return <Badge variant="destructive">রিজেক্টেড</Badge>;
      default:
        return <Badge variant="secondary">পেন্ডিং</Badge>;
    }
  };

  const PaymentTable = ({ data }: { data: Payment[] }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ইউজার</TableHead>
          <TableHead>কোর্স</TableHead>
          <TableHead>পরিমাণ</TableHead>
          <TableHead>TrxID</TableHead>
          <TableHead>সেন্ডার</TableHead>
          <TableHead>স্ট্যাটাস</TableHead>
          <TableHead className="text-right">অ্যাকশন</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell>
              <div>
                <p className="font-medium">{payment.user_profile?.full_name || "N/A"}</p>
                <p className="text-xs text-muted-foreground">{payment.user_profile?.unicode_id || "N/A"}</p>
              </div>
            </TableCell>
            <TableCell>{payment.course?.name || "N/A"}</TableCell>
            <TableCell className="font-medium">৳{payment.amount}</TableCell>
            <TableCell>
              <code className="text-xs bg-muted px-2 py-1 rounded">{payment.transaction_id}</code>
            </TableCell>
            <TableCell>
              <div className="text-sm">
                <p className="capitalize">{payment.payment_method}</p>
                <p className="text-xs text-muted-foreground">{payment.sender_number}</p>
              </div>
            </TableCell>
            <TableCell>{getStatusBadge(payment.status)}</TableCell>
            <TableCell className="text-right">
              <Button size="sm" variant="outline" onClick={() => setSelectedPayment(payment)}>
                <Eye className="w-4 h-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <AdminLayout title="পেমেন্ট ভেরিফিকেশন" description="পেমেন্ট যাচাই এবং এনরোলমেন্ট">
      {/* Search */}
      <div className="flex gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="TrxID, নম্বর, বা নাম দিয়ে খুঁজুন..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <Tabs defaultValue="pending">
          <TabsList>
            <TabsTrigger value="pending" className="gap-2">
              <Clock className="w-4 h-4" />
              পেন্ডিং ({filterPayments("pending").length})
            </TabsTrigger>
            <TabsTrigger value="verified" className="gap-2">
              <CheckCircle className="w-4 h-4" />
              ভেরিফাইড ({filterPayments("verified").length})
            </TabsTrigger>
            <TabsTrigger value="rejected" className="gap-2">
              <XCircle className="w-4 h-4" />
              রিজেক্টেড ({filterPayments("rejected").length})
            </TabsTrigger>
            <TabsTrigger value="all">সকল</TabsTrigger>
          </TabsList>

          {["pending", "verified", "rejected", "all"].map((status) => (
            <TabsContent key={status} value={status}>
              <Card>
                <CardContent className="p-0">
                  {filterPayments(status).length === 0 ? (
                    <div className="py-12 text-center">
                      <CreditCard className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">কোনো পেমেন্ট নেই</p>
                    </div>
                  ) : (
                    <PaymentTable data={filterPayments(status)} />
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      )}

      {/* Payment Details Dialog */}
      <Dialog open={!!selectedPayment} onOpenChange={() => setSelectedPayment(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>পেমেন্ট বিস্তারিত</DialogTitle>
          </DialogHeader>
          {selectedPayment && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">ইউজার</p>
                  <p className="font-medium">{selectedPayment.user_profile?.full_name || "N/A"}</p>
                  <p className="text-xs text-muted-foreground">{selectedPayment.user_profile?.unicode_id}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">কোর্স</p>
                  <p className="font-medium">{selectedPayment.course?.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">পরিমাণ</p>
                  <p className="font-bold text-lg">৳{selectedPayment.amount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">মেথড</p>
                  <p className="font-medium capitalize">{selectedPayment.payment_method}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">TrxID</p>
                  <code className="text-xs bg-muted px-2 py-1 rounded">{selectedPayment.transaction_id}</code>
                </div>
                <div>
                  <p className="text-muted-foreground">সেন্ডার নম্বর</p>
                  <p className="font-medium">{selectedPayment.sender_number}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground">তারিখ</p>
                  <p className="font-medium">
                    {new Date(selectedPayment.created_at).toLocaleString("bn-BD")}
                  </p>
                </div>
              </div>

              {selectedPayment.status === "pending" && (
                <>
                  <div className="space-y-2">
                    <Label>অনুমোদনের সাথে মন্তব্য (ঐচ্ছিক)</Label>
                    <Textarea
                      value={approvalFeedback}
                      onChange={(e) => setApprovalFeedback(e.target.value)}
                      placeholder="ইউজারকে কিছু বলতে চান? (এটা নোটিফিকেশনে যাবে)"
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>রিজেকশনের কারণ (যদি রিজেক্ট করেন)</Label>
                    <Textarea
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="কেন রিজেক্ট করা হচ্ছে..."
                      rows={2}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-gradient-primary hover:opacity-90"
                      onClick={() => verifyPayment(selectedPayment, approvalFeedback)}
                      disabled={processing}
                    >
                      {processing ? <LoadingSpinner size="sm" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                      ভেরিফাই করুন
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => rejectPayment(selectedPayment)}
                      disabled={processing}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      রিজেক্ট
                    </Button>
                  </div>
                </>
              )}

              {selectedPayment.status === "rejected" && selectedPayment.rejection_reason && (
                <div className="p-4 bg-destructive/10 rounded-lg">
                  <p className="text-sm text-destructive font-medium">রিজেকশনের কারণ:</p>
                  <p className="text-sm">{selectedPayment.rejection_reason}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminPayments;
