import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface PullToRefreshIndicatorProps {
  pullDistance: number;
  isRefreshing: boolean;
  pullProgress: number;
}

export const PullToRefreshIndicator = ({
  pullDistance,
  isRefreshing,
  pullProgress,
}: PullToRefreshIndicatorProps) => {
  if (pullDistance === 0 && !isRefreshing) return null;

  return (
    <div
      className="absolute left-1/2 -translate-x-1/2 z-50 flex items-center justify-center transition-all duration-200"
      style={{
        top: Math.min(pullDistance, 80) - 40,
        opacity: pullProgress,
      }}
    >
      <div
        className={cn(
          "w-10 h-10 rounded-full bg-card border border-border shadow-lg flex items-center justify-center",
          isRefreshing && "animate-pulse"
        )}
      >
        <RefreshCw
          className={cn(
            "w-5 h-5 text-primary transition-transform duration-200",
            isRefreshing && "animate-spin"
          )}
          style={{
            transform: isRefreshing 
              ? undefined 
              : `rotate(${pullProgress * 360}deg)`,
          }}
        />
      </div>
    </div>
  );
};
