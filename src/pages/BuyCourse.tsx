import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Copy, CheckCircle, AlertCircle, ArrowLeft, Tag, Globe, Smartphone, Lock } from "lucide-react";

interface Course {
  id: string;
  name: string;
  slug: string;
  price: number;
  discounted_price: number | null;
}

interface PaymentSetting {
  id: string;
  method: string;
  account_number: string;
  account_name: string | null;
  payment_type: string;
  course_id: string | null;
  custom_method_name: string | null;
}

interface OnlinePaymentSettings {
  enabled: boolean;
  base_url: string;
  api_key: string;
}

const BuyCourse = () => {
  const { coursename } = useParams<{ coursename: string }>();
  const { user, profile, profileCompletionPercent } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedMethod, setSelectedMethod] = useState<string>("");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ id: string; discount: number } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  
  // Online payment states
  const [onlinePaymentEnabled, setOnlinePaymentEnabled] = useState(false);
  const [processingOnlinePayment, setProcessingOnlinePayment] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("manual");

  useEffect(() => {
    if (!user) {
      toast.error("প্রথমে লগ ইন করুন");
      navigate("/login");
      return;
    }

    if (profileCompletionPercent < 50) {
      toast.error("পেমেন্ট করতে প্রোফাইল ৫০% সম্পূর্ণ করতে হবে");
      navigate("/profile");
      return;
    }

    const fetchData = async () => {
      // Fetch course
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("id, name, slug, price, discounted_price")
        .eq("slug", coursename)
        .eq("is_active", true)
        .maybeSingle();

      if (courseError || !courseData) {
        toast.error("কোর্স পাওয়া যায়নি");
        navigate("/courses");
        return;
      }

      // Check if already enrolled
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", courseData.id)
        .maybeSingle();

      if (enrollment) {
        toast.info("আপনি ইতিমধ্যে এই কোর্সে এনরোল করেছেন");
        navigate("/dashboard");
        return;
      }

      // Check for pending payment
      const { data: pendingPayment } = await supabase
        .from("payments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", courseData.id)
        .eq("status", "pending")
        .maybeSingle();

      if (pendingPayment) {
        toast.info("আপনার পেমেন্ট অপেক্ষমান আছে। অ্যাডমিন ভেরিফাই করার পর অ্যাক্সেস পাবেন।");
        navigate("/dashboard");
        return;
      }

      setCourse(courseData);

      // Fetch payment settings - course-specific first, then global
      const { data: settingsData } = await supabase
        .from("payment_settings")
        .select("*")
        .eq("is_active", true);

      if (settingsData && settingsData.length > 0) {
        // Filter: course-specific settings take priority
        const courseSpecific = settingsData.filter((s: any) => s.course_id === courseData.id);
        const globalSettings = settingsData.filter((s: any) => !s.course_id);
        
        // If course has specific settings, use those; otherwise use global
        const effectiveSettings = courseSpecific.length > 0 ? courseSpecific : globalSettings;
        
        setPaymentSettings(effectiveSettings);
        if (effectiveSettings.length > 0) {
          setSelectedMethod(effectiveSettings[0].method);
        }
      }

      // Check if online payment is enabled
      const { data: onlinePaymentSetting } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "online_payment")
        .single();

      if (onlinePaymentSetting?.value) {
        const settings = onlinePaymentSetting.value as unknown as OnlinePaymentSettings;
        if (settings.enabled && settings.api_key && settings.base_url) {
          setOnlinePaymentEnabled(true);
          setActiveTab("online"); // Default to online if available
        }
      }

      setLoading(false);
    };

    fetchData();
  }, [user, coursename, navigate, profileCompletionPercent]);

  const applyCoupon = async () => {
    if (!couponCode.trim() || !course) return;

    setCouponLoading(true);

    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", couponCode.toUpperCase())
      .eq("is_active", true)
      .maybeSingle();

    if (error || !data) {
      toast.error("কুপন কোড সঠিক নয়");
      setAppliedCoupon(null);
    } else {
      // Check if coupon is for this course or general
      if (data.course_id && data.course_id !== course.id) {
        toast.error("এই কুপন এই কোর্সের জন্য প্রযোজ্য নয়");
        setAppliedCoupon(null);
      } else if (data.max_uses && data.used_count >= data.max_uses) {
        toast.error("এই কুপনের ব্যবহার সীমা শেষ");
        setAppliedCoupon(null);
      } else {
        const discount = data.discount_percent
          ? (getBasePrice() * data.discount_percent) / 100
          : Number(data.discount_amount) || 0;
        setAppliedCoupon({ id: data.id, discount });
        toast.success(`কুপন প্রয়োগ করা হয়েছে! ৳${discount} ছাড়`);
      }
    }

    setCouponLoading(false);
  };

  const getBasePrice = () => {
    if (!course) return 0;
    return course.discounted_price && course.discounted_price < course.price
      ? Number(course.discounted_price)
      : Number(course.price);
  };

  const getFinalPrice = () => {
    const base = getBasePrice();
    return appliedCoupon ? Math.max(0, base - appliedCoupon.discount) : base;
  };

  const handleOnlinePayment = async () => {
    if (!user || !course) {
      toast.error("কোর্স তথ্য লোড হয়নি");
      return;
    }

    setProcessingOnlinePayment(true);

    try {
      const { data, error } = await supabase.functions.invoke("create-uddoktapay-payment", {
        body: {
          course_id: course.id,
          coupon_code: appliedCoupon ? couponCode : null,
          origin_url: window.location.origin,
        },
      });

      if (error) {
        console.error("Payment error:", error);
        toast.error("পেমেন্ট শুরু করতে সমস্যা হয়েছে");
        setProcessingOnlinePayment(false);
        return;
      }

      if (data?.payment_url) {
        // Redirect to payment gateway
        window.location.href = data.payment_url;
      } else {
        toast.error("পেমেন্ট URL পাওয়া যায়নি");
        setProcessingOnlinePayment(false);
      }
    } catch (e) {
      console.error("Error:", e);
      toast.error("পেমেন্ট শুরু করতে সমস্যা হয়েছে");
      setProcessingOnlinePayment(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user || !course || !selectedMethod) {
      toast.error("সকল তথ্য পূরণ করুন");
      return;
    }

    if (!senderNumber.trim() || !transactionId.trim()) {
      toast.error("সেন্ডার নম্বর এবং ট্রানজেকশন আইডি প্রয়োজন");
      return;
    }

    setSubmitting(true);

    // Check if transaction ID is unique
    const { data: existingTrx } = await supabase
      .from("payments")
      .select("id")
      .eq("transaction_id", transactionId.trim())
      .maybeSingle();

    if (existingTrx) {
      toast.error("এই ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে");
      setSubmitting(false);
      return;
    }

    const { error } = await supabase.from("payments").insert({
      user_id: user.id,
      course_id: course.id,
      amount: getFinalPrice(),
      payment_method: selectedMethod as any,
      transaction_id: transactionId.trim(),
      sender_number: senderNumber.trim(),
      coupon_id: appliedCoupon?.id || null,
      status: "pending",
      gateway_type: "manual",
    });

    if (error) {
      toast.error("পেমেন্ট সাবমিট করতে সমস্যা হয়েছে");
      console.error(error);
    } else {
      toast.success("পেমেন্ট সাবমিট হয়েছে!", {
        description: "অ্যাডমিন ভেরিফাই করার পর কোর্স অ্যাক্সেস পাবেন।",
      });
      navigate("/dashboard");
    }

    setSubmitting(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("কপি করা হয়েছে!");
  };

  const getPaymentTypeBangla = (type: string) => {
    switch (type) {
      case "send_money": return "সেন্ড মানি";
      case "payment": return "পেমেন্ট";
      case "cashout": return "ক্যাশ আউট";
      default: return type;
    }
  };
  
  const getMethodDisplayName = (setting: PaymentSetting) => {
    if (setting.method === "other" && setting.custom_method_name) {
      return setting.custom_method_name;
    }
    return setting.method.charAt(0).toUpperCase() + setting.method.slice(1);
  };

  if (loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      </Layout>
    );
  }

  if (!course) return null;

  const selectedSetting = paymentSettings.find((s) => s.method === selectedMethod);

  return (
    <Layout>
      <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4 max-w-2xl">
          {/* Back Button */}
          <Link
            to={`/course/details-course/${course.slug}`}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            কোর্সে ফিরে যান
          </Link>

          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="text-2xl">পেমেন্ট করুন</CardTitle>
              <CardDescription>
                <span className="font-semibold text-foreground">{course.name}</span> কোর্সটি কিনতে নিচের ধাপগুলো অনুসরণ করুন
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Price Summary */}
              <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                <div className="flex justify-between">
                  <span>কোর্স মূল্য:</span>
                  <span>৳{getBasePrice()}</span>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between text-green-500">
                    <span>কুপন ছাড়:</span>
                    <span>-৳{appliedCoupon.discount}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-border">
                  <span>মোট:</span>
                  <span className="text-primary">৳{getFinalPrice()}</span>
                </div>
              </div>

              {/* Coupon */}
              <div className="space-y-2">
                <Label>কুপন কোড (যদি থাকে)</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="কুপন কোড লিখুন"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      className="pl-10"
                      disabled={!!appliedCoupon}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={applyCoupon}
                    disabled={couponLoading || !couponCode.trim() || !!appliedCoupon}
                  >
                    {couponLoading ? <LoadingSpinner size="sm" /> : "প্রয়োগ"}
                  </Button>
                </div>
                {appliedCoupon && (
                  <p className="text-sm text-green-500 flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" />
                    কুপন প্রয়োগ করা হয়েছে
                  </p>
                )}
              </div>

              {/* Payment Methods - Tabs */}
              {paymentSettings.length === 0 && !onlinePaymentEnabled ? (
                <div className="text-center py-8">
                  <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">পেমেন্ট সিস্টেম বর্তমানে বন্ধ আছে</p>
                </div>
              ) : (
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-4">
                    {onlinePaymentEnabled && (
                      <TabsTrigger value="online" className="gap-2">
                        <Globe className="w-4 h-4" />
                        অনলাইন পেমেন্ট
                      </TabsTrigger>
                    )}
                    <TabsTrigger value="manual" className={`gap-2 ${!onlinePaymentEnabled ? 'col-span-2' : ''}`}>
                      <Smartphone className="w-4 h-4" />
                      ম্যানুয়াল পেমেন্ট
                    </TabsTrigger>
                  </TabsList>

                  {/* Online Payment Tab */}
                  {onlinePaymentEnabled && (
                    <TabsContent value="online" className="space-y-4">
                      <div className="p-6 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                            <Lock className="w-6 h-6 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-semibold">নিরাপদ অনলাইন পেমেন্ট</h4>
                            <p className="text-sm text-muted-foreground">
                              bKash, Nagad, Rocket, Card - সব সাপোর্ট করে
                            </p>
                          </div>
                        </div>
                        
                        <ul className="text-sm text-muted-foreground space-y-2 mb-6">
                          <li className="flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                            তাৎক্ষণিক এনরোলমেন্ট
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                            SSL সিকিউরড
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-green-500" />
                            অটোমেটিক ভেরিফিকেশন
                          </li>
                        </ul>

                        <Button
                          className="w-full h-12 text-lg bg-gradient-to-r from-primary to-primary/80 hover:opacity-90"
                          onClick={handleOnlinePayment}
                          disabled={processingOnlinePayment}
                        >
                          {processingOnlinePayment ? (
                            <><LoadingSpinner size="sm" className="mr-2" /> প্রসেসিং...</>
                          ) : (
                            <>
                              <Lock className="w-5 h-5 mr-2" />
                              Pay Now ৳{getFinalPrice()}
                            </>
                          )}
                        </Button>
                      </div>
                    </TabsContent>
                  )}

                  {/* Manual Payment Tab */}
                  <TabsContent value="manual">
                    {paymentSettings.length === 0 ? (
                      <div className="text-center py-8">
                        <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">ম্যানুয়াল পেমেন্ট অপশন নেই</p>
                      </div>
                    ) : (
                      <form onSubmit={handleManualSubmit} className="space-y-6">
                        {/* Payment Method */}
                        <div className="space-y-3">
                          <Label>পেমেন্ট মেথড নির্বাচন করুন</Label>
                          <div className="space-y-2">
                            {paymentSettings.map((setting) => (
                              <div
                                key={setting.id}
                                className={`flex items-center space-x-3 p-4 rounded-lg border cursor-pointer transition-all ${
                                  selectedMethod === setting.method 
                                    ? "border-primary bg-primary/5" 
                                    : "border-border hover:border-primary/50"
                                }`}
                                onClick={() => setSelectedMethod(setting.method)}
                              >
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                  selectedMethod === setting.method 
                                    ? "border-primary" 
                                    : "border-muted-foreground"
                                }`}>
                                  {selectedMethod === setting.method && (
                                    <div className="w-2 h-2 rounded-full bg-primary" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium">{getMethodDisplayName(setting)}</span>
                                    <Badge variant="secondary" className="text-xs">
                                      {getPaymentTypeBangla(setting.payment_type)}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Payment Number */}
                        {selectedSetting && (
                          <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 space-y-3">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-sm text-muted-foreground">পেমেন্ট করুন এই নম্বরে:</p>
                                <p className="text-xl font-bold">{selectedSetting.account_number}</p>
                                {selectedSetting.account_name && (
                                  <p className="text-sm text-muted-foreground">{selectedSetting.account_name}</p>
                                )}
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => copyToClipboard(selectedSetting.account_number)}
                              >
                                <Copy className="w-4 h-4" />
                              </Button>
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <AlertCircle className="w-4 h-4 text-yellow-500" />
                              <span className="text-muted-foreground">
                                {getPaymentTypeBangla(selectedSetting.payment_type)} করে ৳{getFinalPrice()} পাঠান
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Sender Number */}
                        <div className="space-y-2">
                          <Label htmlFor="senderNumber">যে নম্বর থেকে পেমেন্ট করেছেন</Label>
                          <Input
                            id="senderNumber"
                            placeholder="01XXXXXXXXX"
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            required
                          />
                        </div>

                        {/* Transaction ID */}
                        <div className="space-y-2">
                          <Label htmlFor="transactionId">ট্রানজেকশন আইডি (TrxID)</Label>
                          <Input
                            id="transactionId"
                            placeholder="ABC123XYZ"
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            required
                          />
                        </div>

                        <Button
                          type="submit"
                          className="w-full h-12 text-lg bg-gradient-to-r from-primary to-primary/80 hover:opacity-90"
                          disabled={submitting}
                        >
                          {submitting ? <LoadingSpinner size="sm" /> : "পেমেন্ট জমা দিন"}
                        </Button>
                      </form>
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default BuyCourse;
