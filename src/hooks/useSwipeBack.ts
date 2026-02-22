import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";

interface SwipeBackOptions {
  threshold?: number;
  edgeWidth?: number;
  enabled?: boolean;
}

export const useSwipeBack = ({
  threshold = 100,
  edgeWidth = 30,
  enabled = true,
}: SwipeBackOptions = {}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const startX = useRef(0);
  const startY = useRef(0);
  const isDragging = useRef(false);

  // Pages where swipe back should be disabled
  const disabledPaths = ["/", "/dashboard", "/examportal", "/profile", "/notifications"];
  const isDisabledPage = disabledPaths.includes(location.pathname);

  useEffect(() => {
    if (!enabled || isDisabledPage) return;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      // Only start swipe if touch starts from left edge
      if (touch.clientX <= edgeWidth) {
        startX.current = touch.clientX;
        startY.current = touch.clientY;
        isDragging.current = true;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging.current) return;

      const touch = e.touches[0];
      const deltaX = touch.clientX - startX.current;
      const deltaY = Math.abs(touch.clientY - startY.current);

      // If vertical scroll is more than horizontal, cancel swipe
      if (deltaY > Math.abs(deltaX) * 0.5) {
        isDragging.current = false;
        return;
      }

      // Optional: Add visual feedback here (e.g., page offset)
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isDragging.current) return;

      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - startX.current;

      if (deltaX > threshold) {
        // Trigger haptic feedback if available
        if (navigator.vibrate) {
          navigator.vibrate(10);
        }
        navigate(-1);
      }

      isDragging.current = false;
    };

    document.addEventListener("touchstart", handleTouchStart, { passive: true });
    document.addEventListener("touchmove", handleTouchMove, { passive: true });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [enabled, isDisabledPage, navigate, threshold, edgeWidth]);

  return { isEnabled: enabled && !isDisabledPage };
};
