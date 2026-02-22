import { useSearchParams, useNavigate, Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft, Home, MessageCircle } from "lucide-react";

const PaymentCancel = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const invoiceId = searchParams.get("invoice_id");

  return (
    <Layout>
      <div className="min-h-screen flex items-center justify-center py-12 px-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
              <XCircle className="w-10 h-10 text-destructive" />
            </div>
            <CardTitle className="text-destructive">পেমেন্ট বাতিল হয়েছে</CardTitle>
            <CardDescription>
              আপনি পেমেন্ট বাতিল করেছেন অথবা কোনো সমস্যা হয়েছে
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/50 text-sm text-center space-y-2">
              <p>চিন্তার কিছু নেই! আপনি আবার চেষ্টা করতে পারেন।</p>
              <p className="text-muted-foreground">
                যদি টাকা কেটে নেওয়া হয়ে থাকে, তাহলে ১-২ ঘণ্টার মধ্যে ফেরত আসবে।
              </p>
            </div>

            <div className="grid gap-3">
              <Button 
                className="w-full bg-gradient-primary" 
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> আবার চেষ্টা করুন
              </Button>
              
              <Button 
                variant="outline"
                className="w-full" 
                onClick={() => navigate("/courses")}
              >
                <Home className="w-4 h-4 mr-2" /> কোর্স দেখুন
              </Button>
            </div>

            <div className="text-center pt-4 border-t border-border">
              <p className="text-sm text-muted-foreground mb-2">
                সমস্যা হচ্ছে?
              </p>
              <Link 
                to="/contact" 
                className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
              >
                <MessageCircle className="w-4 h-4" />
                আমাদের সাথে যোগাযোগ করুন
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default PaymentCancel;
