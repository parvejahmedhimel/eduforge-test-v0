import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Target, BookOpen, Library, Activity, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useQuestionBankAccess } from "@/hooks/useQuestionBankAccess";
import { useATCAccess } from "@/hooks/useATCAccess";
import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface NavItem {
  href: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  isProfile?: boolean;
  requiresAuth?: boolean;
  conditionalRender?: boolean;
}

const MobileBottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, cachedSession } = useAuth();
  const { isOnline } = useOnlineStatus();
  const { accessibleTypes } = useQuestionBankAccess();
  const { hasAccess: hasATCAccess } = useATCAccess();
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  
  // Use either real user or cached session for auth state
  const isAuthenticated = !!user || !!cachedSession;

  // Build nav items dynamically based on ATC and question bank access
  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [
      { href: "/dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard, requiresAuth: true },
      { href: "/examportal", label: "পরীক্ষা", icon: Target, requiresAuth: true },
      { href: "/your-courses", label: "কোর্স", icon: BookOpen, requiresAuth: true },
    ];

    // ATC tab - only show if user has ATC-enabled courses
    if (hasATCAccess) {
      items.push({ 
        href: "/atc", 
        label: "ATC", 
        icon: Activity, 
        requiresAuth: true 
      });
    }

    // Question Bank logic:
    // - If only 1 type accessible: show that type's name and direct link
    // - If multiple types accessible: show "QB" with link to listing page
    if (accessibleTypes.length === 1) {
      const singleType = accessibleTypes[0];
      items.push({ 
        href: `/question-bank/${singleType.slug}`, 
        label: singleType.name, 
        icon: Library, 
        requiresAuth: true 
      });
    } else if (accessibleTypes.length > 1) {
      items.push({ 
        href: `/question-bank`, 
        label: "QB", 
        icon: Library, 
        requiresAuth: true 
      });
    }

    // Offline QB shortcut (only show when offline)
    if (!isOnline) {
      items.push({
        href: "/questionbank?status=offline",
        label: "Offline QB",
        icon: WifiOff,
        requiresAuth: false,
      });
    }

    return items;
  }, [isAuthenticated, accessibleTypes, hasATCAccess, isOnline]);

  // Update active index based on route
  useEffect(() => {
    const currentPath = location.pathname;
    const index = navItems.findIndex(item => {
      const itemPath = item.href.split("?")[0];
      if (item.href === "/dashboard") return currentPath === "/dashboard";
      if (item.href === "/your-courses") return currentPath === "/your-courses";
      return currentPath.startsWith(itemPath);
    });
    setActiveIndex(index >= 0 ? index : -1);
  }, [location.pathname, navItems]);

  const isActive = (href: string) => {
    const itemPath = href.split("?")[0];
    if (href === "/dashboard") return location.pathname === "/dashboard";
    if (href === "/your-courses") return location.pathname === "/your-courses";
    return location.pathname.startsWith(itemPath);
  };

  // Swipe navigation handlers
  const handleTouchStart = useCallback((e: TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback(
    (e: TouchEvent) => {
      if (touchStartX.current === null || touchStartY.current === null) return;

      // Disable swipe navigation on exam-related pages
      const currentPath = location.pathname;
      if (currentPath.includes("/examportal") || currentPath.includes("/exams/")) {
        touchStartX.current = null;
        touchStartY.current = null;
        return;
      }

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const deltaX = touchEndX - touchStartX.current;
      const deltaY = touchEndY - touchStartY.current;

      // Only process horizontal swipes (strict: ignore if any significant vertical movement)
      if (Math.abs(deltaY) > Math.abs(deltaX) * 0.3) {
        touchStartX.current = null;
        touchStartY.current = null;
        return;
      }

      const SWIPE_THRESHOLD = 160;
      
      if (Math.abs(deltaX) > SWIPE_THRESHOLD) {
        // Haptic feedback
        if (navigator.vibrate) {
          navigator.vibrate(12);
        }

        const routes = navItems.map((item) => 
          item.requiresAuth && !isAuthenticated ? "/login" : item.href
        );

        if (deltaX > 0 && activeIndex > 0) {
          // Swipe right - go to previous tab
          navigate(routes[activeIndex - 1]);
        } else if (deltaX < 0 && activeIndex < routes.length - 1) {
          // Swipe left - go to next tab
          navigate(routes[activeIndex + 1]);
        }
      }

      touchStartX.current = null;
      touchStartY.current = null;
    },
    [activeIndex, navigate, navItems, isAuthenticated, location.pathname]
  );

  // Add swipe listeners
  useEffect(() => {
    document.addEventListener("touchstart", handleTouchStart, { passive: true });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchEnd]);

  // Haptic feedback on click
  const triggerHaptic = useCallback(() => {
    if (navigator.vibrate) {
      navigator.vibrate(8);
    }
  }, []);

  // Hide on certain pages
  const hiddenPages = ["/login", "/register"];
  if (hiddenPages.some(page => location.pathname.startsWith(page))) {
    return null;
  }

  // Hide on exam pages
  if (location.pathname.includes("/exam/") && !location.pathname.includes("/details")) {
    return null;
  }


  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border/50 safe-area-bottom" data-tour="bottom-nav">
      {/* Active indicator bar */}
      {activeIndex >= 0 && (
        <div 
          className="absolute top-0 h-0.5 bg-primary transition-all duration-300 ease-out rounded-full"
          style={{
            width: `${100 / navItems.length}%`,
            left: `${(activeIndex * 100) / navItems.length}%`,
          }}
        />
      )}
      
      <div className="flex items-center justify-around h-16 px-2">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          
          // If requires auth and not authenticated (no user and no cached session), redirect to login
          const href = item.requiresAuth && !isAuthenticated ? "/login" : item.href;
          
          return (
            <Link
              key={item.href}
              to={href}
              onClick={triggerHaptic}
              className={cn(
                "relative flex flex-col items-center justify-center flex-1 h-full",
                "transition-all duration-200 active:scale-95 touch-target no-select",
                active 
                  ? "text-primary" 
                  : "text-muted-foreground active:text-foreground"
              )}
            >
              <div className={cn(
                "relative p-2 rounded-xl transition-all duration-200",
                active && "bg-primary/10"
              )}>
                {Icon && (
                  <Icon className={cn(
                    "w-5 h-5 transition-all duration-200",
                    active && "scale-110"
                  )} />
                )}
              </div>
              <span className={cn(
                "text-[10px] mt-0.5 font-medium transition-all",
                active && "font-semibold"
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
