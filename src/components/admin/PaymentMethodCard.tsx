import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { 
  Trash2, 
  Globe, 
  Package, 
  Smartphone,
  CreditCard,
  Wallet,
  Building2,
  ToggleLeft,
  ToggleRight
} from "lucide-react";

interface PaymentMethodCardProps {
  id: string;
  method: string;
  accountNumber: string;
  accountName: string | null;
  paymentType: string;
  isActive: boolean;
  courseId: string | null;
  courseName: string;
  customMethodName: string | null;
  onToggle: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
}

const getMethodIcon = (method: string) => {
  switch (method.toLowerCase()) {
    case "bkash":
      return (
        <div className="w-10 h-10 rounded-xl bg-[#E2136E]/20 flex items-center justify-center">
          <span className="text-[#E2136E] font-bold text-sm">bK</span>
        </div>
      );
    case "nagad":
      return (
        <div className="w-10 h-10 rounded-xl bg-[#F6921E]/20 flex items-center justify-center">
          <span className="text-[#F6921E] font-bold text-sm">N</span>
        </div>
      );
    case "rocket":
      return (
        <div className="w-10 h-10 rounded-xl bg-[#8B3A9B]/20 flex items-center justify-center">
          <span className="text-[#8B3A9B] font-bold text-sm">R</span>
        </div>
      );
    default:
      return (
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
          <Wallet className="w-5 h-5 text-primary" />
        </div>
      );
  }
};

const getMethodColor = (method: string) => {
  switch (method.toLowerCase()) {
    case "bkash":
      return "border-[#E2136E]/30 hover:border-[#E2136E]/50";
    case "nagad":
      return "border-[#F6921E]/30 hover:border-[#F6921E]/50";
    case "rocket":
      return "border-[#8B3A9B]/30 hover:border-[#8B3A9B]/50";
    default:
      return "border-primary/30 hover:border-primary/50";
  }
};

const getPaymentTypeLabel = (type: string) => {
  switch (type) {
    case "send_money":
      return { label: "সেন্ড মানি", icon: Smartphone };
    case "payment":
      return { label: "পেমেন্ট", icon: CreditCard };
    case "cashout":
      return { label: "ক্যাশ আউট", icon: Building2 };
    default:
      return { label: type, icon: Wallet };
  }
};

const PaymentMethodCard = ({
  id,
  method,
  accountNumber,
  accountName,
  paymentType,
  isActive,
  courseId,
  courseName,
  customMethodName,
  onToggle,
  onDelete,
}: PaymentMethodCardProps) => {
  const displayName = method === "other" && customMethodName 
    ? customMethodName 
    : method.charAt(0).toUpperCase() + method.slice(1);
  
  const paymentTypeInfo = getPaymentTypeLabel(paymentType);
  const PaymentTypeIcon = paymentTypeInfo.icon;
  const isGlobal = !courseId;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border-2 bg-card transition-all duration-300",
        getMethodColor(method),
        !isActive && "opacity-60"
      )}
    >
      {/* Status indicator line */}
      <div 
        className={cn(
          "absolute left-0 top-0 bottom-0 w-1 transition-colors",
          isActive ? "bg-success" : "bg-muted-foreground/30"
        )}
      />

      <div className="p-4 pl-5">
        <div className="flex items-start gap-4">
          {/* Method Icon */}
          {getMethodIcon(method)}

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Header Row */}
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h4 className="font-semibold text-foreground">{displayName}</h4>
              
              {/* Payment Type Badge */}
              <Badge variant="secondary" className="gap-1 text-xs">
                <PaymentTypeIcon className="w-3 h-3" />
                {paymentTypeInfo.label}
              </Badge>

              {/* Scope Badge */}
              {isGlobal ? (
                <Badge className="gap-1 text-xs bg-primary/10 text-primary border-primary/20 hover:bg-primary/20">
                  <Globe className="w-3 h-3" />
                  Global
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 text-xs border-warning/30 text-warning bg-warning/10">
                  <Package className="w-3 h-3" />
                  {courseName}
                </Badge>
              )}
            </div>

            {/* Account Info */}
            <div className="space-y-0.5">
              <p className="text-sm font-mono text-foreground/80 tracking-wide">
                {accountNumber}
              </p>
              {accountName && (
                <p className="text-xs text-muted-foreground">
                  {accountName}
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Status Toggle */}
            <div className="flex items-center gap-2">
              <span className={cn(
                "text-xs font-medium transition-colors",
                isActive ? "text-success" : "text-muted-foreground"
              )}>
                {isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
              </span>
              <Switch
                checked={isActive}
                onCheckedChange={(checked) => onToggle(id, checked)}
                className="data-[state=checked]:bg-success"
              />
            </div>

            {/* Delete Button */}
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              onClick={() => onDelete(id)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentMethodCard;
