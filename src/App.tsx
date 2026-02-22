import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/components/ThemeProvider";
import NotificationPrompt from "@/components/NotificationPrompt";
import BanDialogWrapper from "@/components/auth/BanDialogWrapper";
import MetaManager from "@/components/MetaManager";
import OfflineBanner from "@/components/OfflineBanner";
import { toast } from "sonner";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Profile from "./pages/Profile";
import Dashboard from "./pages/Dashboard";
import Courses from "./pages/Courses";
import CourseDetails from "./pages/CourseDetails";
import BuyCourse from "./pages/BuyCourse";
import FreeCourseAccess from "./pages/FreeCourseAccess";
import HowToBuy from "./pages/HowToBuy";
import ExamPage from "./pages/ExamPage";
import TestExamPage from "./pages/TestExamPage";
import ExamResults from "./pages/ExamResults";
import TestExamResults from "./pages/TestExamResults";
import ExamPortal from "./pages/ExamPortal";
import Notifications from "./pages/Notifications";
import ModeratorPanel from "./pages/ModeratorPanel";
import PremiumCourseDetails from "./pages/PremiumCourseDetails";
import YourCourses from "./pages/YourCourses";
import Install from "./pages/Install";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminCourses from "./pages/admin/AdminCourses";
import AdminMentors from "./pages/admin/AdminMentors";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminQuestions from "./pages/admin/AdminQuestions";
import AdminExams from "./pages/admin/AdminExams";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminCoupons from "./pages/admin/AdminCoupons";
import AdminNotifications from "./pages/admin/AdminNotifications";
import AdminCourseTypes from "./pages/admin/AdminCourseTypes";
import AdminRoutines from "./pages/admin/AdminRoutines";
import AdminAIQuestions from "./pages/admin/AdminAIQuestions";
import AdminBulkImport from "./pages/admin/AdminBulkImport";
import AdminTestmozImport from "./pages/admin/AdminTestmozImport";
import AdminCourseVideos from "./pages/admin/AdminCourseVideos";
import AdminQuestionBankTypes from "./pages/admin/AdminQuestionBankTypes";
import AdminQuestionBankManager from "./pages/admin/AdminQuestionBankManager";
import AdminATCReport from "./pages/admin/AdminATCReport";
import NotFound from "./pages/NotFound";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import About from "./pages/About";
import Contact from "./pages/Contact";
import QuestionBank from "./pages/QuestionBank";
import QuestionBankList from "./pages/QuestionBankList";
import OfflineQuestionBank from "./pages/OfflineQuestionBank";
import OfflineQuestionBankType from "./pages/OfflineQuestionBankType";
import ATCLeaderboard from "./pages/ATCLeaderboard";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentCancel from "./pages/PaymentCancel";
import Bookmarks from "./pages/Bookmarks";
import Certificates from "./pages/Certificates";
import Community from "./pages/Community";
import FormPage from "./pages/FormPage";
import AdminForms from "./pages/admin/AdminForms";
import AdminFormBuilder from "./pages/admin/AdminFormBuilder";
import AdminFormResponses from "./pages/admin/AdminFormResponses";
import AuthCallback from "./pages/AuthCallback";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000,
    },
    mutations: {
      onError: (error) => {
        console.error("Mutation error:", error);
        toast.error("একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      },
    },
  },
});

