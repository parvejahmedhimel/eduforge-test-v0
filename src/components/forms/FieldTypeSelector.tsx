import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Type,
  AlignLeft,
  Mail,
  Phone,
  Hash,
  Calendar,
  List,
  CircleDot,
  CheckSquare,
} from "lucide-react";

const fieldTypes = [
  { value: "text", label: "টেক্সট", icon: Type, description: "ছোট টেক্সট ইনপুট" },
  { value: "textarea", label: "বড় টেক্সট", icon: AlignLeft, description: "বহু-লাইন টেক্সট" },
  { value: "email", label: "ইমেইল", icon: Mail, description: "ইমেইল ঠিকানা" },
  { value: "phone", label: "ফোন", icon: Phone, description: "ফোন নম্বর" },
  { value: "number", label: "নম্বর", icon: Hash, description: "সংখ্যা ইনপুট" },
  { value: "date", label: "তারিখ", icon: Calendar, description: "তারিখ পিকার" },
  { value: "select", label: "ড্রপডাউন", icon: List, description: "একটি অপশন বাছাই" },
  { value: "radio", label: "রেডিও", icon: CircleDot, description: "একটি অপশন বাছাই" },
  { value: "checkbox", label: "চেকবক্স", icon: CheckSquare, description: "একাধিক অপশন বাছাই" },
];

interface FieldTypeSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

export const FieldTypeSelector = ({ value, onChange }: FieldTypeSelectorProps) => {
  const selected = fieldTypes.find((t) => t.value === value);

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue>
          {selected && (
            <div className="flex items-center gap-2">
              <selected.icon className="h-4 w-4" />
              <span>{selected.label}</span>
            </div>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {fieldTypes.map((type) => (
          <SelectItem key={type.value} value={type.value}>
            <div className="flex items-center gap-2">
              <type.icon className="h-4 w-4" />
              <div>
                <span className="font-medium">{type.label}</span>
                <span className="text-xs text-muted-foreground ml-2">{type.description}</span>
              </div>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
