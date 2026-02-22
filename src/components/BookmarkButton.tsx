import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BookmarkButtonProps {
  isBookmarked: boolean;
  onToggle: () => void;
  size?: "sm" | "default" | "lg" | "icon";
  showText?: boolean;
  className?: string;
}

export function BookmarkButton({
  isBookmarked,
  onToggle,
  size = "sm",
  showText = false,
  className,
}: BookmarkButtonProps) {
  return (
    <Button
      variant="ghost"
      size={size}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "transition-all",
        isBookmarked 
          ? "text-primary hover:text-primary/80" 
          : "text-muted-foreground hover:text-foreground",
        className
      )}
      title={isBookmarked ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
    >
      <Bookmark
        className={cn(
          "h-4 w-4",
          isBookmarked && "fill-current"
        )}
      />
      {showText && (
        <span className="ml-1">
          {isBookmarked ? "বুকমার্ক করা" : "বুকমার্ক"}
        </span>
      )}
    </Button>
  );
}
