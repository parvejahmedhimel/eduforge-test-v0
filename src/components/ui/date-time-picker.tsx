import * as React from "react";
import { format } from "date-fns";
import { CalendarIcon, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function DateTimePicker({ value, onChange, placeholder = "তারিখ ও সময় নির্বাচন" }: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);
  
  // Parse the value to get date and time
  const dateValue = value ? new Date(value) : undefined;
  const timeValue = dateValue ? format(dateValue, "HH:mm") : "00:00";

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) return;
    
    // Preserve the time from the current value or use default
    const [hours, minutes] = timeValue.split(":").map(Number);
    date.setHours(hours, minutes);
    
    // Format as datetime-local value
    const formattedValue = format(date, "yyyy-MM-dd'T'HH:mm");
    onChange(formattedValue);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = e.target.value;
    if (!time) return;
    
    const [hours, minutes] = time.split(":").map(Number);
    const date = dateValue ? new Date(dateValue) : new Date();
    date.setHours(hours, minutes);
    
    const formattedValue = format(date, "yyyy-MM-dd'T'HH:mm");
    onChange(formattedValue);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !value && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {dateValue ? (
            format(dateValue, "dd/MM/yyyy HH:mm")
          ) : (
            <span>{placeholder}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 bg-background z-50" align="start">
        <Calendar
          mode="single"
          selected={dateValue}
          onSelect={handleDateSelect}
          initialFocus
        />
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <Input
              type="time"
              value={timeValue}
              onChange={handleTimeChange}
              className="w-full"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
