import { useEffect, useState, useCallback } from "react";
import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";

interface WelcomeTourProps {
  forceStart?: boolean;
  onComplete?: () => void;
}

const WelcomeTour = ({ forceStart = false, onComplete }: WelcomeTourProps) => {
  const { user, profile } = useAuth();
  const isMobile = useIsMobile();
  const [hasStarted, setHasStarted] = useState(false);

  const markTourComplete = useCallback(async () => {
    if (!user) return;
    
    try {
      // Update database
      await supabase
        .from("profiles")
        .update({ has_completed_tour: true })
        .eq("user_id", user.id);
      
      // Also save to localStorage as fallback for offline
      localStorage.setItem(`tour_completed_${user.id}`, "true");
    } catch (error) {
      console.error("Error marking tour complete:", error);
      // Save to localStorage even if DB fails
      localStorage.setItem(`tour_completed_${user.id}`, "true");
    }
    
    onComplete?.();
  }, [user, onComplete]);

  const startTour = useCallback(() => {
    const desktopSteps: DriveStep[] = [
      {
        element: '[data-tour="profile-section"]',
        popover: {
          title: "আপনার প্রোফাইল 👤",
          description: "এখানে আপনার প্রোফাইল দেখুন ও এডিট করুন। প্রোফাইল ছবি, নাম, ক্লাস আপডেট করতে পারবেন।",
          side: "bottom",
          align: "start",
        },
      },
      {
        element: '[data-tour="stats-section"]',
        popover: {
          title: "পারফরম্যান্স সামারি 📊",
          description: "আপনার কোর্স, পরীক্ষা ও নম্বরের সামারি এখানে দেখুন। এক নজরে সব তথ্য!",
          side: "bottom",
          align: "center",
        },
      },
      {
        element: '[data-tour="exam-portal-btn"]',
        popover: {
          title: "পরীক্ষা পোর্টাল 🎯",
          description: "এখান থেকে সব পরীক্ষায় অংশগ্রহণ করুন। লাইভ পরীক্ষা, প্র্যাকটিস পরীক্ষা সবকিছু এখানে!",
          side: "bottom",
          align: "end",
        },
      },
      {
        element: '[data-tour="courses-section"]',
        popover: {
          title: "আপনার কোর্স 📚",
          description: "আপনার এনরোল করা কোর্সগুলো এখানে দেখুন। ভিডিও দেখুন, রুটিন ফলো করুন।",
          side: "top",
          align: "center",
        },
      },
    ];

    const mobileSteps: DriveStep[] = [
      {
        element: '[data-tour="profile-avatar"]',
        popover: {
          title: "আপনার প্রোফাইল 👤",
          description: "আপনার প্রোফাইল ছবি ও তথ্য।",
          side: "bottom",
          align: "start",
        },
      },
      {
        element: '[data-tour="stats-section"]',
        popover: {
          title: "পারফরম্যান্স সামারি 📊",
          description: "আপনার কোর্স, পরীক্ষা ও নম্বরের সামারি।",
          side: "bottom",
          align: "center",
        },
      },
      {
        element: '[data-tour="exam-portal-btn"]',
        popover: {
          title: "পরীক্ষা পোর্টাল 🎯",
          description: "পরীক্ষায় অংশগ্রহণ করুন এখান থেকে।",
          side: "bottom",
          align: "center",
        },
      },
      {
        element: '[data-tour="bottom-nav"]',
        popover: {
          title: "নেভিগেশন মেনু 📱",
          description: "নিচের মেনু থেকে সব ফিচারে যান - হোম, কোর্স, প্রশ্নব্যাংক, প্রোফাইল।",
          side: "top",
          align: "center",
        },
      },
    ];

    const driverObj = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      overlayClickBehavior: "nextStep",
      stagePadding: 10,
      stageRadius: 8,
      popoverClass: "welcome-tour-popover",
      progressText: "{{current}} / {{total}}",
      nextBtnText: "পরবর্তী →",
      prevBtnText: "← আগে",
      doneBtnText: "শেষ ✓",
      onDestroyStarted: () => {
        // User skipped or closed the tour
        markTourComplete();
        driverObj.destroy();
      },
      onDestroyed: () => {
        // Tour completed
        markTourComplete();
      },
      steps: isMobile ? mobileSteps : desktopSteps,
    });

    // Small delay to ensure elements are rendered
    setTimeout(() => {
      driverObj.drive();
    }, 500);

    setHasStarted(true);
  }, [isMobile, markTourComplete]);

  useEffect(() => {
    // Force start from profile page
    if (forceStart && !hasStarted) {
      startTour();
      return;
    }

    // Auto-start for new users
    if (!profile || hasStarted) return;
    
    // Check if tour already completed
    const localCompleted = localStorage.getItem(`tour_completed_${user?.id}`);
    // Check profile.has_completed_tour - cast to any to access the new field
    const profileCompleted = (profile as any)?.has_completed_tour;
    
    if (localCompleted === "true" || profileCompleted === true) {
      return;
    }

    // Start tour for new users after a short delay
    const timer = setTimeout(() => {
      startTour();
    }, 1000);

    return () => clearTimeout(timer);
  }, [profile, user, forceStart, hasStarted, startTour]);

  return null; // This component doesn't render anything visible
};

export default WelcomeTour;
