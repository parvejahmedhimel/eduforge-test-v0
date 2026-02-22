import { ReactNode } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import MobileBottomNav from "./MobileBottomNav";
import RunningExamBanner from "@/components/exam/RunningExamBanner";

interface LayoutProps {
  children: ReactNode;
  showFooter?: boolean;
  hideBottomNav?: boolean;
}

const Layout = ({ children, showFooter = true, hideBottomNav = false }: LayoutProps) => {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-14 md:pt-16 pb-16 md:pb-0">{children}</main>
      {showFooter && <div className="hidden md:block"><Footer /></div>}
      {!hideBottomNav && <MobileBottomNav />}
      <RunningExamBanner />
    </div>
  );
};

export default Layout;
