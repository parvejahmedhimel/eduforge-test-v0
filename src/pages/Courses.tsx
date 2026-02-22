import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/layout/Layout";
import CourseTypeSection from "@/components/courses/CourseTypeSection";
import CourseCard from "@/components/ui/course-card";
import { CourseCardSkeletonGrid } from "@/components/skeletons/CourseCardSkeleton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, BookOpen, Archive, X, Layers } from "lucide-react";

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
  is_active: boolean;
  course_type_id: string | null;
}

const Courses = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courseTypes, setCourseTypes] = useState<CourseType[]>([]);
  const [activeCourses, setActiveCourses] = useState<Course[]>([]);
  const [inactiveCourses, setInactiveCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const selectedTypeSlug = searchParams.get("type");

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
          .order("created_at", { ascending: false }),
      ]);

      if (typesRes.data) {
        setCourseTypes(typesRes.data);
      }

      if (coursesRes.data) {
        const formatCourse = (c: any) => ({
          ...c,
          features: Array.isArray(c.features)
            ? (c.features as unknown[]).map((f) => String(f))
            : [],
        });

        const active = coursesRes.data.filter((c) => c.is_active).map(formatCourse);
        const inactive = coursesRes.data.filter((c) => !c.is_active).map(formatCourse);

        setActiveCourses(active);
        setInactiveCourses(inactive);
      }
      setLoading(false);
    };

    fetchData();
  }, []);

  // Get filtered courses based on selected type
  const getFilteredCourses = () => {
    if (selectedTypeSlug) {
      const selectedType = courseTypes.find((t) => t.slug === selectedTypeSlug);
      if (selectedType) {
        return activeCourses.filter((c) => c.course_type_id === selectedType.id);
      }
    }
    return activeCourses;
  };

  // Get courses grouped by type
  const getCoursesByType = (typeId: string) => {
    return activeCourses.filter((c) => c.course_type_id === typeId);
  };

  // Get uncategorized courses
  const uncategorizedCourses = activeCourses.filter((c) => !c.course_type_id);

  const filteredCourses = getFilteredCourses();

  // Apply search filter
  const searchFilteredCourses = searchQuery
    ? filteredCourses.filter(
        (course) =>
          course.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (course.description &&
            course.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : filteredCourses;

  const clearTypeFilter = () => {
    setSearchParams({});
  };

  const selectedType = courseTypes.find((t) => t.slug === selectedTypeSlug);

  return (
    <Layout>
      <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4">
          {/* Header */}
          <div className="text-center mb-12">
            <Badge variant="secondary" className="mb-4">
              <BookOpen className="w-4 h-4 mr-2" />
              সকল কোর্স
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              আমাদের <span className="gradient-text">কোর্সসমূহ</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              HSC থেকে শুরু করে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত সব ধরনের কোর্স পাবেন এখানে
            </p>
          </div>

          {/* Type Filter Tabs */}
          {courseTypes.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              <Button
                variant={!selectedTypeSlug ? "default" : "outline"}
                size="sm"
                onClick={clearTypeFilter}
                className={!selectedTypeSlug ? "bg-gradient-primary" : ""}
              >
                <Layers className="w-4 h-4 mr-2" />
                সব কোর্স
              </Button>
              {courseTypes.map((type) => (
                <Button
                  key={type.id}
                  variant={selectedTypeSlug === type.slug ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSearchParams({ type: type.slug })}
                  className={selectedTypeSlug === type.slug ? "bg-gradient-primary" : ""}
                >
                  {type.name}
                  <Badge variant="secondary" className="ml-2 bg-background/20">
                    {getCoursesByType(type.id).length}
                  </Badge>
                </Button>
              ))}
            </div>
          )}

          {/* Search & Filter */}
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="কোর্স খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-12"
              />
            </div>
            {selectedTypeSlug && (
              <Button variant="outline" onClick={clearTypeFilter}>
                <X className="w-4 h-4 mr-2" />
                ফিল্টার বাতিল
              </Button>
            )}
          </div>

          {/* Results Count */}
          <div className="mb-6 flex items-center gap-2">
            <p className="text-muted-foreground">
              {searchFilteredCourses.length} টি সক্রিয় কোর্স পাওয়া গেছে
            </p>
            {selectedType && (
              <Badge variant="secondary">{selectedType.name}</Badge>
            )}
          </div>

          {/* Courses Display */}
          {loading ? (
            <CourseCardSkeletonGrid count={6} />
          ) : selectedTypeSlug ? (
            // Show filtered courses when a type is selected
            searchFilteredCourses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {searchFilteredCourses.map((course) => (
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
            ) : (
              <div className="text-center py-20">
                <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">কোনো কোর্স পাওয়া যায়নি</h3>
                <p className="text-muted-foreground">
                  {searchQuery
                    ? "আপনার সার্চ অনুযায়ী কোনো কোর্স পাওয়া যায়নি"
                    : "এই ক্যাটাগরিতে কোনো কোর্স নেই"}
                </p>
              </div>
            )
          ) : (
            // Show courses grouped by type when no filter
            <>
              {courseTypes.map((type) => {
                const typeCourses = getCoursesByType(type.id);
                if (typeCourses.length === 0) return null;

                return (
                  <CourseTypeSection
                    key={type.id}
                    typeName={type.name}
                    typeDescription={type.description}
                    courses={typeCourses}
                    searchQuery={searchQuery}
                  />
                );
              })}

              {/* Uncategorized courses */}
              {uncategorizedCourses.length > 0 && (
                <CourseTypeSection
                  typeName="অন্যান্য কোর্স"
                  typeDescription="ক্যাটাগরি ছাড়া কোর্সসমূহ"
                  courses={uncategorizedCourses}
                  searchQuery={searchQuery}
                />
              )}

              {/* No courses found */}
              {activeCourses.length === 0 && (
                <div className="text-center py-20">
                  <BookOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">কোনো কোর্স পাওয়া যায়নি</h3>
                  <p className="text-muted-foreground">শীঘ্রই নতুন কোর্স যোগ করা হবে</p>
                </div>
              )}
            </>
          )}

          {/* Inactive Courses Section */}
          {!loading && inactiveCourses.length > 0 && !selectedTypeSlug && (
            <div className="mt-16">
              <div className="border-t border-border pt-12">
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-2 rounded-lg bg-muted">
                    <Archive className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">নিষ্ক্রিয় কোর্স</h2>
                    <p className="text-sm text-muted-foreground">
                      এই কোর্সগুলো বর্তমানে চালু নেই
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {inactiveCourses.map((course) => (
                    <div key={course.id} className="relative opacity-60">
                      <div className="absolute inset-0 z-10 flex items-center justify-center">
                        <Badge variant="secondary" className="bg-muted/90 backdrop-blur-sm">
                          নিষ্ক্রিয়
                        </Badge>
                      </div>
                      <div className="pointer-events-none">
                        <CourseCard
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
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Courses;
