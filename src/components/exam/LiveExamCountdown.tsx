import { useState, useEffect } from "react";
import { Clock, Timer } from "lucide-react";

interface LiveExamCountdownProps {
  endTime: string;
  variant?: "compact" | "full";
}

const LiveExamCountdown = ({ endTime, variant = "compact" }: LiveExamCountdownProps) => {
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(endTime).getTime() - Date.now();

      if (difference <= 0) {
        setIsExpired(true);
        return;
      }

      setTimeLeft({
        hours: Math.floor(difference / (1000 * 60 * 60)),
        minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((difference % (1000 * 60)) / 1000),
      });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  if (isExpired) {
    return (
      <span className="text-xs text-destructive font-medium">সময় শেষ</span>
    );
  }

  if (variant === "compact") {
    return (
      <div className="flex items-center gap-1 text-xs text-destructive animate-pulse">
        <Timer className="w-3 h-3" />
        <span className="font-mono font-medium">
          {timeLeft.hours > 0 && `${timeLeft.hours}h `}
          {timeLeft.minutes}m {timeLeft.seconds}s
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-sm text-destructive">
      <Clock className="w-4 h-4" />
      <span className="font-medium">শেষ হতে বাকি:</span>
      <div className="flex gap-1 font-mono">
        {timeLeft.hours > 0 && (
          <span className="bg-destructive/10 px-2 py-1 rounded">
            {timeLeft.hours.toString().padStart(2, "0")}h
          </span>
        )}
        <span className="bg-destructive/10 px-2 py-1 rounded">
          {timeLeft.minutes.toString().padStart(2, "0")}m
        </span>
        <span className="bg-destructive/10 px-2 py-1 rounded">
          {timeLeft.seconds.toString().padStart(2, "0")}s
        </span>
      </div>
    </div>
  );
};

export default LiveExamCountdown;
