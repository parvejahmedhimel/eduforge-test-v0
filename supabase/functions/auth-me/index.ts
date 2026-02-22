import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ✅ NEW WEBSITE (community) is the caller
const ALLOWED_ORIGIN = "https://community-love.vercel.app";

serve(async (req) => {
  const origin = req.headers.get("origin");

  // ✅ Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, content-type",
      },
    });
  }

  // ❌ Block any other origin
  if (origin !== ALLOWED_ORIGIN) {
    return new Response("Forbidden", { status: 403 });
  }

  // 🔑 Supabase server client (uses existing auth session)
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: {
        headers: {
          Authorization: req.headers.get("Authorization") || "",
          Cookie: req.headers.get("Cookie") || "",
        },
      },
    }
  );

  // 🔐 Get logged-in user from OLD site session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Access-Control-Allow-Credentials": "true",
        },
      }
    );
  }

  // 📌 Optional: profiles table
  const { data: profile } = await supabase
    .from("profiles")
    .select("name, avatar_url")
    .eq("id", user.id)
    .single();

  // ✅ Return ONLY basic identity info
  return new Response(
    JSON.stringify({
      user_id: user.id,
      name: profile?.name || user.user_metadata?.name || null,
      email: user.email,
      profile_pic:
        profile?.avatar_url ||
        user.user_metadata?.avatar_url ||
        null,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
        "Access-Control-Allow-Credentials": "true",
      },
    }
  );
});
