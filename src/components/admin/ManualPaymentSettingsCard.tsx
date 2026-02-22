import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import PaymentMethodCard from "./PaymentMethodCard";
import { toast } from "sonner";
import { 
  CreditCard, 
  Plus, 
  Globe, 
  Package,
  Wallet,
  ChevronDown,
  ChevronUp
} from "lucide-react";

interface PaymentSetting {
  id: string;
  method: string;
  account_number: string;
  account_name: string | null;
  payment_type: string;
  is_active: boolean;
  course_id: string | null;
  custom_method_name: string | null;
}

interface Course {
  id: string;
  name: string;
}

interface ManualPaymentSettingsCardProps {
  paymentSettings: PaymentSetting[];
  courses: Course[];
  onRefresh: () => void;
}

const ManualPaymentSettingsCard = ({
  paymentSettings,
  courses,
  onRefresh,
}: ManualPaymentSettingsCardProps) => {
  const [saving, setSaving] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // New payment method form
  const [newMethod, setNewMethod] = useState("");
  const [newAccountNumber, setNewAccountNumber] = useState("");
  const [newAccountName, setNewAccountName] = useState("");
  const [newPaymentType, setNewPaymentType] = useState("send_money");
  const [newCourseId, setNewCourseId] = useState<string>("global");
  const [newCustomMethodName, setNewCustomMethodName] = useState("");

  const getCourseName = (courseId: string | null) => {
    if (!courseId) return "সব কোর্স (Global)";
    const course = courses.find((c) => c.id === courseId);
    return course?.name || "অজানা কোর্স";
  };

  // Group payment settings
  const globalPayments = paymentSettings.filter((p) => !p.course_id);
  const coursePayments = paymentSettings.filter((p) => p.course_id);

  const addPaymentMethod = async () => {
    if (!newMethod || !newAccountNumber) {
      toast.error("মেথড এবং অ্যাকাউন্ট নম্বর আবশ্যক");
      return;
    }

    if (newMethod === "other" && !newCustomMethodName.trim()) {
      toast.error("অন্যান্য মেথডের জন্য নাম দিন");
      return;
    }

    setSaving(true);

    const { error } = await supabase.from("payment_settings").insert({
      method: newMethod as "bkash" | "nagad" | "rocket" | "other",
      account_number: newAccountNumber,
      account_name: newAccountName || null,
      payment_type: newPaymentType as "send_money" | "payment" | "cashout",
      is_active: true,
      course_id: newCourseId === "global" ? null : newCourseId,
      custom_method_name: newMethod === "other" ? newCustomMethodName.trim() : null,
    });

    if (error) {
      console.error("Payment insert error:", error);
      toast.error("পেমেন্ট মেথড যোগ করতে সমস্যা হয়েছে");
    } else {
      toast.success("পেমেন্ট মেথড যোগ হয়েছে");
      setNewMethod("");
      setNewAccountNumber("");
      setNewAccountName("");
      setNewPaymentType("send_money");
      setNewCourseId("global");
      setNewCustomMethodName("");
      setShowAddForm(false);
      onRefresh();
    }

    setSaving(false);
  };

  const updatePaymentSetting = async (id: string, isActive: boolean) => {
    const { error } = await supabase
      .from("payment_settings")
      .update({ is_active: isActive })
      .eq("id", id);
    if (error) {
      toast.error("আপডেট করতে সমস্যা হয়েছে");
    } else {
      onRefresh();
    }
  };

  const deletePaymentSetting = async (id: string) => {
    if (!confirm("এই পেমেন্ট মেথড মুছতে চান?")) return;

    const { error } = await supabase.from("payment_settings").delete().eq("id", id);
    if (error) {
      toast.error("মুছতে সমস্যা হয়েছে");
    } else {
      toast.success("পেমেন্ট মেথড মুছে ফেলা হয়েছে");
      onRefresh();
    }
  };

  return (
    <Card className="border-border/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-accent" />
            </div>
            <div>
              <CardTitle className="text-lg">ম্যানুয়াল পেমেন্ট মেথড</CardTitle>
              <CardDescription>
                bKash, Nagad, Rocket ইত্যাদি ম্যানুয়াল পেমেন্ট অপশন
              </CardDescription>
            </div>
          </div>
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            variant={showAddForm ? "secondary" : "default"}
            className={showAddForm ? "" : "bg-gradient-primary"}
            size="sm"
          >
            {showAddForm ? (
              <>
                <ChevronUp className="w-4 h-4 mr-1" />
                বাতিল
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-1" />
                নতুন যোগ করুন
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Add New Form - Collapsible */}
        {showAddForm && (
          <div className="p-4 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 space-y-4 animate-fade-in">
            <h4 className="font-medium flex items-center gap-2 text-primary">
              <Plus className="w-4 h-4" />
              নতুন পেমেন্ট মেথড যোগ করুন
            </h4>

            {/* Course Selection */}
            <div className="space-y-2">
              <Label className="text-sm">স্কোপ নির্বাচন করুন</Label>
              <Select value={newCourseId} onValueChange={setNewCourseId}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="সব কোর্স (Global)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-primary" />
                      সব কোর্স (Global)
                    </div>
                  </SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-warning" />
                        {course.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">পেমেন্ট মেথড</Label>
                <Select
                  value={newMethod}
                  onValueChange={(v) => {
                    setNewMethod(v);
                    if (v !== "other") setNewCustomMethodName("");
                  }}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="সিলেক্ট করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bkash">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-[#E2136E]/20 flex items-center justify-center">
                          <span className="text-[#E2136E] font-bold text-[10px]">bK</span>
                        </div>
                        bKash
                      </div>
                    </SelectItem>
                    <SelectItem value="nagad">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-[#F6921E]/20 flex items-center justify-center">
                          <span className="text-[#F6921E] font-bold text-[10px]">N</span>
                        </div>
                        Nagad
                      </div>
                    </SelectItem>
                    <SelectItem value="rocket">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-[#8B3A9B]/20 flex items-center justify-center">
                          <span className="text-[#8B3A9B] font-bold text-[10px]">R</span>
                        </div>
                        Rocket
                      </div>
                    </SelectItem>
                    <SelectItem value="other">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-primary/20 flex items-center justify-center">
                          <CreditCard className="w-3 h-3 text-primary" />
                        </div>
                        অন্যান্য (Custom)
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">পেমেন্ট টাইপ</Label>
                <Select value={newPaymentType} onValueChange={setNewPaymentType}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="send_money">সেন্ড মানি</SelectItem>
                    <SelectItem value="payment">পেমেন্ট</SelectItem>
                    <SelectItem value="cashout">ক্যাশ আউট</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Custom method name input */}
            {newMethod === "other" && (
              <div className="space-y-2">
                <Label className="text-sm">মেথডের নাম *</Label>
                <Input
                  value={newCustomMethodName}
                  onChange={(e) => setNewCustomMethodName(e.target.value)}
                  placeholder="যেমন: Upay, DBBL, Bank Transfer"
                  className="bg-background"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">অ্যাকাউন্ট নম্বর *</Label>
                <Input
                  value={newAccountNumber}
                  onChange={(e) => setNewAccountNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="bg-background font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">অ্যাকাউন্ট নাম (ঐচ্ছিক)</Label>
                <Input
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                  placeholder="নাম"
                  className="bg-background"
                />
              </div>
            </div>

            <Button
              onClick={addPaymentMethod}
              disabled={saving || !newMethod || !newAccountNumber}
              className="w-full sm:w-auto bg-gradient-primary"
            >
              {saving ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  পেমেন্ট মেথড যোগ করুন
                </>
              )}
            </Button>
          </div>
        )}

        {/* Global Payment Methods */}
        {globalPayments.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <Globe className="w-4 h-4" />
              Global পেমেন্ট মেথড
              <span className="text-xs text-muted-foreground font-normal">
                (সব কোর্সে দেখাবে)
              </span>
            </div>
            <div className="space-y-3">
              {globalPayments.map((setting) => (
                <PaymentMethodCard
                  key={setting.id}
                  id={setting.id}
                  method={setting.method}
                  accountNumber={setting.account_number}
                  accountName={setting.account_name}
                  paymentType={setting.payment_type}
                  isActive={setting.is_active}
                  courseId={setting.course_id}
                  courseName={getCourseName(setting.course_id)}
                  customMethodName={setting.custom_method_name}
                  onToggle={updatePaymentSetting}
                  onDelete={deletePaymentSetting}
                />
              ))}
            </div>
          </div>
        )}

        {/* Course-specific Payment Methods */}
        {coursePayments.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-warning">
              <Package className="w-4 h-4" />
              কোর্স-নির্দিষ্ট পেমেন্ট মেথড
            </div>
            <div className="space-y-3">
              {coursePayments.map((setting) => (
                <PaymentMethodCard
                  key={setting.id}
                  id={setting.id}
                  method={setting.method}
                  accountNumber={setting.account_number}
                  accountName={setting.account_name}
                  paymentType={setting.payment_type}
                  isActive={setting.is_active}
                  courseId={setting.course_id}
                  courseName={getCourseName(setting.course_id)}
                  customMethodName={setting.custom_method_name}
                  onToggle={updatePaymentSetting}
                  onDelete={deletePaymentSetting}
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {paymentSettings.length === 0 && !showAddForm && (
          <div className="text-center py-8 text-muted-foreground">
            <Wallet className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">কোনো পেমেন্ট মেথড নেই</p>
            <p className="text-sm">উপরের বাটনে ক্লিক করে নতুন যোগ করুন</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ManualPaymentSettingsCard;
