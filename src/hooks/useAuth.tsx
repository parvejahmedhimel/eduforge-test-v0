import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { qbIndexedDB, CachedAuthSession } from "@/lib/qbIndexedDB";
import type { User, Session } from "@supabase/supabase-js";

const SESSION_CACHE_KEY = "edu_offline_session";
const SESSION_VALIDITY_DAYS = 7;

interface CachedUserSession {
  userId: string;
  email: string | null;
  fullName: string | null;
  profilePhotoUrl: string | null;
  unicodeId: string | null;
  rollNumber: string | null;
  roles: string[];
  isAdmin: boolean;
  isModerator: boolean;
  cachedAt: number;
}

interface Profile {
  id: string;
  user_id: string;
  unicode_id: string;
  roll_number: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  class: string | null;
  profile_photo_url: string | null;
  is_banned: boolean | null;
  ban_reason: string | null;
  banned_at: string | null;
  has_completed_tour: boolean | null;
  created_at: string;
  updated_at: string;
}

interface UserRole {
  role: "admin" | "moderator" | "student";
}

interface BanInfo {
  reason: string | null;
  courseName?: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: UserRole[];
  loading: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  isBanned: boolean;
  banReason: string | null;
  profileCompletionPercent: number;
  showBanDialog: boolean;
  banInfo: BanInfo | null;
  closeBanDialog: () => void;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, phone?: string, userClass?: string) => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  cachedSession: CachedUserSession | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to cache session in both localStorage and IndexedDB
const cacheSessionToStorage = async (profile: Profile | null, roles: UserRole[]) => {
  if (!profile) {
    localStorage.removeItem(SESSION_CACHE_KEY);
    await qbIndexedDB.clearAuthSession();
    return;
  }
  
  const isAdmin = roles.some(r => r.role === "admin");
  const isModerator = roles.some(r => r.role === "moderator");
  
  const cached: CachedUserSession = {
    userId: profile.user_id,
    email: profile.email,
    fullName: profile.full_name,
    profilePhotoUrl: profile.profile_photo_url,
    unicodeId: profile.unicode_id,
    rollNumber: profile.roll_number,
    roles: roles.map(r => r.role),
    isAdmin,
    isModerator,
    cachedAt: Date.now(),
  };
  
  // Save to localStorage for quick access
  localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(cached));
  
  // Save to IndexedDB for PWA offline support
  await qbIndexedDB.saveAuthSession({
    userId: profile.user_id,
    email: profile.email,
    fullName: profile.full_name,
    profilePhotoUrl: profile.profile_photo_url,
    unicodeId: profile.unicode_id,
    rollNumber: profile.roll_number,
    roles: roles.map(r => r.role),
    isAdmin,
    isModerator,
  });
};

