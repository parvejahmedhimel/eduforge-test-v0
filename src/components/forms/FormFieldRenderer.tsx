import { Control } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField as FormFieldType } from "@/hooks/useForms";

interface FormFieldRendererProps {
  field: FormFieldType;
  control: Control<any>;
}

export const FormFieldRenderer = ({ field, control }: FormFieldRendererProps) => {
  const options = Array.isArray(field.options) ? (field.options as string[]) : [];

  return (
    <FormField
      control={control}
      name={field.id}
      render={({ field: formField }) => (
        <FormItem>
          <FormLabel>
            {field.label}
            {field.is_required && <span className="text-destructive ml-1">*</span>}
          </FormLabel>
          <FormControl>
            {renderInput(field, formField, options)}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

const renderInput = (
  field: FormFieldType,
  formField: any,
  options: string[]
) => {
  switch (field.field_type) {
    case "textarea":
      return (
        <Textarea
          placeholder={field.placeholder || ""}
          {...formField}
          rows={4}
        />
      );

    case "email":
      return (
        <Input
          type="email"
          placeholder={field.placeholder || "example@email.com"}
          {...formField}
        />
      );

    case "phone":
      return (
        <Input
          type="tel"
          placeholder={field.placeholder || "01XXXXXXXXX"}
          {...formField}
        />
      );

    case "number":
      return (
        <Input
          type="number"
          placeholder={field.placeholder || ""}
          {...formField}
        />
      );

    case "date":
      return (
        <Input
          type="date"
          {...formField}
        />
      );

    case "select":
      return (
        <Select onValueChange={formField.onChange} value={formField.value}>
          <SelectTrigger>
            <SelectValue placeholder={field.placeholder || "বাছাই করুন"} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "radio":
      return (
        <RadioGroup
          onValueChange={formField.onChange}
          value={formField.value}
          className="space-y-2"
        >
          {options.map((option) => (
            <div key={option} className="flex items-center space-x-2">
              <RadioGroupItem value={option} id={`${field.id}-${option}`} />
              <label
                htmlFor={`${field.id}-${option}`}
                className="text-sm font-normal cursor-pointer"
              >
                {option}
              </label>
            </div>
          ))}
        </RadioGroup>
      );

    case "checkbox":
      return (
        <div className="space-y-2">
          {options.map((option) => (
            <div key={option} className="flex items-center space-x-2">
              <Checkbox
                id={`${field.id}-${option}`}
                checked={formField.value?.includes(option)}
                onCheckedChange={(checked) => {
                  const currentValue = formField.value || [];
                  if (checked) {
                    formField.onChange([...currentValue, option]);
                  } else {
                    formField.onChange(
                      currentValue.filter((v: string) => v !== option)
                    );
                  }
                }}
              />
              <label
                htmlFor={`${field.id}-${option}`}
                className="text-sm font-normal cursor-pointer"
              >
                {option}
              </label>
            </div>
          ))}
        </div>
      );

    default:
      return (
        <Input
          type="text"
          placeholder={field.placeholder || ""}
          {...formField}
        />
      );
  }
};
