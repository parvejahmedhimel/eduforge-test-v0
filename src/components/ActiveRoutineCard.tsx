import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, ExternalLink, FileText, Image } from "lucide-react";

interface ActiveRoutine {
  id: string;
  course_id: string;
  title: string;
  url: string;
  courses: { name: string };
}

interface ActiveRoutineCardProps {
  courseIds?: string[];
  showTitle?: boolean;
  compact?: boolean;
}

const ActiveRoutineCard = ({ courseIds, showTitle = true, compact = false }: ActiveRoutineCardProps) => {
  const [routines, setRoutines] = useState<ActiveRoutine[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRoutines = async () => {
      let query = supabase
        .from("active_routines")
        .select("*, courses(name)")
        .order("created_at", { ascending: false });

      if (courseIds && courseIds.length > 0) {
        query = query.in("course_id", courseIds);
      }

      const { data } = await query;
      if (data) {
        setRoutines(data as ActiveRoutine[]);
      }
      setLoading(false);
    };

    fetchRoutines();
  }, [courseIds]);

  const isImage = (url: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
  const isPdf = (url: string) => /\.pdf$/i.test(url);

  if (loading) {
    return (
      <Card>
        <CardContent className={compact ? "p-3" : "p-4"}>
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (routines.length === 0) {
    return null; // Don't show anything if no routines
  }

  if (compact) {
    return (
      <div className="space-y-2">
        {routines.map((routine) => (
          <div
            key={routine.id}
            className="flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                {isPdf(routine.url) ? (
                  <FileText className="w-5 h-5 text-destructive" />
                ) : isImage(routine.url) ? (
                  <Image className="w-5 h-5 text-primary" />
                ) : (
                  <Calendar className="w-5 h-5 text-primary" />
                )}
              </div>
              <div>
                <p className="font-medium text-sm">{routine.title}</p>
                <p className="text-xs text-muted-foreground">{routine.courses.name}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.open(routine.url, "_blank")}
              className="gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              দেখুন
            </Button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      {showTitle && (
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            অ্যাক্টিভ রুটিন
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className={showTitle ? "pt-0" : ""}>
        <div className="space-y-3">
          {routines.map((routine) => (
            <div
              key={routine.id}
              className="flex items-center justify-between p-3 rounded-lg bg-background border border-border"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-primary/10">
                  {isPdf(routine.url) ? (
                    <FileText className="w-5 h-5 text-destructive" />
                  ) : isImage(routine.url) ? (
                    <Image className="w-5 h-5 text-primary" />
                  ) : (
                    <Calendar className="w-5 h-5 text-primary" />
                  )}
                </div>
                <div>
                  <p className="font-medium">{routine.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="secondary" className="text-xs">
                      {routine.courses.name}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {isPdf(routine.url) ? "PDF" : isImage(routine.url) ? "Image" : "Link"}
                    </span>
                  </div>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => window.open(routine.url, "_blank")}
                className="bg-gradient-primary hover:opacity-90 gap-1"
              >
                <ExternalLink className="w-4 h-4" />
                দেখুন
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default ActiveRoutineCard;
