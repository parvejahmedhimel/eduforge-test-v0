import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/manifest+json',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch PWA and general settings
    const { data: settings } = await supabase
      .from('site_settings')
      .select('key, value')
      .in('key', ['pwa', 'general']);

    // Default manifest
    const manifest: Record<string, unknown> = {
      name: "EduForge - শিক্ষা প্ল্যাটফর্ম",
      short_name: "EduForge",
      description: "HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত সেরা শিক্ষা প্ল্যাটফর্ম",
      start_url: "/",
      display: "standalone",
      background_color: "#09090b",
      theme_color: "#8b5cf6",
      orientation: "portrait-primary",
      icons: [
        {
          src: "/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable"
        },
        {
          src: "/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable"
        }
      ],
      categories: ["education", "learning"],
      lang: "bn"
    };

    if (settings) {
      settings.forEach((item: { key: string; value: Record<string, string> }) => {
        if (item.key === 'pwa') {
          const pwa = item.value;
          if (pwa.app_name) manifest.name = pwa.app_name;
          if (pwa.short_name) manifest.short_name = pwa.short_name;
          if (pwa.theme_color) manifest.theme_color = pwa.theme_color;
          if (pwa.background_color) manifest.background_color = pwa.background_color;
          
          // Update icons if custom URLs provided
          if (pwa.icon_192_url || pwa.icon_512_url) {
            manifest.icons = [
              {
                src: pwa.icon_192_url || "/icon-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any maskable"
              },
              {
                src: pwa.icon_512_url || "/icon-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any maskable"
              }
            ];
          }
        }
        if (item.key === 'general') {
          const general = item.value;
          if (general.site_description) manifest.description = general.site_description;
        }
      });
    }

    return new Response(JSON.stringify(manifest, null, 2), {
      headers: corsHeaders,
    });
  } catch (error) {
    console.error('Error generating manifest:', error);
    
    // Return default manifest on error
    const defaultManifest = {
      name: "EduForge - শিক্ষা প্ল্যাটফর্ম",
      short_name: "EduForge",
      description: "HSC থেকে বিশ্ববিদ্যালয় ভর্তি পর্যন্ত সেরা শিক্ষা প্ল্যাটফর্ম",
      start_url: "/",
      display: "standalone",
      background_color: "#09090b",
      theme_color: "#8b5cf6",
      orientation: "portrait-primary",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
      ],
      categories: ["education", "learning"],
      lang: "bn"
    };

    return new Response(JSON.stringify(defaultManifest, null, 2), {
      headers: corsHeaders,
    });
  }
});