// Helper to get cached session from localStorage first, then IndexedDB
const getCachedSession = (): CachedUserSession | null => {
  try {
    const stored = localStorage.getItem(SESSION_CACHE_KEY);
    if (!stored) return null;
    
    const session = JSON.parse(stored) as CachedUserSession;
    const validUntil = session.cachedAt + (SESSION_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
    
    if (Date.now() < validUntil) {
      return session;
    }
    
    localStorage.removeItem(SESSION_CACHE_KEY);
    return null;
  } catch {
    return null;
  }
};

// Async helper to get cached session from IndexedDB
const getCachedSessionFromIndexedDB = async (): Promise<CachedUserSession | null> => {
  try {
    const session = await qbIndexedDB.getAuthSession();
    if (!session) return null;
    
    return {
      userId: session.userId,
      email: session.email,
      fullName: session.fullName,
      profilePhotoUrl: session.profilePhotoUrl,
      unicodeId: session.unicodeId,
      rollNumber: session.rollNumber,
      roles: session.roles,
      isAdmin: session.isAdmin,
      isModerator: session.isModerator,
      cachedAt: session.cachedAt,
    };
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [banInfo, setBanInfo] = useState<BanInfo | null>(null);
  const [cachedSession, setCachedSession] = useState<CachedUserSession | null>(() => getCachedSession());

  // Load cached session from IndexedDB on mount (for PWA offline support)
  useEffect(() => {
    let cancelled = false;

    const loadCachedFromIndexedDB = async () => {
      // Don't rely on navigator.onLine (can be stale in PWA); just hydrate once if missing.
      if (cachedSession) return;
      const idbSession = await getCachedSessionFromIndexedDB();
      if (!cancelled && idbSession) setCachedSession(idbSession);
    };

    void loadCachedFromIndexedDB();
    return () => {
      cancelled = true;
    };
  }, [cachedSession]);

  const closeBanDialog = useCallback(() => {
    setShowBanDialog(false);
    setBanInfo(null);
  }, []);

  // Force logout for banned users and show dialog
  const forceLogoutBannedUser = useCallback(async (reason: string | null, courseName?: string | null) => {
    // Show ban dialog with info
    setBanInfo({ reason, courseName });
    setShowBanDialog(true);
    
    // Sign out user and clear cached session from both localStorage and IndexedDB
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    localStorage.removeItem(SESSION_CACHE_KEY);
    await qbIndexedDB.clearAuthSession();
    await qbIndexedDB.clearUserAccessCache();
    setCachedSession(null);
  }, []);

  const fetchProfile = async (userId: string, userMetadata?: any): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    
    if (!error && data) {
      // Check if user is banned - force logout immediately
      if (data.is_banned) {
        await forceLogoutBannedUser(data.ban_reason);
        return null;
      }

      // Auto-set Google profile picture if not already set
      if (!data.profile_photo_url && userMetadata?.avatar_url) {
        await supabase
          .from("profiles")
          .update({ profile_photo_url: userMetadata.avatar_url })
          .eq("user_id", userId);
        
        const updatedProfile = { ...data, profile_photo_url: userMetadata.avatar_url } as Profile;
        setProfile(updatedProfile);
        return updatedProfile;
      } else {
        setProfile(data as Profile);
        return data as Profile;
      }
    }
    return null;
  };

  const fetchRoles = async (userId: string) => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    
    if (!error && data) {
      setRoles(data as UserRole[]);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await Promise.all([fetchProfile(user.id), fetchRoles(user.id)]);
    }
  };

  // Cache session when profile/roles change
  useEffect(() => {
    if (profile && roles.length > 0) {
      cacheSessionToStorage(profile, roles);
      setCachedSession(getCachedSession());
    }
  }, [profile, roles]);

  useEffect(() => {
    // Set up auth state listener BEFORE checking session
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Use setTimeout to avoid potential deadlocks
          setTimeout(async () => {
            const profileData = await fetchProfile(session.user.id, session.user.user_metadata);
            // Only fetch roles if profile is valid (not banned)
            if (profileData) {
              await fetchRoles(session.user.id);
            }
            setLoading(false);
          }, 0);
        } else {
          setProfile(null);
          setRoles([]);
          setLoading(false);
        }
      }
    );

    // Then check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        const profileData = await fetchProfile(session.user.id, session.user.user_metadata);
        // Only fetch roles if profile is valid (not banned)
        if (profileData) {
          await fetchRoles(session.user.id);
        }
        setLoading(false);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Subscribe to realtime profile changes to detect if user gets banned
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`profile_ban_check_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          const newProfile = payload.new as any;
          // If user just got banned, force logout
          if (newProfile.is_banned && !profile?.is_banned) {
            await forceLogoutBannedUser(newProfile.ban_reason);
          } else {
            // Update profile normally
            setProfile(newProfile as Profile);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile?.is_banned, forceLogoutBannedUser]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, phone?: string, userClass?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName,
          phone: phone || null,
          class: userClass || null
        }
      }
    });
    return { error };
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    // Clear cached session from both localStorage and IndexedDB
    localStorage.removeItem(SESSION_CACHE_KEY);
    await qbIndexedDB.clearAuthSession();
    await qbIndexedDB.clearUserAccessCache();
    setCachedSession(null);
  };

  const isAdmin = roles.some((r) => r.role === "admin");
  const isModerator = roles.some((r) => r.role === "moderator");
  const isBanned = profile?.is_banned === true;
  const banReason = profile?.ban_reason || null;

  // Calculate profile completion percentage
  const profileCompletionPercent = (() => {
    if (!profile) return 0;
    const fields = ["full_name", "phone", "class", "profile_photo_url"];
    const completed = fields.filter((f) => profile[f as keyof Profile]).length;
    return Math.round((completed / fields.length) * 100);
  })();

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        roles,
        loading,
        isAdmin,
        isModerator,
        isBanned,
        banReason,
        profileCompletionPercent,
        showBanDialog,
        banInfo,
        closeBanDialog,
        signIn,
        signUp,
        resetPassword,
        updatePassword,
        signOut,
        refreshProfile,
        cachedSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
