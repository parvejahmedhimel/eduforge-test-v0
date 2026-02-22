import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { CheckCircle, XCircle, Clock, ArrowRight, Home, RefreshCw } from "lucide-react";

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const invoiceId = searchParams.get("invoice_id");
  
  const [status, setStatus] = useState<"loading" | "verifying" | "success" | "pending" | "failed">("loading");
  const [courseName, setCourseName] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!invoiceId) {
      setStatus("failed");
      return;
    }

    verifyPayment();
  }, [invoiceId]);

  const verifyPayment = async () => {
    setStatus("verifying");
    
    try {
      // Call verify edge function
      const { data, error } = await supabase.functions.invoke("verify-uddoktapay-payment", {
        body: { invoice_id: invoiceId },
      });

      if (error) {
        console.error("Verify error:", error);
        // Don't fail immediately, payment might still be processing
        checkPaymentStatus();
        return;
      }

      if (data?.status === "verified") {
        setStatus("success");
        // Get course name
        fetchPaymentDetails();
      } else if (data?.status === "pending") {
        setStatus("pending");
        fetchPaymentDetails();
      } else {
        setStatus("pending");
        fetchPaymentDetails();
      }
    } catch (e) {
      console.error("Error:", e);
      checkPaymentStatus();
    }
  };

  const checkPaymentStatus = async () => {
    // Fallback: check payment status directly
    const { data: payment } = await supabase
      .from("payments")
      .select("status, courses(name)")
      .eq("id", invoiceId)
      .single();

    if (payment) {
      setCourseName((payment.courses as any)?.name || "");
      if (payment.status === "verified") {
        setStatus("success");
      } else {
        setStatus("pending");
      }
    } else {
      setStatus("failed");
    }
  };

  const fetchPaymentDetails = async () => {
    const { data } = await supabase
      .from("payments")
      .select("courses(name)")
      .eq("id", invoiceId)
      .single();
    
    if (data) {
      setCourseName((data.courses as any)?.name || "");
    }
  };

  const handleRetry = () => {
    if (retryCount < 3) {
      setRetryCount(retryCount + 1);
      verifyPayment();
    }
  };

  return (
    <Layout>
      <div className="min-h-screen flex items-center justify-center py-12 px-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            {status === "loading" || status === "verifying" ? (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <LoadingSpinner size="lg" />
                </div>
                <CardTitle>পেমেন্ট যাচাই হচ্ছে...</CardTitle>
                <CardDescription>অনুগ্রহ করে অপেক্ষা করুন</CardDescription>
              </>
            ) : status === "success" ? (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
                  <CheckCircle className="w-10 h-10 text-green-500" />
                </div>
                <CardTitle className="text-green-500">পেমেন্ট সফল! 🎉</CardTitle>
                <CardDescription>
                  {courseName ? (
                    <><span className="font-semibold text-foreground">{courseName}</span> কোর্সে আপনার এনরোলমেন্ট সম্পন্ন হয়েছে</>
                  ) : (
                    "আপনার এনরোলমেন্ট সম্পন্ন হয়েছে"
                  )}
                </CardDescription>
              </>
            ) : status === "pending" ? (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center mb-4">
                  <Clock className="w-10 h-10 text-yellow-500" />
                </div>
                <CardTitle className="text-yellow-500">পেমেন্ট প্রসেসিং হচ্ছে</CardTitle>
                <CardDescription>
                  {courseName ? (
                    <><span className="font-semibold text-foreground">{courseName}</span> কোর্সের জন্য পেমেন্ট প্রসেস হচ্ছে</>
                  ) : (
                    "আপনার পেমেন্ট প্রসেস হচ্ছে"
                  )}
                </CardDescription>
              </>
            ) : (
              <>
                <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                  <XCircle className="w-10 h-10 text-destructive" />
                </div>
                <CardTitle className="text-destructive">কিছু সমস্যা হয়েছে</CardTitle>
                <CardDescription>পেমেন্ট তথ্য পাওয়া যায়নি</CardDescription>
              </>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {status === "success" && (
              <>
                <div className="p-4 rounded-lg bg-green-500/10 text-sm text-center">
                  এখন আপনি কোর্সের সব কন্টেন্ট অ্যাক্সেস করতে পারবেন
                </div>
                <Button 
                  className="w-full bg-gradient-primary" 
                  onClick={() => navigate("/dashboard")}
                >
                  ড্যাশবোর্ডে যান <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}

            {status === "pending" && (
              <>
                <div className="p-4 rounded-lg bg-yellow-500/10 text-sm text-center">
                  <p>পেমেন্ট নিশ্চিতকরণ কয়েক মিনিট সময় নিতে পারে।</p>
                  <p className="mt-1 text-muted-foreground">পেমেন্ট সফল হলে নোটিফিকেশন পাবেন।</p>
                </div>
                {retryCount < 3 && (
                  <Button 
                    variant="outline"
                    className="w-full" 
                    onClick={handleRetry}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" /> আবার চেক করুন
                  </Button>
                )}
                <Button 
                  className="w-full" 
                  onClick={() => navigate("/dashboard")}
                >
                  ড্যাশবোর্ডে যান <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}

            {status === "failed" && (
              <>
                <Button 
                  variant="outline"
                  className="w-full" 
                  onClick={() => navigate("/courses")}
                >
                  <Home className="w-4 h-4 mr-2" /> কোর্স পেজে ফিরে যান
                </Button>
              </>
            )}

            <p className="text-center text-xs text-muted-foreground">
              সমস্যা হলে <Link to="/contact" className="text-primary hover:underline">যোগাযোগ</Link> করুন
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default PaymentSuccess;
