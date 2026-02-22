import { Badge } from "@/components/ui/badge";
import CourseCard from "@/components/ui/course-card";
import { BookOpen } from "lucide-react";

interface Course {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discounted_price: number | null;
  thumbnail_url: string | null;
  features: string[];
}

interface CourseTypeSectionProps {
  typeName: string;
  typeDescription?: string | null;
  courses: Course[];
  searchQuery?: string;
}

const CourseTypeSection = ({
  typeName,
  typeDescription,
  courses,
  searchQuery,
}: CourseTypeSectionProps) => {
  // Filter courses by search query if provided
  const filteredCourses = searchQuery
    ? courses.filter(
        (course) =>
          course.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (course.description &&
            course.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : courses;

  if (filteredCourses.length === 0) return null;

  return (
    <div className="mb-12">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10">
          <BookOpen className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-xl md:text-2xl font-bold">{typeName}</h2>
          {typeDescription && (
            <p className="text-sm text-muted-foreground">{typeDescription}</p>
          )}
        </div>
        <Badge variant="secondary" className="ml-auto">
          {filteredCourses.length} টি কোর্স
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((course) => (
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
  );
};

export default CourseTypeSection;
