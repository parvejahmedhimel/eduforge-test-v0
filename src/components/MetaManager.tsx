import { useEffect } from "react";
import { useSiteSettings } from "@/hooks/useSiteSettings";

const MetaManager = () => {
  const { settings, loading } = useSiteSettings();

  useEffect(() => {
    if (loading) return;

    const { general, meta, pwa } = settings;

    // Update document title
    if (general.site_name) {
      document.title = `${general.site_name} - শিক্ষা প্ল্যাটফর্ম`;
    }

    // Update favicon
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

    // Update PWA apple-touch-icon
    if (pwa.icon_192_url) {
      const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']");
      if (appleTouchIcon) {
        appleTouchIcon.setAttribute("href", pwa.icon_192_url);
      }
    }

    // Update theme color
    if (pwa.theme_color) {
      const themeColorMeta = document.querySelector("meta[name='theme-color']");
      if (themeColorMeta) {
        themeColorMeta.setAttribute("content", pwa.theme_color);
      }
    }

    // Update meta description
    if (general.site_description) {
      const metaDesc = document.querySelector("meta[name='description']");
      if (metaDesc) {
        metaDesc.setAttribute("content", general.site_description);
      }
    }

    // Update Open Graph meta tags
    if (meta.og_title) {
      const ogTitle = document.querySelector("meta[property='og:title']");
      if (ogTitle) {
        ogTitle.setAttribute("content", meta.og_title);
      }
    }

    if (meta.og_description) {
      const ogDesc = document.querySelector("meta[property='og:description']");
      if (ogDesc) {
        ogDesc.setAttribute("content", meta.og_description);
      }
    }

    // Update OG image with logo
    if (general.logo_url) {
      const ogImage = document.querySelector("meta[property='og:image']");
      if (ogImage) {
        ogImage.setAttribute("content", general.logo_url);
      }
      
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      if (twitterImage) {
        twitterImage.setAttribute("content", general.logo_url);
      }
    }

    // Update Twitter meta
    if (meta.twitter_site) {
      const twitterSite = document.querySelector("meta[name='twitter:site']");
      if (twitterSite) {
        twitterSite.setAttribute("content", meta.twitter_site);
      }
    }

    // Update apple-mobile-web-app-title
    if (pwa.short_name || general.site_name) {
      const appleMeta = document.querySelector("meta[name='apple-mobile-web-app-title']");
      if (appleMeta) {
        appleMeta.setAttribute("content", pwa.short_name || general.site_name);
      }
    }

  }, [settings, loading]);

  return null; // This component doesn't render anything
};

export default MetaManager;
