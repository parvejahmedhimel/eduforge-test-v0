import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify user
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { course_id, coupon_code, origin_url } = await req.json();

    if (!course_id) {
      return new Response(
        JSON.stringify({ error: "course_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get online payment settings - prefer environment secrets over site_settings
    const envApiKey = Deno.env.get("UDDOKTAPAY_API_KEY");
    const envBaseUrl = Deno.env.get("UDDOKTAPAY_BASE_URL");
    
    // Check site_settings for enabled flag and fallback credentials
    const { data: onlinePaymentSetting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "online_payment")
      .single();

    const onlinePayment = onlinePaymentSetting?.value as { enabled: boolean; base_url: string; api_key: string } | null;
    
    // Use environment secrets if available, otherwise fall back to site_settings
    const apiKey = envApiKey || onlinePayment?.api_key;
    const baseUrl = envBaseUrl || onlinePayment?.base_url;
    
    if (!onlinePayment?.enabled) {
      return new Response(
        JSON.stringify({ error: "Online payment is not enabled" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (!apiKey || !baseUrl) {
      return new Response(
        JSON.stringify({ error: "Online payment is not configured. Please set UDDOKTAPAY_API_KEY and UDDOKTAPAY_BASE_URL secrets." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get course details
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("id, name, price, discounted_price")
      .eq("id", course_id)
      .eq("is_active", true)
      .single();

    if (courseError || !course) {
      return new Response(
        JSON.stringify({ error: "Course not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if already enrolled
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", user.id)
      .eq("course_id", course_id)
      .maybeSingle();

    if (enrollment) {
      return new Response(
        JSON.stringify({ error: "Already enrolled in this course" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for existing pending gateway payment
    const { data: existingPayment } = await supabase
      .from("payments")
      .select("id, gateway_invoice_id")
      .eq("user_id", user.id)
      .eq("course_id", course_id)
      .eq("status", "pending")
      .eq("gateway_type", "uddoktapay")
      .maybeSingle();

    if (existingPayment) {
      return new Response(
        JSON.stringify({ error: "You have a pending online payment for this course" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate amount server-side
    let amount = course.discounted_price && Number(course.discounted_price) < Number(course.price) 
      ? Number(course.discounted_price) 
      : Number(course.price);

    let couponId: string | null = null;

    // Apply coupon if provided
    if (coupon_code) {
      const { data: coupon } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", coupon_code.toUpperCase())
        .eq("is_active", true)
        .maybeSingle();

      if (coupon) {
        if (!coupon.course_id || coupon.course_id === course_id) {
          if (!coupon.max_uses || coupon.used_count < coupon.max_uses) {
            const discount = coupon.discount_percent
              ? (amount * coupon.discount_percent) / 100
              : Number(coupon.discount_amount) || 0;
            amount = Math.max(0, amount - discount);
            couponId = coupon.id;
          }
        }
      }
    }

    // Get user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, phone, email")
      .eq("user_id", user.id)
      .single();

    // Create payment record in DB
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .insert({
        user_id: user.id,
        course_id: course_id,
        amount: amount,
        payment_method: "bkash", // Default, will be updated by gateway
        transaction_id: `UDP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        sender_number: profile?.phone || "N/A",
        coupon_id: couponId,
        status: "pending",
        gateway_type: "uddoktapay",
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 min expiry
      })
      .select()
      .single();

    if (paymentError || !payment) {
      console.error("Payment insert error:", paymentError);
      return new Response(
        JSON.stringify({ error: "Failed to create payment record" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call UddoktaPay API
    const gatewayBaseUrl = baseUrl.replace(/\/$/, "");
    const webhookUrl = `${supabaseUrl}/functions/v1/uddoktapay-webhook`;
    const successUrl = `${origin_url}/payment/success?invoice_id=${payment.id}`;
    const cancelUrl = `${origin_url}/payment/cancel?invoice_id=${payment.id}`;

    const uddoktaPayload = {
      full_name: profile?.full_name || user.email?.split("@")[0] || "User",
      email: profile?.email || user.email || "user@example.com",
      amount: amount.toString(),
      metadata: {
        payment_id: payment.id,
        user_id: user.id,
        course_id: course_id,
      },
      redirect_url: successUrl,
      return_type: "GET",
      cancel_url: cancelUrl,
      webhook_url: webhookUrl,
    };

    const uddoktaResponse = await fetch(`${gatewayBaseUrl}/checkout-v2`, {
      method: "POST",
      headers: {
        "RT-UDDOKTAPAY-API-KEY": apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(uddoktaPayload),
    });

    const uddoktaData = await uddoktaResponse.json();

    if (!uddoktaResponse.ok || !uddoktaData.payment_url) {
      console.error("UddoktaPay error:", uddoktaData);
      // Delete the pending payment since gateway call failed
      await supabase.from("payments").delete().eq("id", payment.id);
      return new Response(
        JSON.stringify({ error: "Failed to create payment with gateway", details: uddoktaData }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract invoice_id from payment_url if not directly provided
    // UddoktaPay embeds invoice_id in URL like: /checkout/INVOICE_ID or /gateway/INVOICE_ID
    let gatewayInvoiceId = uddoktaData.invoice_id;
    if (!gatewayInvoiceId && uddoktaData.payment_url) {
      const urlMatch = uddoktaData.payment_url.match(/\/(?:checkout|gateway)\/([^/?]+)/);
      if (urlMatch) {
        gatewayInvoiceId = urlMatch[1];
      }
    }
    console.log("Extracted gateway_invoice_id:", gatewayInvoiceId);

    // Update payment with invoice_id from gateway
    await supabase
      .from("payments")
      .update({ 
        gateway_invoice_id: gatewayInvoiceId,
        gateway_response: uddoktaData 
      })
      .eq("id", payment.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        payment_url: uddoktaData.payment_url,
        invoice_id: payment.id
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
