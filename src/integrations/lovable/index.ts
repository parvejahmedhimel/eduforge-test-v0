// Supabase Native Auth Integration
// Replaced Lovable Auth with native Supabase OAuth

import { supabase } from "../supabase/client";

export const lovable = {
  auth: {
    signInWithOAuth: async (provider: "google" | "apple", opts?: { redirect_uri?: string }) => {
      try {
        const redirectTo = opts?.redirect_uri || `${window.location.origin}/auth/callback`;
        
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: provider === "apple" ? "apple" : "google",
          options: {
            redirectTo,
            // Ensure browser redirect happens on OAuth completion
            skipBrowserRedirect: false,
          },
        });

        if (error) {
          return { error };
        }

        return { redirected: true, data };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },
  },
};
