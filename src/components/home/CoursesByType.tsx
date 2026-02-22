import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import CourseCard from "@/components/ui/course-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, BookOpen } from "lucide-react";
import { CourseCardSkeletonGrid } from "@/components/skeletons/CourseCardSkeleton";

interface CourseType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
}

interface Course {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discounted_price: number | null;
  thumbnail_url: string | null;
  features: string[];
  course_type_id: string | null;
}

const CoursesByType = () => {
  const [courseTypes, setCourseTypes] = useState<CourseType[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [typesRes, coursesRes] = await Promise.all([
        supabase
          .from("course_types")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true }),
        supabase
          .from("courses")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
      ]);

      if (typesRes.data) {
        setCourseTypes(typesRes.data);
      }

      if (coursesRes.data) {
        setCourses(
          coursesRes.data.map((c: any) => ({
            ...c,
            features: Array.isArray(c.features)
              ? (c.features as unknown[]).map((f) => String(f))
              : [],
          }))
        );
      }

      setLoading(false);
    };

    fetchData();
  }, []);

  // Group courses by type
  const getCoursesByType = (typeId: string) => {
    return courses.filter((c) => c.course_type_id === typeId);
  };

  // Get uncategorized courses
  const uncategorizedCourses = courses.filter((c) => !c.course_type_id);

  if (loading) {
    return (
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="mb-12">
            <div className="h-8 w-48 bg-muted rounded animate-pulse mb-4" />
            <div className="h-4 w-64 bg-muted rounded animate-pulse" />
          </div>
          <CourseCardSkeletonGrid count={3} />
        </div>
      </section>
    );
  }

  // If no course types exist, show all courses
  if (courseTypes.length === 0) {
    if (courses.length === 0) return null;

    return (
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-4">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-2">
                জনপ্রিয় <span className="gradient-text">কোর্সসমূহ</span>
              </h2>
              <p className="text-muted-foreground">
                আমাদের সবচেয়ে জনপ্রিয় কোর্সগুলো দেখুন
              </p>
            </div>
            <Link to="/courses">
              <Button variant="outline">
                সকল কোর্স দেখুন
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 6).map((course) => (
              <CourseCard
                key={course.id}
                id={course.id}
                name={course.name}
                slug={course.slug}
                description={course.description}
                price={Number(course.price)}
                discountedPrice={
                  course.discounted_price ? Number(course.discounted_price) : null
                }
                thumbnailUrl={course.thumbnail_url}
                features={course.features}
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {courseTypes.map((type) => {
        const typeCourses = getCoursesByType(type.id);
        if (typeCourses.length === 0) return null;

        return (
          <section key={type.id} className="py-16">
            <div className="container mx-auto px-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <Badge
                      variant="secondary"
                      className="px-3 py-1 bg-primary/10 text-primary border-0"
                    >
                      {type.name}
                    </Badge>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-bold">
                    <span className="gradient-text">{type.name}</span> কোর্সসমূহ
                  </h2>
                  {type.description && (
                    <p className="text-muted-foreground mt-1">
                      {type.description}
                    </p>
                  )}
                </div>
                <Link to={`/courses?type=${type.slug}`}>
                  <Button variant="outline" size="sm">
                    সকল {type.name} কোর্স
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {typeCourses.slice(0, 3).map((course) => (
                  <CourseCard
                    key={course.id}
                    id={course.id}
                    name={course.name}
                    slug={course.slug}
                    description={course.description}
                    price={Number(course.price)}
                    discountedPrice={
                      course.discounted_price
                        ? Number(course.discounted_price)
                        : null
                    }
                    thumbnailUrl={course.thumbnail_url}
                    features={course.features}
                  />
                ))}
              </div>

              {typeCourses.length > 3 && (
                <div className="text-center mt-8">
                  <Link to={`/courses?type=${type.slug}`}>
                    <Button variant="ghost">
                      আরও {typeCourses.length - 3} টি কোর্স দেখুন
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </section>
        );
      })}

      {/* Uncategorized courses */}
      {uncategorizedCourses.length > 0 && (
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold">
                  অন্যান্য <span className="gradient-text">কোর্সসমূহ</span>
                </h2>
                <p className="text-muted-foreground mt-1">
                  আরও কিছু জনপ্রিয় কোর্স
                </p>
              </div>
              <Link to="/courses">
                <Button variant="outline" size="sm">
                  সকল কোর্স
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {uncategorizedCourses.slice(0, 3).map((course) => (
                <CourseCard
                  key={course.id}
                  id={course.id}
                  name={course.name}
                  slug={course.slug}
                  description={course.description}
                  price={Number(course.price)}
                  discountedPrice={
                    course.discounted_price
                      ? Number(course.discounted_price)
                      : null
                  }
                  thumbnailUrl={course.thumbnail_url}
                  features={course.features}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
};

export default CoursesByType;
