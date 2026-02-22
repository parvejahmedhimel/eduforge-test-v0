import { useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";

interface SwipeNavigationOptions {
  routes: string[];
  threshold?: number;
  enabled?: boolean;
}

export const useSwipeNavigation = ({
  routes,
  threshold = 160,
  enabled = true,
}: SwipeNavigationOptions) => {
  const navigate = useNavigate();
  const location = useLocation();
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const getCurrentIndex = useCallback(() => {
    return routes.findIndex((route) => {
      if (route === "/") return location.pathname === "/";
      return location.pathname.startsWith(route);
    });
  }, [location.pathname, routes]);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (!enabled) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, [enabled]);

  const handleTouchEnd = useCallback(
    (e: TouchEvent) => {
      if (!enabled || touchStartX.current === null || touchStartY.current === null) return;

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const deltaX = touchEndX - touchStartX.current;
      const deltaY = touchEndY - touchStartY.current;

      // Only process horizontal swipes (ignore vertical scrolls)
      if (Math.abs(deltaY) > Math.abs(deltaX) * 0.7) {
        touchStartX.current = null;
        touchStartY.current = null;
        return;
      }

      const currentIndex = getCurrentIndex();
      
      if (Math.abs(deltaX) > threshold) {
        // Haptic feedback
        if (navigator.vibrate) {
          navigator.vibrate(10);
        }

        if (deltaX > 0 && currentIndex > 0) {
          // Swipe right - go to previous tab
          navigate(routes[currentIndex - 1]);
        } else if (deltaX < 0 && currentIndex < routes.length - 1) {
          // Swipe left - go to next tab
          navigate(routes[currentIndex + 1]);
        }
      }

      touchStartX.current = null;
      touchStartY.current = null;
    },
    [enabled, getCurrentIndex, navigate, routes, threshold]
  );

  useEffect(() => {
    if (!enabled) return;

    const element = containerRef.current || document.body;
    
    element.addEventListener("touchstart", handleTouchStart, { passive: true });
    element.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      element.removeEventListener("touchstart", handleTouchStart);
      element.removeEventListener("touchend", handleTouchEnd);
    };
  }, [enabled, handleTouchStart, handleTouchEnd]);

  return {
    containerRef,
    currentIndex: getCurrentIndex(),
  };
};

export default useSwipeNavigation;
