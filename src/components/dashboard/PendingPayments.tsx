import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, CreditCard, XCircle } from "lucide-react";

interface PendingPayment {
  id: string;
  course_id: string;
  status: string;
  created_at: string;
  transaction_id: string;
  rejection_reason: string | null;
  courses: {
    name: string;
    slug: string;
  };
}

interface PendingPaymentsProps {
  userId: string;
}

const PendingPayments = ({ userId }: PendingPaymentsProps) => {
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!userId) return;
      setLoading(true);

      const [enrollmentsRes, paymentsRes] = await Promise.all([
        supabase.from("enrollments").select("course_id").eq("user_id", userId),
        supabase
          .from("payments")
          .select("id, course_id, status, created_at, transaction_id, rejection_reason, courses(name, slug)")
          .eq("user_id", userId)
          .in("status", ["pending", "rejected"])
          .order("created_at", { ascending: false }),
      ]);

      const enrolledCourseIds = new Set(
        (enrollmentsRes.data || []).map((e) => e.course_id).filter(Boolean) as string[],
      );

      const rawPayments = (paymentsRes.data || []) as unknown as PendingPayment[];
      const filteredPayments = rawPayments.filter((p) => !enrolledCourseIds.has(p.course_id));

      if (!mounted) return;
      setPayments(filteredPayments);
      setLoading(false);
    };

    load();

    // Keep UI fresh after admin approval / gateway verification
    const interval = window.setInterval(load, 15_000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [userId]);

  if (loading || payments.length === 0) return null;

  return (
    <Card className="mb-6 border-warning/50 bg-warning/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-warning" />
          পেমেন্ট স্ট্যাটাস
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {payments.map((payment) => (
          <div
            key={payment.id}
            className={`p-4 rounded-lg border ${
              payment.status === "rejected"
                ? "bg-destructive/10 border-destructive/30"
                : "bg-background border-border"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg ${
                  payment.status === "rejected" ? "bg-destructive/20" : "bg-warning/20"
                }`}>
                  {payment.status === "rejected" ? (
                    <XCircle className="w-5 h-5 text-destructive" />
                  ) : (
                    <Clock className="w-5 h-5 text-warning" />
                  )}
                </div>
                <div>
                  <p className="font-medium">{payment.courses?.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Transaction: {payment.transaction_id}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(payment.created_at).toLocaleDateString("bn-BD")}
                  </p>
                  {payment.status === "rejected" && payment.rejection_reason && (
                    <p className="text-sm text-destructive mt-1">
                      কারণ: {payment.rejection_reason}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <Badge
                  variant={payment.status === "rejected" ? "destructive" : "secondary"}
                  className={payment.status === "pending" ? "bg-warning/20 text-warning border-warning/30" : ""}
                >
                  {payment.status === "pending" ? "পেন্ডিং" : "বাতিল"}
                </Badge>
                {payment.status === "rejected" && (
                  <Link to={`/course/${payment.courses?.slug}/buy-now`}>
                    <Button size="sm" variant="outline" className="mt-2">
                      পুনরায় চেষ্টা
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default PendingPayments;
