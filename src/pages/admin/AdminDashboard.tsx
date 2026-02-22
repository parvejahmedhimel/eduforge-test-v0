import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/admin/AdminLayout";
import StatCard from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from "@/components/ui/loading-spinner";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Users,
  BookOpen,
  CreditCard,
  FileText,
  TrendingUp,
  Clock,
  CheckCircle,
  BarChart3,
  PieChartIcon,
  Activity,
  Target,
  Sparkles,
} from "lucide-react";

interface Stats {
  totalUsers: number;
  totalCourses: number;
  totalExams: number;
  totalQuestions: number;
  pendingPayments: number;
  verifiedPayments: number;
  totalEnrollments: number;
  totalRevenue: number;
}

interface RecentPayment {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  profiles: { full_name: string | null; unicode_id: string } | null;
  courses: { name: string } | null;
}

interface ChartData {
  name: string;
  value: number;
  date?: string;
}

const COLORS = ['hsl(160, 84%, 39%)', 'hsl(174, 72%, 40%)', 'hsl(199, 89%, 48%)', 'hsl(38, 92%, 50%)', 'hsl(280, 65%, 60%)'];

const AdminDashboard = () => {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalCourses: 0,
    totalExams: 0,
    totalQuestions: 0,
    pendingPayments: 0,
    verifiedPayments: 0,
    totalEnrollments: 0,
    totalRevenue: 0,
  });
  const [recentPayments, setRecentPayments] = useState<RecentPayment[]>([]);
  const [signupData, setSignupData] = useState<ChartData[]>([]);
  const [paymentData, setPaymentData] = useState<ChartData[]>([]);
  const [examData, setExamData] = useState<ChartData[]>([]);
  const [courseEnrollmentData, setCourseEnrollmentData] = useState<ChartData[]>([]);
  const [paymentStatusData, setPaymentStatusData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      // Get date 30 days ago
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const thirtyDaysAgoISO = thirtyDaysAgo.toISOString();

      const [
        { count: usersCount },
        { count: coursesCount },
        { count: examsCount },
        { count: questionsCount },
        { count: pendingCount },
        { count: verifiedCount },
        { count: enrollmentsCount },
        { data: payments },
        { data: allPayments },
        { data: profiles },
        { data: enrollments },
        { data: examAttempts },
        { data: courses },
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("courses").select("*", { count: "exact", head: true }),
        supabase.from("exams").select("*", { count: "exact", head: true }),
        supabase.from("questions").select("*", { count: "exact", head: true }),
        supabase.from("payments").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("payments").select("*", { count: "exact", head: true }).eq("status", "verified"),
        supabase.from("enrollments").select("*", { count: "exact", head: true }),
        supabase
          .from("payments")
          .select("id, amount, status, created_at, profiles(full_name, unicode_id), courses(name)")
          .order("created_at", { ascending: false })
          .limit(5),
        // Get payments for chart
        supabase
          .from("payments")
          .select("amount, status, created_at")
          .gte("created_at", thirtyDaysAgoISO)
          .order("created_at", { ascending: true }),
        // Get signups for chart
        supabase
          .from("profiles")
          .select("created_at")
          .gte("created_at", thirtyDaysAgoISO)
          .order("created_at", { ascending: true }),
        // Get enrollments for chart
        supabase
          .from("enrollments")
          .select("enrolled_at, courses(name)")
          .gte("enrolled_at", thirtyDaysAgoISO)
          .order("enrolled_at", { ascending: true }),
        // Get exam attempts for chart
        supabase
          .from("exam_attempts")
          .select("created_at, score, exams(total_marks)")
          .eq("is_submitted", true)
          .gte("created_at", thirtyDaysAgoISO)
          .order("created_at", { ascending: true }),
        // Get courses with enrollment counts
        supabase
          .from("courses")
          .select("name, enrollments(id)")
          .eq("is_active", true)
          .limit(5),
      ]);

      // Calculate total revenue
      const totalRevenue = allPayments
        ?.filter(p => p.status === "verified")
        .reduce((sum, p) => sum + (p.amount || 0), 0) || 0;

      setStats({
        totalUsers: usersCount || 0,
        totalCourses: coursesCount || 0,
        totalExams: examsCount || 0,
        totalQuestions: questionsCount || 0,
        pendingPayments: pendingCount || 0,
        verifiedPayments: verifiedCount || 0,
        totalEnrollments: enrollmentsCount || 0,
        totalRevenue,
      });

      if (payments) {
        setRecentPayments(payments as unknown as RecentPayment[]);
      }

      // Process signup data by day
      if (profiles) {
        const signupsByDay = processDataByDay(profiles, 'created_at');
        setSignupData(signupsByDay);
      }

      // Process payment data by day
      if (allPayments) {
        const paymentsByDay = processPaymentsByDay(allPayments);
        setPaymentData(paymentsByDay);

        // Payment status distribution
        const statusCounts = {
          verified: allPayments.filter(p => p.status === 'verified').length,
          pending: allPayments.filter(p => p.status === 'pending').length,
          rejected: allPayments.filter(p => p.status === 'rejected').length,
        };
        setPaymentStatusData([
          { name: 'ভেরিফাইড', value: statusCounts.verified },
          { name: 'পেন্ডিং', value: statusCounts.pending },
          { name: 'রিজেক্টেড', value: statusCounts.rejected },
        ]);
      }

      // Process exam attempts by day
      if (examAttempts) {
        const examsByDay = processExamAttemptsByDay(examAttempts);
        setExamData(examsByDay);
      }

      // Process course enrollment data
      if (courses) {
        const courseData = courses.map((course: any) => ({
          name: course.name.length > 15 ? course.name.substring(0, 15) + '...' : course.name,
          value: course.enrollments?.length || 0,
        })).sort((a: ChartData, b: ChartData) => b.value - a.value);
        setCourseEnrollmentData(courseData);
      }

      setLoading(false);
    };

    fetchStats();
  }, []);

  // Helper function to process data by day
  const processDataByDay = (data: any[], dateField: string): ChartData[] => {
    const dayMap: Record<string, number> = {};
    
    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      dayMap[dateStr] = 0;
    }

    data.forEach(item => {
      const date = new Date(item[dateField]);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      if (dayMap[dateStr] !== undefined) {
        dayMap[dateStr]++;
      }
    });

    return Object.entries(dayMap).map(([name, value]) => ({ name, value }));
  };

  // Helper function to process payments by day
  const processPaymentsByDay = (payments: any[]): ChartData[] => {
    const dayMap: Record<string, number> = {};
    
    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      dayMap[dateStr] = 0;
    }

    payments.filter(p => p.status === 'verified').forEach(payment => {
      const date = new Date(payment.created_at);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      if (dayMap[dateStr] !== undefined) {
        dayMap[dateStr] += payment.amount || 0;
      }
    });

    return Object.entries(dayMap).map(([name, value]) => ({ name, value }));
  };

  // Helper function to process exam attempts by day
  const processExamAttemptsByDay = (attempts: any[]): ChartData[] => {
    const dayMap: Record<string, { total: number; count: number }> = {};
    
    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      dayMap[dateStr] = { total: 0, count: 0 };
    }

    attempts.forEach(attempt => {
      const date = new Date(attempt.created_at);
      const dateStr = date.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
      if (dayMap[dateStr] !== undefined) {
        dayMap[dateStr].count++;
        dayMap[dateStr].total += attempt.score || 0;
      }
    });

    return Object.entries(dayMap).map(([name, { count }]) => ({ 
      name, 
      value: count 
    }));
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-sm text-primary font-bold">
            {payload[0].name === 'revenue' ? `৳${payload[0].value.toLocaleString()}` : payload[0].value}
          </p>
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <AdminLayout title="ড্যাশবোর্ড" description="অ্যাডমিন প্যানেল ওভারভিউ">
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="ড্যাশবোর্ড" description="অ্যাডমিন প্যানেল ওভারভিউ">
      {/* Stats Grid - Enhanced */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 p-4 group hover:border-blue-500/40 transition-all duration-300">
          <div className="absolute -top-4 -right-4 w-16 h-16 bg-blue-500/10 rounded-full blur-xl group-hover:bg-blue-500/20 transition-all" />
          <div className="relative z-10">
            <div className="p-2 rounded-lg bg-blue-500/20 w-fit mb-3">
              <Users className="w-5 h-5 text-blue-500" />
            </div>
            <p className="text-2xl md:text-3xl font-bold text-blue-500">{stats.totalUsers}</p>
            <p className="text-sm text-muted-foreground">মোট ইউজার</p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 p-4 group hover:border-purple-500/40 transition-all duration-300">
          <div className="absolute -top-4 -right-4 w-16 h-16 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all" />
          <div className="relative z-10">
            <div className="p-2 rounded-lg bg-purple-500/20 w-fit mb-3">
              <BookOpen className="w-5 h-5 text-purple-500" />
            </div>
            <p className="text-2xl md:text-3xl font-bold text-purple-500">{stats.totalCourses}</p>
            <p className="text-sm text-muted-foreground">মোট কোর্স</p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/10 to-amber-600/5 border border-amber-500/20 p-4 group hover:border-amber-500/40 transition-all duration-300">
          <div className="absolute -top-4 -right-4 w-16 h-16 bg-amber-500/10 rounded-full blur-xl group-hover:bg-amber-500/20 transition-all" />
          <div className="relative z-10">
            <div className="p-2 rounded-lg bg-amber-500/20 w-fit mb-3">
              <Target className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-2xl md:text-3xl font-bold text-amber-500">{stats.totalExams}</p>
            <p className="text-sm text-muted-foreground">মোট পরীক্ষা</p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 p-4 group hover:border-green-500/40 transition-all duration-300">
          <div className="absolute -top-4 -right-4 w-16 h-16 bg-green-500/10 rounded-full blur-xl group-hover:bg-green-500/20 transition-all" />
          <div className="relative z-10">
            <div className="p-2 rounded-lg bg-green-500/20 w-fit mb-3">
              <CreditCard className="w-5 h-5 text-green-500" />
            </div>
            <p className="text-2xl md:text-3xl font-bold text-green-500">৳{stats.totalRevenue.toLocaleString()}</p>
            <p className="text-sm text-muted-foreground">মোট আয়</p>
          </div>
        </div>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard title="মোট প্রশ্ন" value={stats.totalQuestions} icon={FileText} />
        <StatCard
          title="পেন্ডিং পেমেন্ট"
          value={stats.pendingPayments}
          icon={Clock}
          className="border-warning/30"
        />
        <StatCard
          title="ভেরিফাইড পেমেন্ট"
          value={stats.verifiedPayments}
          icon={CheckCircle}
          className="border-success/30"
        />
        <StatCard
          title="মোট এনরোলমেন্ট"
          value={stats.totalEnrollments}
          icon={TrendingUp}
        />
      </div>

      {/* Analytics Charts */}
      <div className="mb-8">
        <Card className="overflow-hidden border-primary/10">
          <CardHeader className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border/50">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  অ্যানালিটিক্স
                  <Sparkles className="w-4 h-4 text-primary/60" />
                </CardTitle>
                <CardDescription>গত ৭ দিনের ডেটা বিশ্লেষণ</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <Tabs defaultValue="signups" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="signups" className="gap-2">
                  <Users className="w-4 h-4" />
                  <span className="hidden sm:inline">সাইনআপ</span>
                </TabsTrigger>
                <TabsTrigger value="payments" className="gap-2">
                  <CreditCard className="w-4 h-4" />
                  <span className="hidden sm:inline">পেমেন্ট</span>
                </TabsTrigger>
                <TabsTrigger value="exams" className="gap-2">
                  <Activity className="w-4 h-4" />
                  <span className="hidden sm:inline">পরীক্ষা</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="signups" className="mt-0">
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={signupData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="signupGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis 
                        dataKey="name" 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                      />
                      <YAxis 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Area 
                        type="monotone" 
                        dataKey="value" 
                        stroke="hsl(199, 89%, 48%)" 
                        strokeWidth={2}
                        fill="url(#signupGradient)" 
                        name="সাইনআপ"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>

              <TabsContent value="payments" className="mt-0">
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={paymentData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="paymentGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(160, 84%, 39%)" stopOpacity={1}/>
                          <stop offset="95%" stopColor="hsl(160, 84%, 39%)" stopOpacity={0.6}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis 
                        dataKey="name" 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                      />
                      <YAxis 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                        tickFormatter={(value) => `৳${value}`}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar 
                        dataKey="value" 
                        fill="url(#paymentGradient)" 
                        radius={[4, 4, 0, 0]}
                        name="revenue"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>

              <TabsContent value="exams" className="mt-0">
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={examData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="examGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(280, 65%, 60%)" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(280, 65%, 60%)" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                      <XAxis 
                        dataKey="name" 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                      />
                      <YAxis 
                        className="text-xs" 
                        tick={{ fill: 'hsl(215, 20%, 55%)' }}
                        axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Area 
                        type="monotone" 
                        dataKey="value" 
                        stroke="hsl(280, 65%, 60%)" 
                        strokeWidth={2}
                        fill="url(#examGradient)" 
                        name="পরীক্ষা"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Payment Status Distribution */}
        <Card className="overflow-hidden border-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-primary" />
              <CardTitle className="text-base">পেমেন্ট স্ট্যাটাস</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {paymentStatusData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(222, 47%, 10%)', 
                      border: '1px solid hsl(222, 30%, 18%)',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36}
                    formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Course Enrollments */}
        <Card className="overflow-hidden border-primary/10">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              <CardTitle className="text-base">টপ কোর্স (এনরোলমেন্ট)</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={courseEnrollmentData} 
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" horizontal={false} />
                  <XAxis 
                    type="number"
                    tick={{ fill: 'hsl(215, 20%, 55%)' }}
                    axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                  />
                  <YAxis 
                    type="category"
                    dataKey="name"
                    width={100}
                    tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 11 }}
                    axisLine={{ stroke: 'hsl(222, 30%, 18%)' }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar 
                    dataKey="value" 
                    fill="hsl(174, 72%, 40%)" 
                    radius={[0, 4, 4, 0]}
                    name="এনরোলমেন্ট"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Payments */}
      <Card className="overflow-hidden border-primary/10">
        <CardHeader className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <CreditCard className="w-5 h-5 text-primary" />
            </div>
            <CardTitle className="text-lg">সাম্প্রতিক পেমেন্ট</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {recentPayments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">কোনো পেমেন্ট নেই</p>
          ) : (
            <div className="space-y-3">
              {recentPayments.map((payment, index) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-muted/50 to-transparent border border-border/50 hover:border-primary/30 transition-all animate-fade-in"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {payment.profiles?.full_name || payment.profiles?.unicode_id || "Unknown"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {payment.courses?.name || "Unknown Course"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primary">৳{payment.amount}</p>
                    <Badge
                      variant={
                        payment.status === "verified"
                          ? "default"
                          : payment.status === "pending"
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {payment.status === "verified"
                        ? "ভেরিফাইড"
                        : payment.status === "pending"
                        ? "পেন্ডিং"
                        : "রিজেক্টেড"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
};

export default AdminDashboard;