const App = () => {
  // Global error handler for unhandled promise rejections
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled promise rejection:", event.reason);
      toast.error("একটি অপ্রত্যাশিত সমস্যা হয়েছে। পেজ রিফ্রেশ করুন।");
      event.preventDefault(); // Prevent the default crash behavior
    };

    const handleError = (event: ErrorEvent) => {
      console.error("Unhandled error:", event.error);
      // Don't show toast for ResizeObserver errors (common and harmless)
      if (!event.message?.includes("ResizeObserver")) {
        toast.error("একটি সমস্যা হয়েছে।");
      }
      event.preventDefault();
    };

    window.addEventListener("unhandledrejection", handleUnhandledRejection);
    window.addEventListener("error", handleError);

    return () => {
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
      window.removeEventListener("error", handleError);
    };
  }, []);

  return (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="dark" storageKey="theme">
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <MetaManager />
        <NotificationPrompt />
        <BanDialogWrapper />
        <BrowserRouter>
          <OfflineBanner />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/your-courses" element={<YourCourses />} />
            <Route path="/course/details-course/:coursename" element={<CourseDetails />} />
            <Route path="/course/:coursename/details/premium=true" element={<PremiumCourseDetails />} />
            <Route path="/course/:coursename/buy-now" element={<BuyCourse />} />
            <Route path="/course/:coursename/access=free" element={<FreeCourseAccess />} />
            <Route path="/how-to-buy" element={<HowToBuy />} />
            <Route path="/examportal" element={<ExamPortal />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/install" element={<Install />} />
            <Route path="/moderator" element={<ModeratorPanel />} />
            
            {/* New Unified Exam Routes */}
            <Route path="/courses/:coursename/exams/test/:examname" element={<TestExamPage />} />
            <Route path="/courses/:coursename/exams/test/:examname/results" element={<TestExamResults />} />
            <Route path="/courses/:coursename/exams/live/:examname" element={<ExamPage />} />
            <Route path="/courses/:coursename/exams/live/:examname/results" element={<ExamResults />} />
            <Route path="/courses/:coursename/exams/practice/:examname" element={<ExamPage />} />
            <Route path="/courses/:coursename/exams/practice/:examname/results" element={<ExamResults />} />
            
            {/* Legacy Routes (backward compatibility) */}
            <Route path="/courses/:coursename/exam-type-test/:examname" element={<TestExamPage />} />
            <Route path="/courses/:coursename/exam-type-test/:examname/details" element={<TestExamResults />} />
            <Route path="/courses/:coursename/exam-type-practice/:examname" element={<ExamPage />} />
            <Route path="/courses/:coursename/exam-type-practice/:examname/details" element={<ExamResults />} />
            <Route path="/courses/:coursename/:examname" element={<ExamPage />} />
            <Route path="/courses/:coursename/:examname/details" element={<ExamResults />} />
            <Route path="/courses/:coursename/exam/:examname/details" element={<ExamResults />} />
            
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/question-bank" element={<QuestionBankList />} />
            <Route path="/question-bank/:typeSlug" element={<QuestionBank />} />
            <Route path="/questionbank" element={<OfflineQuestionBank />} />
            <Route path="/questionbank/:typeSlug" element={<OfflineQuestionBankType />} />
            <Route path="/atc" element={<ATCLeaderboard />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/certificates" element={<Certificates />} />
            <Route path="/community" element={<Community />} />
            <Route path="/forms/:slug" element={<FormPage />} />
            <Route path="/payment/success" element={<PaymentSuccess />} />
            <Route path="/payment/cancel" element={<PaymentCancel />} />
            {/* Admin Routes */}
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/courses" element={<AdminCourses />} />
            <Route path="/admin/mentors" element={<AdminMentors />} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin/questions" element={<AdminQuestions />} />
            <Route path="/admin/exams" element={<AdminExams />} />
            <Route path="/admin/atc" element={<AdminATCReport />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/coupons" element={<AdminCoupons />} />
            <Route path="/admin/notifications" element={<AdminNotifications />} />
            <Route path="/admin/course-types" element={<AdminCourseTypes />} />
            <Route path="/admin/question-bank-types" element={<AdminQuestionBankTypes />} />
            <Route path="/admin/qb/:typeSlug" element={<AdminQuestionBankManager />} />
            <Route path="/admin/routines" element={<AdminRoutines />} />
            <Route path="/admin/ai-questions" element={<AdminAIQuestions />} />
            <Route path="/admin/bulk-import" element={<AdminBulkImport />} />
            <Route path="/admin/testmoz-import" element={<AdminTestmozImport />} />
            <Route path="/admin/course-videos" element={<AdminCourseVideos />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/forms" element={<AdminForms />} />
            <Route path="/admin/forms/:slug" element={<AdminFormBuilder />} />
            <Route path="/admin/forms/:slug/responses" element={<AdminFormResponses />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
  );
};

export default App;
