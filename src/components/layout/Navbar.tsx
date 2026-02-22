import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useQuestionBankAccess } from "@/hooks/useQuestionBankAccess";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  User, LogOut, Settings, BookOpen, LayoutDashboard, Shield, ChevronLeft, 
  GraduationCap, Target, HelpCircle, Download, FileText, Info, Phone, Menu, X, Library, ChevronDown, Bookmark, Award, Users
} from "lucide-react";
import { WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import NotificationBell from "@/components/notifications/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useSwipeBack } from "@/hooks/useSwipeBack";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";

const Navbar = () => {
  const { user, profile, isAdmin, isModerator, signOut, profileCompletionPercent } = useAuth();
  const { hasAccess: hasQuestionBankAccess, accessibleTypes } = useQuestionBankAccess();
  const { settings } = useSiteSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const siteName = settings.general.site_name || "EduForge";
  const logoUrl = settings.general.logo_url;

  // Enable swipe back gesture
  useSwipeBack({ enabled: true });

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  // Get page title based on route
  const getPageTitle = () => {
    const path = location.pathname;
    if (path === "/") return null; // Show logo on home
    if (path === "/dashboard") return "ড্যাশবোর্ড";
    if (path === "/examportal") return "পরীক্ষা পোর্টাল";
    if (path === "/profile") return "প্রোফাইল";
    if (path === "/notifications") return "নোটিফিকেশন";
    if (path === "/courses") return "কোর্সসমূহ";
    if (path === "/atc") return "ATC Leaderboard";
    if (path.startsWith("/course/") && path.includes("details")) return "কোর্স বিস্তারিত";
    if (path.startsWith("/course/") && path.includes("buy")) return "পেমেন্ট";
    if (path.includes("/details")) return "পরীক্ষার ফলাফল";
    if (path.startsWith("/courses/")) return "পরীক্ষা";
    if (path === "/how-to-buy") return "কিভাবে কিনবেন";
    if (path === "/install") return "অ্যাপ ইনস্টল";
    if (path.startsWith("/question-bank")) return "প্রশ্ন ব্যাংক";
    if (path.startsWith("/questionbank")) return "অফলাইন প্রশ্ন ব্যাংক";
    if (path === "/privacy-policy") return "গোপনীয়তা নীতি";
    if (path === "/terms") return "শর্তাবলী";
    if (path === "/about") return "আমাদের সম্পর্কে";
    if (path === "/contact") return "যোগাযোগ";
    if (path === "/certificates") return "সার্টিফিকেট";
    if (path.startsWith("/admin")) return "অ্যাডমিন প্যানেল";
    if (path === "/moderator") return "মডারেটর প্যানেল";
    return null;
  };

  const pageTitle = getPageTitle();
  const showBackButton = location.pathname !== "/" && location.pathname !== "/dashboard" && location.pathname !== "/examportal" && location.pathname !== "/profile" && location.pathname !== "/courses" && location.pathname !== "/atc";

  // Desktop nav links - without question bank (will be shown as dropdown)
  const desktopNavLinks = [
    { href: "/", label: "হোম" },
    { href: "/courses", label: "কোর্সসমূহ" },
    { href: "/examportal", label: "পরীক্ষা পোর্টাল" },
    { href: "/how-to-buy", label: "কিভাবে কিনবেন" },
    { href: "/community", label: "কমিউনিটি" },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border/30">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-14 md:h-16">
          {/* Mobile: Left side - Hamburger/Back + Title */}
          <div className="md:hidden flex items-center gap-2">
            {showBackButton ? (
                <button 
                  onClick={() => navigate(-1)}
                  className="p-2 -ml-2 hover:bg-muted/50 rounded-xl transition-colors active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              ) : (
                <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                  <SheetTrigger asChild>
                    <button className="p-2 -ml-2 hover:bg-muted/50 rounded-xl transition-colors active:scale-95">
                      <Menu className="w-5 h-5" />
                    </button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[80%] p-0 bg-card/95 backdrop-blur-xl">
                    <div className="flex flex-col h-full">
                      {/* Header */}
                      <div className="flex items-center justify-between p-4 border-b border-border/50">
                        <Link to="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2">
                          {logoUrl ? (
                            <img src={logoUrl} alt={siteName} className="h-10 object-contain" />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-lg shadow-primary/20">
                              <GraduationCap className="w-6 h-6 text-primary-foreground" />
                            </div>
                          )}
                          <span className="font-bold text-xl gradient-text">{siteName}</span>
                        </Link>
                      </div>

                      {/* User Info */}
                      {user && (
                        <div className="p-4 bg-muted/30 border-b border-border/50">
                          <div className="flex items-center gap-4">
                            <Avatar className="h-16 w-16 border-2 border-primary/30">
                              <AvatarImage src={profile?.profile_photo_url || undefined} />
                              <AvatarFallback className="bg-gradient-primary text-primary-foreground text-xl font-semibold">
                                {profile?.full_name?.charAt(0) || "U"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-lg truncate">{profile?.full_name || "ব্যবহারকারী"}</p>
                              <p className="text-sm text-muted-foreground">{profile?.unicode_id}</p>
                            </div>
                          </div>
                          {profileCompletionPercent < 100 && (
                            <div className="mt-3">
                              <div className="flex justify-between text-xs mb-1">
                                <span className="text-muted-foreground">প্রোফাইল</span>
                                <span className="text-primary font-medium">{profileCompletionPercent}%</span>
                              </div>
                              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-primary rounded-full transition-all"
                                  style={{ width: `${profileCompletionPercent}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Menu Items */}
                      <div className="flex-1 overflow-y-auto py-4">
                        <div className="space-y-1 px-2">
                          {/* Main Navigation */}
                          <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">নেভিগেশন</p>
                          {[
                            { href: "/", label: "হোম", icon: GraduationCap },
                            { href: "/dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard, requiresAuth: true },
                            { href: "/examportal", label: "পরীক্ষা পোর্টাল", icon: Target, requiresAuth: true },
                            { href: "/courses", label: "কোর্সসমূহ", icon: BookOpen },
                            { href: "/community", label: "কমিউনিটি", icon: Users },
                            // Add each accessible QB type as separate nav item
                            ...accessibleTypes.map(type => ({
                              href: `/question-bank/${type.slug}`,
                              label: `${type.name} প্রশ্ন ব্যাংক`,
                              icon: Library,
                              requiresAuth: true,
                            })),
                            { href: "/questionbank?status=offline", label: "Offline QB", icon: WifiOff, requiresAuth: false },
                            { href: "/bookmarks", label: "বুকমার্ক", icon: Bookmark, requiresAuth: true },
                            { href: "/certificates", label: "সার্টিফিকেট", icon: Award, requiresAuth: true },
                            { href: "/profile", label: "প্রোফাইল", icon: User, requiresAuth: true },
                          ].map((item) => {
                            const itemPath = item.href.split("?")[0];
                            const isActive = location.pathname === itemPath;
                            const href = item.requiresAuth && !user ? "/login" : item.href;
                            return (
                              <Link
                                key={item.href}
                                to={href}
                                onClick={() => setMobileMenuOpen(false)}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-colors",
                                  isActive ? "bg-primary/10 text-primary" : "hover:bg-muted/50"
                                )}
                              >
                                <item.icon className="w-5 h-5" />
                                <span className="font-medium">{item.label}</span>
                              </Link>
                            );
                          })}

                          <div className="my-4 border-t border-border/50" />

                          {/* Utility Pages */}
                          <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">সাহায্য</p>
                          {[
                            { href: "/how-to-buy", label: "কিভাবে কিনবেন", icon: HelpCircle },
                            { href: "/install", label: "অ্যাপ ইনস্টল", icon: Download },
                          ].map((item) => (
                            <Link
                              key={item.href}
                              to={item.href}
                              onClick={() => setMobileMenuOpen(false)}
                              className={cn(
                                "flex items-center gap-3 px-3 py-3 rounded-xl transition-colors",
                                location.pathname === item.href ? "bg-primary/10 text-primary" : "hover:bg-muted/50"
                              )}
                            >
                              <item.icon className="w-5 h-5 text-muted-foreground" />
                              <span className="font-medium">{item.label}</span>
                            </Link>
                          ))}

                          <div className="my-4 border-t border-border/50" />

                          {/* Info Pages */}
                          <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">তথ্য</p>
                          {[
                            { href: "/about", label: "আমাদের সম্পর্কে", icon: Info },
                            { href: "/contact", label: "যোগাযোগ", icon: Phone },
                            { href: "/privacy-policy", label: "গোপনীয়তা নীতি", icon: Shield },
                            { href: "/terms", label: "শর্তাবলী", icon: FileText },
                          ].map((item) => (
                            <Link
                              key={item.href}
                              to={item.href}
                              onClick={() => setMobileMenuOpen(false)}
                              className={cn(
                                "flex items-center gap-3 px-3 py-3 rounded-xl transition-colors",
                                location.pathname === item.href ? "bg-primary/10 text-primary" : "hover:bg-muted/50"
                              )}
                            >
                              <item.icon className="w-5 h-5 text-muted-foreground" />
                              <span className="font-medium">{item.label}</span>
                            </Link>
                          ))}

                          {/* Admin/Moderator Panel */}
                          {isAdmin && (
                            <>
                              <div className="my-4 border-t border-border/50" />
                              <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">অ্যাডমিন</p>
                              <Link
                                to="/admin"
                                onClick={() => setMobileMenuOpen(false)}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-colors",
                                  location.pathname.startsWith("/admin") ? "bg-warning/10 text-warning" : "hover:bg-muted/50"
                                )}
                              >
                                <Shield className="w-5 h-5 text-warning" />
                                <span className="font-medium">অ্যাডমিন প্যানেল</span>
                              </Link>
                            </>
                          )}
                          {isModerator && !isAdmin && (
                            <>
                              <div className="my-4 border-t border-border/50" />
                              <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">মডারেটর</p>
                              <Link
                                to="/moderator"
                                onClick={() => setMobileMenuOpen(false)}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-3 rounded-xl transition-colors",
                                  location.pathname === "/moderator" ? "bg-primary/10 text-primary" : "hover:bg-muted/50"
                                )}
                              >
                                <Shield className="w-5 h-5 text-primary" />
                                <span className="font-medium">মডারেটর প্যানেল</span>
                              </Link>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Footer */}
                      {user ? (
                        <div className="p-4 border-t border-border/50">
                          <Button 
                            variant="outline" 
                            className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              handleSignOut();
                              setMobileMenuOpen(false);
                            }}
                          >
                            <LogOut className="w-4 h-4 mr-2" />
                            লগ আউট
                          </Button>
                        </div>
                      ) : (
                        <div className="p-4 border-t border-border/50 space-y-2">
                          <Button 
                            className="w-full bg-gradient-primary"
                            onClick={() => {
                              navigate("/login");
                              setMobileMenuOpen(false);
                            }}
                          >
                            লগইন
                          </Button>
                          <Button 
                            variant="outline"
                            className="w-full"
                            onClick={() => {
                              navigate("/register");
                              setMobileMenuOpen(false);
                            }}
                          >
                            রেজিস্টার
                          </Button>
                        </div>
                      )}
                    </div>
                  </SheetContent>
                </Sheet>
              )}

              {pageTitle && (
                <h1 className="font-semibold text-base truncate max-w-[140px]">{pageTitle}</h1>
              )}
          </div>

          {/* Mobile: Right side - Theme + Notification + Profile */}
          <div className="md:hidden flex items-center gap-1">
            <ThemeToggle />
            {user ? (
              <>
                <NotificationBell />
                <Link to="/profile">
                  <Avatar
                    className={cn(
                      "w-8 h-8 border-2 transition-all",
                      location.pathname === "/profile" ? "border-primary" : "border-transparent"
                    )}
                  >
                    <AvatarImage src={profile?.profile_photo_url || undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary text-xs">
                      {profile?.full_name?.charAt(0) || <User className="w-4 h-4" />}
                    </AvatarFallback>
                  </Avatar>
                </Link>
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => navigate("/login")}
                className="h-8 px-4 bg-gradient-primary hover:opacity-90 rounded-xl shadow-md shadow-primary/20"
              >
                লগইন
              </Button>
            )}
          </div>

          {/* Desktop: Logo */}
          <div className="hidden md:flex items-center gap-2">
            <Link to="/" className="flex items-center gap-2 mr-6">
              {logoUrl ? (
                <img src={logoUrl} alt={siteName} className="h-10 object-contain" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-lg shadow-primary/25">
                  <GraduationCap className="w-6 h-6 text-primary-foreground" />
                </div>
              )}
              <span className="text-xl font-bold gradient-text">{siteName}</span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {desktopNavLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "text-sm font-medium transition-colors",
                  location.pathname === link.href
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            ))}
            
            {/* Question Bank Dropdown - only show if has access */}
            {hasQuestionBankAccess && accessibleTypes.length > 0 && (
              <NavigationMenu>
                <NavigationMenuList>
                  <NavigationMenuItem>
                    <NavigationMenuTrigger 
                      className={cn(
                        "text-sm font-medium bg-transparent hover:bg-transparent focus:bg-transparent data-[state=open]:bg-transparent px-0 h-auto",
                        location.pathname.startsWith("/question-bank")
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Library className="w-4 h-4 mr-1.5" />
                      প্রশ্ন ব্যাংক
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <ul className="grid w-[280px] gap-1 p-3 bg-popover">
                        {accessibleTypes.map((type) => (
                          <li key={type.id}>
                            <NavigationMenuLink asChild>
                              <Link
                                to={`/question-bank/${type.slug}`}
                                className={cn(
                                  "block select-none rounded-lg p-3 leading-none no-underline outline-none transition-colors",
                                  "hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                                  location.pathname === `/question-bank/${type.slug}` && "bg-accent/50 text-primary"
                                )}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="p-2 rounded-lg bg-primary/10">
                                    <Library className="w-4 h-4 text-primary" />
                                  </div>
                                  <div>
                                    <div className="text-sm font-medium leading-none">{type.name}</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      প্রশ্ন ব্যাংক দেখুন
                                    </p>
                                  </div>
                                </div>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                        ))}
                        {/* View All option if multiple types */}
                        {accessibleTypes.length > 1 && (
                          <li className="border-t border-border/50 pt-2 mt-1">
                            <NavigationMenuLink asChild>
                              <Link
                                to="/question-bank"
                                className={cn(
                                  "block select-none rounded-lg p-3 leading-none no-underline outline-none transition-colors",
                                  "hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
                                )}
                              >
                                <div className="text-sm font-medium text-center text-muted-foreground hover:text-foreground">
                                  সব দেখুন →
                                </div>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                        )}
                      </ul>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
              </NavigationMenu>
            )}
          </div>

          {/* Right Side Actions (Desktop only) */}
          <div className="hidden md:flex items-center gap-2">
            <ThemeToggle />
            {user && <NotificationBell />}

            {/* Desktop Auth Section */}
            <div className="hidden md:flex items-center gap-2">
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                      <Avatar className="h-10 w-10 border-2 border-primary/50">
                        <AvatarImage src={profile?.profile_photo_url || undefined} />
                        <AvatarFallback className="bg-primary/20 text-primary">
                          {profile?.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {profileCompletionPercent < 100 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-warning rounded-full text-[10px] font-bold flex items-center justify-center text-warning-foreground">
                          !
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 glass" align="end">
                    <div className="px-3 py-2">
                      <p className="text-sm font-medium">{profile?.full_name || "ব্যবহারকারী"}</p>
                      <p className="text-xs text-muted-foreground">{profile?.unicode_id}</p>
                      {profileCompletionPercent < 100 && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs mb-1">
                            <span>প্রোফাইল সম্পূর্ণ</span>
                            <span className="text-primary">{profileCompletionPercent}%</span>
                          </div>
                          <div className="h-1 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${profileCompletionPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      ড্যাশবোর্ড
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/profile")}>
                      <User className="mr-2 h-4 w-4" />
                      প্রোফাইল
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/courses")}>
                      <BookOpen className="mr-2 h-4 w-4" />
                      কোর্সসমূহ
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate("/about")}>
                      <Info className="mr-2 h-4 w-4" />
                      আমাদের সম্পর্কে
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/contact")}>
                      <Phone className="mr-2 h-4 w-4" />
                      যোগাযোগ
                    </DropdownMenuItem>
                    {isAdmin && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate("/admin")}>
                          <Shield className="mr-2 h-4 w-4" />
                          অ্যাডমিন প্যানেল
                        </DropdownMenuItem>
                      </>
                    )}
                    {isModerator && !isAdmin && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate("/moderator")}>
                          <Shield className="mr-2 h-4 w-4" />
                          মডারেটর প্যানেল
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                      <LogOut className="mr-2 h-4 w-4" />
                      লগ আউট
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-3">
                  <Button variant="ghost" onClick={() => navigate("/login")}>
                    লগ ইন
                  </Button>
                  <Button onClick={() => navigate("/register")} className="bg-gradient-primary hover:opacity-90">
                    রেজিস্টার
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
