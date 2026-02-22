import { useEffect, useState } from "react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Ticket, Copy } from "lucide-react";
import { DateTimePicker } from "@/components/ui/date-time-picker";

interface Coupon {
  id: string;
  code: string;
  discount_percent: number | null;
  discount_amount: number | null;
  course_id: string | null;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  created_at: string;
}

interface Course {
  id: string;
  name: string;
}

const AdminCoupons = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  // Form state
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "amount">("percent");
  const [discountValue, setDiscountValue] = useState("");
  const [courseId, setCourseId] = useState<string>("");
  const [maxUses, setMaxUses] = useState("");
  const [validFrom, setValidFrom] = useState<string>("");
  const [validUntil, setValidUntil] = useState<string>("");
  const [isActive, setIsActive] = useState(true);

  const fetchData = async () => {
    const [couponsRes, coursesRes] = await Promise.all([
      supabase.from("coupons").select("*").order("created_at", { ascending: false }),
      supabase.from("courses").select("id, name"),
    ]);

    if (couponsRes.data) setCoupons(couponsRes.data);
    if (coursesRes.data) setCourses(coursesRes.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setCode("");
    setDiscountType("percent");
    setDiscountValue("");
    setCourseId("all");
    setMaxUses("");
    setValidFrom("");
    setValidUntil("");
    setIsActive(true);
    setEditingCoupon(null);
  };

  const generateCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCode(result);
  };

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setDiscountType(coupon.discount_percent ? "percent" : "amount");
    setDiscountValue(String(coupon.discount_percent || coupon.discount_amount || ""));
    setCourseId(coupon.course_id || "all");
    setMaxUses(coupon.max_uses ? String(coupon.max_uses) : "");
    setValidFrom(coupon.valid_from ? format(new Date(coupon.valid_from), "yyyy-MM-dd'T'HH:mm") : "");
    setValidUntil(coupon.valid_until ? format(new Date(coupon.valid_until), "yyyy-MM-dd'T'HH:mm") : "");
    setIsActive(coupon.is_active);
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!code || !discountValue) {
      toast.error("কোড এবং ডিসকাউন্ট আবশ্যক");
      return;
    }

    const couponData = {
      code: code.toUpperCase(),
      discount_percent: discountType === "percent" ? Number(discountValue) : null,
      discount_amount: discountType === "amount" ? Number(discountValue) : null,
      course_id: courseId && courseId !== "all" ? courseId : null,
      max_uses: maxUses ? Number(maxUses) : null,
      valid_from: validFrom ? new Date(validFrom).toISOString() : null,
      valid_until: validUntil ? new Date(validUntil).toISOString() : null,
      is_active: isActive,
    };

    if (editingCoupon) {
      const { error } = await supabase
        .from("coupons")
        .update(couponData)
        .eq("id", editingCoupon.id);

      if (error) {
        toast.error("আপডেট ব্যর্থ: " + error.message);
        return;
      }
      toast.success("কুপন আপডেট হয়েছে");
    } else {
      const { error } = await supabase.from("coupons").insert(couponData);

      if (error) {
        toast.error("তৈরি ব্যর্থ: " + error.message);
        return;
      }
      toast.success("কুপন তৈরি হয়েছে");
    }

    setDialogOpen(false);
    resetForm();
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("আপনি কি নিশ্চিত?")) return;

    const { error } = await supabase.from("coupons").delete().eq("id", id);
    if (error) {
      toast.error("মুছে ফেলা ব্যর্থ");
      return;
    }
    toast.success("কুপন মুছে ফেলা হয়েছে");
    fetchData();
  };

  const toggleActive = async (coupon: Coupon) => {
    const { error } = await supabase
      .from("coupons")
      .update({ is_active: !coupon.is_active })
      .eq("id", coupon.id);

    if (error) {
      toast.error("আপডেট ব্যর্থ");
      return;
    }
    fetchData();
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success("কোড কপি হয়েছে");
  };

  return (
    <AdminLayout title="কুপন ম্যানেজমেন্ট" description="ডিসকাউন্ট কুপন যোগ ও পরিচালনা করুন">
      <div className="flex justify-end mb-6">
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              নতুন কুপন
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingCoupon ? "কুপন সম্পাদনা" : "নতুন কুপন যোগ করুন"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>কুপন কোড</Label>
                <div className="flex gap-2">
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="SAVE20"
                  />
                  <Button type="button" variant="outline" onClick={generateCode}>
                    জেনারেট
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>ডিসকাউন্ট টাইপ</Label>
                  <Select value={discountType} onValueChange={(v: "percent" | "amount") => setDiscountType(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">শতাংশ (%)</SelectItem>
                      <SelectItem value="amount">নির্দিষ্ট টাকা (৳)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>মান</Label>
                  <Input
                    type="number"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder={discountType === "percent" ? "20" : "100"}
                  />
                </div>
              </div>

              <div>
                <Label>কোর্স (ঐচ্ছিক)</Label>
                <Select value={courseId} onValueChange={setCourseId}>
                  <SelectTrigger>
                    <SelectValue placeholder="সব কোর্সে প্রযোজ্য" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">সব কোর্সে প্রযোজ্য</SelectItem>
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>সর্বোচ্চ ব্যবহার (ঐচ্ছিক)</Label>
                <Input
                  type="number"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="সীমাহীন"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>শুরুর তারিখ</Label>
                  <DateTimePicker
                    value={validFrom}
                    onChange={setValidFrom}
                    placeholder="শুরু"
                  />
                </div>
                <div>
                  <Label>শেষ তারিখ</Label>
                  <DateTimePicker
                    value={validUntil}
                    onChange={setValidUntil}
                    placeholder="শেষ"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label>সক্রিয়</Label>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>

              <Button onClick={handleSubmit} className="w-full">
                {editingCoupon ? "আপডেট করুন" : "তৈরি করুন"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="w-5 h-5" />
            সব কুপন ({coupons.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center py-8 text-muted-foreground">লোড হচ্ছে...</p>
          ) : coupons.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">কোনো কুপন নেই</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>কোড</TableHead>
                    <TableHead>ডিসকাউন্ট</TableHead>
                    <TableHead>কোর্স</TableHead>
                    <TableHead>ব্যবহার</TableHead>
                    <TableHead>মেয়াদ</TableHead>
                    <TableHead>স্ট্যাটাস</TableHead>
                    <TableHead className="text-right">অ্যাকশন</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <code className="bg-muted px-2 py-1 rounded font-mono">
                            {coupon.code}
                          </code>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => copyCode(coupon.code)}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        {coupon.discount_percent
                          ? `${coupon.discount_percent}%`
                          : `৳${coupon.discount_amount}`}
                      </TableCell>
                      <TableCell>
                        {coupon.course_id
                          ? courses.find((c) => c.id === coupon.course_id)?.name || "অজানা"
                          : "সব কোর্স"}
                      </TableCell>
                      <TableCell>
                        {coupon.used_count}/{coupon.max_uses || "∞"}
                      </TableCell>
                      <TableCell>
                        {coupon.valid_until
                          ? new Date(coupon.valid_until).toLocaleDateString("bn-BD")
                          : "সীমাহীন"}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={coupon.is_active}
                          onCheckedChange={() => toggleActive(coupon)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(coupon)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            onClick={() => handleDelete(coupon.id)}
                          >
                            <Trash2 className="w-4 h-4" />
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
    </AdminLayout>
  );
};

export default AdminCoupons;
