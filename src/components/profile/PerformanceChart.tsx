import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts";
import { TrendingUp, Target, Award } from "lucide-react";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

interface PerformanceData {
  date: string;
  score: number;
  examName: string;
  percentage: number;
}

interface PerformanceChartProps {
  userId: string;
}

const PerformanceChart = ({ userId }: PerformanceChartProps) => {
  const [data, setData] = useState<PerformanceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    avgScore: 0,
    totalExams: 0,
    bestScore: 0,
  });

  useEffect(() => {
    const fetchPerformance = async () => {
      const { data: attempts, error } = await supabase
        .from("exam_attempts")
        .select(`
          score,
          created_at,
          is_submitted,
          exams (
            name,
            total_marks
          )
        `)
        .eq("user_id", userId)
        .eq("is_submitted", true)
        .order("created_at", { ascending: true })
        .limit(20);

      if (!error && attempts) {
        const chartData = attempts.map((attempt: any) => ({
          date: format(new Date(attempt.created_at), "dd MMM", { locale: bn }),
          score: attempt.score || 0,
          examName: attempt.exams?.name || "পরীক্ষা",
          percentage: attempt.exams?.total_marks 
            ? Math.round((attempt.score / attempt.exams.total_marks) * 100) 
            : 0,
        }));

        setData(chartData);

        // Calculate stats
        if (chartData.length > 0) {
          const scores = chartData.map(d => d.percentage);
          setStats({
            avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
            totalExams: chartData.length,
            bestScore: Math.max(...scores),
          });
        }
      }
      setLoading(false);
    };

    fetchPerformance();
  }, [userId]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="h-48 flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">লোড হচ্ছে...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            পারফরম্যান্স চার্ট
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            এখনো কোনো পরীক্ষার ফলাফল নেই
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          পারফরম্যান্স চার্ট
        </CardTitle>
        <CardDescription>আপনার সাম্প্রতিক পরীক্ষার ফলাফল</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Stats Summary */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 rounded-lg bg-muted/50">
            <Target className="w-5 h-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold text-primary">{stats.avgScore}%</p>
            <p className="text-xs text-muted-foreground">গড় স্কোর</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-muted/50">
            <Award className="w-5 h-5 mx-auto mb-1 text-success" />
            <p className="text-2xl font-bold text-success">{stats.bestScore}%</p>
            <p className="text-xs text-muted-foreground">সর্বোচ্চ</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-muted/50">
            <TrendingUp className="w-5 h-5 mx-auto mb-1 text-secondary-foreground" />
            <p className="text-2xl font-bold">{stats.totalExams}</p>
            <p className="text-xs text-muted-foreground">মোট পরীক্ষা</p>
          </div>
        </div>

        {/* Chart */}
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="date" 
                className="text-xs"
                tick={{ fontSize: 10 }}
              />
              <YAxis 
                domain={[0, 100]}
                className="text-xs"
                tick={{ fontSize: 10 }}
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as PerformanceData;
                    return (
                      <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                        <p className="font-medium text-sm">{item.examName}</p>
                        <p className="text-xs text-muted-foreground">{item.date}</p>
                        <p className="text-sm font-bold text-primary mt-1">
                          {item.percentage}%
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="percentage"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorScore)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default PerformanceChart;
