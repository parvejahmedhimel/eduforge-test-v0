import { useState, useEffect } from "react";
import { Clock, Flame } from "lucide-react";

interface DiscountTimerProps {
  endTime: string;
}

const DiscountTimer = ({ endTime }: DiscountTimerProps) => {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(endTime).getTime() - new Date().getTime();

      if (difference <= 0) {
        setIsExpired(true);
        return;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  if (isExpired) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-destructive/20 to-warning/20 border border-destructive/30 rounded-lg p-4 animate-pulse">
      <div className="flex items-center gap-2 mb-3">
        <Flame className="w-5 h-5 text-destructive animate-bounce" />
        <span className="font-semibold text-destructive">ডিসকাউন্ট শেষ হতে বাকি!</span>
      </div>
      <div className="flex gap-3 justify-center">
        <TimeBox value={timeLeft.days} label="দিন" />
        <span className="text-2xl font-bold text-foreground">:</span>
        <TimeBox value={timeLeft.hours} label="ঘণ্টা" />
        <span className="text-2xl font-bold text-foreground">:</span>
        <TimeBox value={timeLeft.minutes} label="মিনিট" />
        <span className="text-2xl font-bold text-foreground">:</span>
        <TimeBox value={timeLeft.seconds} label="সেকেন্ড" />
      </div>
    </div>
  );
};

const TimeBox = ({ value, label }: { value: number; label: string }) => (
  <div className="text-center">
    <div className="bg-background border border-border rounded-lg px-3 py-2 min-w-[50px]">
      <span className="text-xl font-bold text-foreground">
        {value.toString().padStart(2, "0")}
      </span>
    </div>
    <span className="text-xs text-muted-foreground mt-1 block">{label}</span>
  </div>
);

export default DiscountTimer;
