import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ATCSettings {
  course_id: string;
  min_weekly_submissions: number;
  ban_duration_days: number;
}

/**
 * Get the most recent Saturday-to-Friday window.
 * If today is Saturday, the window is today 00:00 → next Friday 23:59.
 * Otherwise, the window is last Saturday 00:00 → this Friday 23:59.
 */
function getCurrentWeekWindow(): { start: Date; end: Date } {
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0=Sun, 6=Sat

  // Days since last Saturday (Sat=6)
  // If today is Saturday (6), daysSinceSat = 0
  // If today is Sunday (0), daysSinceSat = 1
  // If today is Friday (5), daysSinceSat = 6
  const daysSinceSat = (dayOfWeek + 1) % 7;

  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - daysSinceSat);
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6); // Friday
  end.setUTCHours(23, 59, 59, 999);

  return { start, end };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get all ATC-enabled courses
    const { data: atcSettings, error: settingsError } = await supabase
      .from("atc_settings")
      .select("course_id, min_weekly_submissions, ban_duration_days")
      .eq("is_enabled", true);

    if (settingsError) {
      throw new Error(`Failed to fetch ATC settings: ${settingsError.message}`);
    }

    if (!atcSettings || atcSettings.length === 0) {
      return new Response(
        JSON.stringify({ message: "No ATC-enabled courses found", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use Saturday-to-Friday weekly window
    const { start: weekStart, end: weekEnd } = getCurrentWeekWindow();
    const now = new Date();

    // Only run compliance check on Friday (day 5) or later in the week (Sat after window ends)
    // This ensures users get the full Sat-Fri window before being checked
    const dayOfWeek = now.getUTCDay();
    const isFridayOrLater = dayOfWeek === 5 || dayOfWeek === 6;

    let bannedCount = 0;
    let unbannedCount = 0;

    for (const settings of atcSettings as ATCSettings[]) {
      // Get all enrolled users for this course
      const { data: enrollments, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("user_id")
        .eq("course_id", settings.course_id);

      if (enrollmentError) {
        console.error(`Error fetching enrollments for course ${settings.course_id}:`, enrollmentError);
        continue;
      }

      if (!enrollments || enrollments.length === 0) continue;

      const userIds = enrollments.map((e) => e.user_id);

      // Get submission counts for this Sat-Fri window
      const { data: submissions, error: submissionError } = await supabase
        .from("atc_submissions")
        .select("user_id")
        .eq("course_id", settings.course_id)
        .gte("submitted_at", weekStart.toISOString())
        .lte("submitted_at", weekEnd.toISOString())
        .in("user_id", userIds);

      if (submissionError) {
        console.error(`Error fetching submissions for course ${settings.course_id}:`, submissionError);
        continue;
      }

      // Count submissions per user
      const submissionCounts: Record<string, number> = {};
      (submissions || []).forEach((s) => {
        submissionCounts[s.user_id] = (submissionCounts[s.user_id] || 0) + 1;
      });

      // Only enforce bans if it's Friday or later (full week has passed)
      if (isFridayOrLater) {
        for (const userId of userIds) {
          const userSubmissions = submissionCounts[userId] || 0;

          // Check if user already has an active ban
          const { data: existingBan } = await supabase
            .from("atc_bans")
            .select("id, ban_end")
            .eq("user_id", userId)
            .eq("course_id", settings.course_id)
            .eq("is_active", true)
            .maybeSingle();

          if (existingBan) {
            // Check if ban should be expired
            if (new Date(existingBan.ban_end) <= now) {
              await supabase
                .from("atc_bans")
                .update({ is_active: false })
                .eq("id", existingBan.id);
              unbannedCount++;
            }
            continue; // Skip - already banned or just unbanned
          }

          // Check if user is non-compliant
          if (userSubmissions < settings.min_weekly_submissions) {
            // Create new ban
            const banEnd = new Date(
              now.getTime() + settings.ban_duration_days * 24 * 60 * 60 * 1000
            );

            const { error: banError } = await supabase.from("atc_bans").insert({
              user_id: userId,
              course_id: settings.course_id,
              ban_start: now.toISOString(),
              ban_end: banEnd.toISOString(),
              reason: `সাপ্তাহিক ${settings.min_weekly_submissions} দিনের মধ্যে ${userSubmissions} দিন submit করেছেন (${weekStart.toISOString().split("T")[0]} - ${weekEnd.toISOString().split("T")[0]})`,
              is_active: true,
            });

            if (banError) {
              console.error(`Error creating ban for user ${userId}:`, banError);
            } else {
              bannedCount++;
            }
          }
        }
      }
    }

    // Also check for expired bans to deactivate
    const { data: expiredBans, error: expiredError } = await supabase
      .from("atc_bans")
      .select("id")
      .eq("is_active", true)
      .lt("ban_end", now.toISOString());

    if (!expiredError && expiredBans && expiredBans.length > 0) {
      const expiredIds = expiredBans.map((b) => b.id);
      await supabase
        .from("atc_bans")
        .update({ is_active: false })
        .in("id", expiredIds);
      unbannedCount += expiredIds.length;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `ATC compliance check completed`,
        stats: {
          coursesChecked: atcSettings.length,
          newBans: bannedCount,
          expiredBans: unbannedCount,
          weekWindow: {
            start: weekStart.toISOString(),
            end: weekEnd.toISOString(),
          },
          enforcementActive: isFridayOrLater,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("ATC compliance check error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
