import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "https://esm.sh/resend@4.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Bengali Password Reset Email HTML Template
const generateEmailHtml = (resetUrl: string, siteName: string, logoUrl: string) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${siteName} - পাসওয়ার্ড রিসেট</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f6f9fc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Ubuntu, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f6f9fc; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);">
          <!-- Header with Logo -->
          <tr>
            <td style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 32px 40px; text-align: center;">
              <img src="${logoUrl}" alt="${siteName} Logo" style="max-width: 180px; height: auto; margin-bottom: 12px;" />
              <h1 style="color: #ffffff; font-size: 24px; font-weight: bold; margin: 0;">${siteName}</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 48px 40px;">
              <h2 style="color: #1f2937; font-size: 24px; font-weight: 600; margin: 0 0 24px 0; text-align: center;">
                🔐 পাসওয়ার্ড রিসেট করুন
              </h2>
              
              <p style="color: #4b5563; font-size: 16px; line-height: 26px; margin: 0 0 32px 0; text-align: center;">
                আপনি পাসওয়ার্ড রিসেট করার অনুরোধ করেছেন।<br>
                নিচের বাটনে ক্লিক করে আপনার নতুন পাসওয়ার্ড সেট করুন:
              </p>
              
              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding: 0 0 32px 0;">
                    <a href="${resetUrl}" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 16px 40px; border-radius: 8px; box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);">
                      নতুন পাসওয়ার্ড সেট করুন →
                    </a>
                  </td>
                </tr>
              </table>
              
              <p style="color: #6b7280; font-size: 14px; margin: 0 0 12px 0; text-align: center;">
                অথবা এই লিংকটি কপি করে ব্রাউজারে পেস্ট করুন:
              </p>
              
              <div style="background-color: #f3f4f6; padding: 16px; border-radius: 8px; margin-bottom: 24px; word-break: break-all;">
                <a href="${resetUrl}" style="color: #6366f1; font-size: 13px; text-decoration: none;">${resetUrl}</a>
              </div>
              
              <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
              
              <p style="color: #d97706; font-size: 14px; text-align: center; margin: 0 0 12px 0;">
                ⚠️ এই লিংকটি ১ ঘন্টা পর্যন্ত কার্যকর থাকবে।
              </p>
              
              <p style="color: #9ca3af; font-size: 13px; text-align: center; margin: 0;">
                আপনি যদি পাসওয়ার্ড রিসেট করার অনুরোধ না করে থাকেন,<br>তাহলে এই ইমেইলটি উপেক্ষা করুন।
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 24px 40px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                © ${new Date().getFullYear()} ${siteName}. সর্বস্বত্ব সংরক্ষিত।
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not configured");
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase configuration is missing");
    }

    const { email, redirectUrl, siteName = "EduPlatform" } = await req.json();

    if (!email) {
      throw new Error("Email is required");
    }

    console.log(`Processing password reset for email: ${email}`);

    // Create Supabase admin client
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Generate password reset link using admin API
    const { data, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: email,
    });

    if (linkError) {
      console.error("Error generating reset link:", linkError);
      throw new Error(`Failed to generate reset link: ${linkError.message}`);
    }

    if (!data?.properties?.action_link) {
      throw new Error("Failed to generate reset link - no link returned");
    }

    // Extract token_hash from the generated link
    const generatedLink = new URL(data.properties.action_link);
    const tokenHash = generatedLink.searchParams.get("token");
    
    if (!tokenHash) {
      throw new Error("Failed to extract token from reset link");
    }

    // Create direct link to custom domain reset page - bypassing Supabase verify endpoint
    // The reset-password page will handle OTP verification directly
    const resetLink = `${redirectUrl}?token_hash=${tokenHash}&type=recovery`;
    
    console.log("Reset link generated successfully - direct to custom domain");

    // Logo URL from Supabase storage
    const logoUrl = `${SUPABASE_URL}/storage/v1/object/public/email-assets/logo.png?v=1`;

    // Generate email HTML
    const html = generateEmailHtml(resetLink, siteName, logoUrl);

    // Send email via Resend
    const resend = new Resend(RESEND_API_KEY);
    
    const { data: emailData, error: emailError } = await resend.emails.send({
      from: `${siteName} <noreply@course.parvejahmed.me>`,
      to: [email],
      subject: `${siteName} - পাসওয়ার্ড রিসেট করুন`,
      html: html,
    });

    if (emailError) {
      console.error("Error sending email:", emailError);
      throw new Error(`Failed to send email: ${emailError.message}`);
    }

    console.log("Password reset email sent successfully:", emailData);

    return new Response(
      JSON.stringify({ success: true, message: "Password reset email sent" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    console.error("Error in send-password-reset function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
