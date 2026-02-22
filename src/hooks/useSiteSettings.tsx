import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface GeneralSettings {
  site_name: string;
  site_description: string;
  logo_url: string;
  favicon_url: string;
}

export interface StatsSettings {
  students: string;
  courses: string;
  success_rate: string;
  mentors: string;
}

export interface SocialLink {
  id: string;
  name: string;
  url: string;
  icon: string; // facebook, youtube, instagram, telegram, twitter, tiktok, linkedin, whatsapp, discord, github
}

export interface ContactSettings {
  phone: string;
  email: string;
  whatsapp: string;
  address: string;
  social_links: SocialLink[];
}

export interface FooterSettings {
  brand_name: string;
  brand_description: string;
  copyright_text: string;
}

export interface MetaSettings {
  og_title: string;
  og_description: string;
  twitter_site: string;
}

export interface PWASettings {
  app_name: string;
  short_name: string;
  icon_192_url: string;
  icon_512_url: string;
  theme_color: string;
  background_color: string;
}

export interface SiteSettings {
  general: GeneralSettings;
  stats: StatsSettings;
  contact: ContactSettings;
  footer: FooterSettings;
  meta: MetaSettings;
  pwa: PWASettings;
}

const CACHE_KEY = "site_settings_cache";
const CACHE_VERSION = "v3"; // Bumped for PWA settings
const CACHE_EXPIRY_DAYS = 7;

// Empty defaults - will be replaced by database values
const emptySettings: SiteSettings = {
  general: {
    site_name: "",
    site_description: "",
    logo_url: "",
    favicon_url: "",
  },
  stats: {
    students: "",
    courses: "",
    success_rate: "",
    mentors: "",
  },
  contact: {
    phone: "",
    email: "",
    whatsapp: "",
    address: "",
    social_links: [],
  },
  footer: {
    brand_name: "",
    brand_description: "",
    copyright_text: "",
  },
  meta: {
    og_title: "",
    og_description: "",
    twitter_site: "",
  },
  pwa: {
    app_name: "",
    short_name: "",
    icon_192_url: "",
    icon_512_url: "",
    theme_color: "#8b5cf6",
    background_color: "#09090b",
  },
};

// Get cached settings from localStorage
const getCachedSettings = (): SiteSettings | null => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      // Check version and expiry
      if (parsed.version === CACHE_VERSION && parsed.data && parsed.timestamp) {
        const expiryTime = CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000; // 7 days in ms
        const isExpired = Date.now() - parsed.timestamp > expiryTime;
        if (!isExpired) {
          return parsed.data as SiteSettings;
        }
        // Cache expired, remove it
        localStorage.removeItem(CACHE_KEY);
      }
    }
  } catch (e) {
    console.error("Failed to parse cached settings:", e);
  }
  return null;
};

// Save settings to localStorage
const setCachedSettings = (settings: SiteSettings) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      version: CACHE_VERSION,
      data: settings,
      timestamp: Date.now()
    }));
  } catch (e) {
    console.error("Failed to cache settings:", e);
  }
};

// Apply settings immediately (for instant load)
const applySettingsImmediately = (settings: SiteSettings) => {
  const { general, meta, pwa } = settings;

  // Update document title
  if (general.site_name) {
    document.title = `${general.site_name} - শিক্ষা প্ল্যাটফর্ম`;
  }

  // Update favicon immediately
  if (general.favicon_url) {
    const existingFavicon = document.querySelector("link[rel='icon']");
    if (existingFavicon) {
      existingFavicon.setAttribute("href", general.favicon_url);
    } else {
      const favicon = document.createElement("link");
      favicon.rel = "icon";
      favicon.href = general.favicon_url;
      document.head.appendChild(favicon);
    }
  }

  // Update meta description
  if (general.site_description) {
    const metaDesc = document.querySelector("meta[name='description']");
    if (metaDesc) {
      metaDesc.setAttribute("content", general.site_description);
    }
  }

  // Update apple-touch-icon for PWA
  if (pwa.icon_192_url) {
    const appleIcon = document.querySelector("link[rel='apple-touch-icon']");
    if (appleIcon) {
      appleIcon.setAttribute("href", pwa.icon_192_url);
    }
  }

  // Update theme color
  if (pwa.theme_color) {
    const themeColorMeta = document.querySelector("meta[name='theme-color']");
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", pwa.theme_color);
    }
  }
};

// Initialize with cached settings on page load
const getInitialSettings = (): SiteSettings => {
  const cached = getCachedSettings();
  if (cached) {
    // Apply cached settings immediately before React renders
    applySettingsImmediately(cached);
    return cached;
  }
  return emptySettings;
};

export const useSiteSettings = () => {
  const [settings, setSettings] = useState<SiteSettings>(getInitialSettings);
  const [loading, setLoading] = useState(!getCachedSettings()); // Only loading if no cache

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select("key, value");

      if (!error && data) {
        const newSettings = { ...emptySettings };
        data.forEach((item: { key: string; value: unknown }) => {
          if (item.key in newSettings) {
            (newSettings as Record<string, unknown>)[item.key] = item.value;
          }
        });
        setSettings(newSettings);
        setCachedSettings(newSettings); // Cache for next load
        applySettingsImmediately(newSettings); // Apply immediately
      }
    } catch (e) {
      console.error("Failed to fetch site settings:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const updateSetting = async (key: keyof SiteSettings, value: GeneralSettings | StatsSettings | ContactSettings | FooterSettings | MetaSettings | PWASettings) => {
    try {
      const { error } = await supabase
        .from("site_settings")
        .update({ value: JSON.parse(JSON.stringify(value)) })
        .eq("key", key);

      if (error) throw error;

      const newSettings = {
        ...settings,
        [key]: value,
      };
      setSettings(newSettings);
      setCachedSettings(newSettings); // Update cache immediately
      applySettingsImmediately(newSettings); // Apply immediately
      return { success: true };
    } catch (e) {
      console.error("Failed to update setting:", e);
      return { success: false, error: e };
    }
  };

  // Clear cache (useful for admin to force refresh)
  const clearCache = () => {
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch (e) {
      console.error("Failed to clear cache:", e);
    }
  };

  return {
    settings,
    loading,
    updateSetting,
    refetch: fetchSettings,
    clearCache,
  };
};
