import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface CourseCardProps {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  discountedPrice: number | null;
  thumbnailUrl: string | null;
  features?: string[];
  mentorCount?: number;
  examCount?: number;
  className?: string;
}

const CourseCard = ({
  name,
  slug,
  description,
  price,
  discountedPrice,
  thumbnailUrl,
  features = [],
  mentorCount = 0,
  examCount = 0,
  className,
}: CourseCardProps) => {
  const hasDiscount = discountedPrice !== null && discountedPrice < price;
  const finalPrice = hasDiscount ? discountedPrice : price;
  const isFree = finalPrice === 0;
  const discountPercent = hasDiscount && !isFree
    ? Math.round(((price - discountedPrice!) / price) * 100)
    : 0;

  return (
    <Link
      to={`/course/details-course/${slug}`}
      className={cn(
        "group relative bg-card rounded-xl border border-border overflow-hidden transition-all duration-300 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 block cursor-pointer",
        className
      )}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden">
        <img
          src={thumbnailUrl || "/placeholder.svg"}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {isFree ? (
          <Badge className="absolute top-3 left-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white border-0">
            ফ্রি!
          </Badge>
        ) : hasDiscount && (
          <Badge className="absolute top-3 left-3 bg-destructive text-destructive-foreground">
            {discountPercent}% ছাড়
          </Badge>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      {/* Content */}
      <div className="p-5 space-y-4">
        <div>
          <h3 className="text-lg font-semibold line-clamp-2 group-hover:text-primary transition-colors">
            {name}
          </h3>
          {description && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{description}</p>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {mentorCount > 0 && (
            <div className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              <span>{mentorCount} মেন্টর</span>
            </div>
          )}
          {examCount > 0 && (
            <div className="flex items-center gap-1">
              <BookOpen className="w-4 h-4" />
              <span>{examCount} পরীক্ষা</span>
            </div>
          )}
        </div>

        {/* Features preview */}
        {features.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {features.slice(0, 3).map((feature, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {feature}
              </Badge>
            ))}
            {features.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{features.length - 3}
              </Badge>
            )}
          </div>
        )}

        {/* Price & CTA */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <div className="flex items-baseline gap-2">
            {isFree ? (
              <>
                <span className="text-xl font-bold text-green-500">ফ্রি!</span>
                {price > 0 && (
                  <span className="text-sm text-muted-foreground line-through">৳{price}</span>
                )}
              </>
            ) : hasDiscount ? (
              <>
                <span className="text-xl font-bold text-primary">৳{discountedPrice}</span>
                <span className="text-sm text-muted-foreground line-through">৳{price}</span>
              </>
            ) : (
              <span className="text-xl font-bold text-primary">৳{price}</span>
            )}
          </div>
          <Button size="sm" className={cn(
            "hover:opacity-90",
            isFree ? "bg-gradient-to-r from-green-500 to-emerald-600 text-white" : "bg-gradient-primary"
          )}>
            {isFree ? "ফ্রি অ্যাক্সেস" : "বিস্তারিত"}
          </Button>
        </div>
      </div>
    </Link>
  );
};

export default CourseCard;
