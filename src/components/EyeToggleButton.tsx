import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface EyeToggleButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  size?: "sm" | "default" | "lg";
  className?: string;
}

export function EyeToggleButton({
  isOpen,
  onToggle,
  size = "default",
  className,
}: EyeToggleButtonProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    default: "w-10 h-10",
    lg: "w-12 h-12",
  };

  const iconSizes = {
    sm: "w-4 h-4",
    default: "w-5 h-5",
    lg: "w-6 h-6",
  };

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "rounded-full flex items-center justify-center transition-all duration-300 ease-in-out",
        "border-2 hover:scale-110 active:scale-95",
        isOpen
          ? "bg-primary/10 border-primary text-primary"
          : "bg-muted/50 border-muted-foreground/30 text-muted-foreground hover:border-primary/50 hover:text-primary",
        sizeClasses[size],
        className
      )}
      title={isOpen ? "উত্তর লুকান" : "উত্তর দেখুন"}
    >
      <div className="relative">
        <Eye
          className={cn(
            iconSizes[size],
            "absolute inset-0 transition-all duration-300",
            isOpen ? "opacity-0 scale-75 rotate-90" : "opacity-100 scale-100 rotate-0"
          )}
        />
        <EyeOff
          className={cn(
            iconSizes[size],
            "transition-all duration-300",
            isOpen ? "opacity-100 scale-100 rotate-0" : "opacity-0 scale-75 -rotate-90"
          )}
        />
      </div>
    </button>
  );
}
