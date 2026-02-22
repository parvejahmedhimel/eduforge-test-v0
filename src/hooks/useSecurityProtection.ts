import { useEffect, useCallback } from "react";

/**
 * Advanced Security Hook for Video Content Protection
 * 
 * IMPORTANT SECURITY NOTES:
 * -------------------------
 * What this CAN do (psychological deterrents):
 * - Disable right-click context menu
 * - Block common DevTools keyboard shortcuts
 * - Show warnings when DevTools is detected
 * - Prevent text selection on sensitive elements
 * - Block drag operations on media
 * 
 * What this CANNOT prevent (technical limitations):
 * - Determined users can always access DevTools via browser menu
 * - Network tab will show requests (including video URLs)
 * - Browser extensions can bypass these protections
 * - Source code is always accessible in browser
 * - Screen recording cannot be prevented
 * 
 * This is a DETERRENT for casual users, not true DRM protection.
 * For real content protection, use a paid DRM service.
 */
export const useSecurityProtection = (enabled: boolean = true) => {
  // Disable right-click context menu
  const handleContextMenu = useCallback((e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    return false;
  }, []);

  // Block common keyboard shortcuts for DevTools and source viewing
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // F12 - DevTools
    if (e.key === "F12") {
      e.preventDefault();
      e.stopPropagation();
      showDevToolsWarning();
      return false;
    }
    
    // Ctrl+Shift+I or Cmd+Option+I - DevTools
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "I" || e.key === "i")) {
      e.preventDefault();
      e.stopPropagation();
      showDevToolsWarning();
      return false;
    }
    
    // Ctrl+Shift+J or Cmd+Option+J - Console
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "J" || e.key === "j")) {
      e.preventDefault();
      e.stopPropagation();
      showDevToolsWarning();
      return false;
    }
    
    // Ctrl+Shift+C or Cmd+Option+C - Element Inspector
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "C" || e.key === "c")) {
      e.preventDefault();
      e.stopPropagation();
      showDevToolsWarning();
      return false;
    }
    
    // Ctrl+U or Cmd+U - View Source
    if ((e.ctrlKey || e.metaKey) && (e.key === "u" || e.key === "U")) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    
    // Ctrl+S or Cmd+S - Save Page
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, []);

  // Prevent text selection on the entire document
  const handleSelectStart = useCallback((e: Event) => {
    const target = e.target as HTMLElement;
    // Allow selection in input fields and textareas
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
      return true;
    }
    // Block selection on video containers
    if (target.closest('[data-video-container]')) {
      e.preventDefault();
      return false;
    }
    return true;
  }, []);

  // Prevent drag operations
  const handleDragStart = useCallback((e: DragEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-video-container]') || target.tagName === "IMG" || target.tagName === "VIDEO") {
      e.preventDefault();
      return false;
    }
    return true;
  }, []);

  // DevTools detection via window size difference
  const detectDevTools = useCallback(() => {
    const threshold = 160;
    const widthThreshold = window.outerWidth - window.innerWidth > threshold;
    const heightThreshold = window.outerHeight - window.innerHeight > threshold;
    
    if (widthThreshold || heightThreshold) {
      showDevToolsWarning();
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    // Add event listeners
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("selectstart", handleSelectStart);
    document.addEventListener("dragstart", handleDragStart);
    window.addEventListener("resize", detectDevTools);

    // Initial DevTools check
    detectDevTools();

    // Periodic DevTools check
    const intervalId = setInterval(detectDevTools, 1000);

    // Cleanup
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("selectstart", handleSelectStart);
      document.removeEventListener("dragstart", handleDragStart);
      window.removeEventListener("resize", detectDevTools);
      clearInterval(intervalId);
    };
  }, [enabled, handleContextMenu, handleKeyDown, handleSelectStart, handleDragStart, detectDevTools]);
};

// Display a warning in the console when DevTools is detected
function showDevToolsWarning() {
  console.clear();
  console.log(
    "%c⛔ সতর্কতা! WARNING! ⛔",
    "color: red; font-size: 48px; font-weight: bold; text-shadow: 2px 2px 4px #000;"
  );
  console.log(
    "%cএই ব্রাউজার ফিচার ডেভেলপারদের জন্য।",
    "font-size: 18px; color: #ff6600; font-weight: bold;"
  );
  console.log(
    "%cকোনো স্ক্রিপ্ট বা কোড এখানে পেস্ট করলে আপনার অ্যাকাউন্ট হ্যাক হতে পারে!",
    "font-size: 16px; color: #ff3333;"
  );
  console.log(
    "%c⚠️ This is a browser feature for developers.",
    "font-size: 14px; color: #666;"
  );
  console.log(
    "%cPasting scripts here could compromise your account!",
    "font-size: 14px; color: #666;"
  );
}

export default useSecurityProtection;
