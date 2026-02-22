import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, rt-uddoktapay-api-key",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get API key from environment secrets (more secure)
    const envApiKey = Deno.env.get("UDDOKTAPAY_API_KEY");
    
    // Fallback to site_settings if env not set
    let apiKey = envApiKey;
    if (!apiKey) {
      const { data: onlinePaymentSetting } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "online_payment")
        .single();
      
      const onlinePayment = onlinePaymentSetting?.value as { api_key?: string } | null;
      apiKey = onlinePayment?.api_key;
    }

    if (!apiKey) {
      console.error("Online payment API key not configured");
      return new Response(
        JSON.stringify({ error: "Payment system not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify API key from header (UddoktaPay sends this)
    const headerApiKey = req.headers.get("RT-UDDOKTAPAY-API-KEY") || req.headers.get("rt-uddoktapay-api-key");
    if (headerApiKey !== apiKey) {
      console.error("Invalid API key in webhook");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse webhook body
    const webhookData = await req.json();
    console.log("Webhook received:", JSON.stringify(webhookData));

    const { 
      invoice_id, 
      status, 
      amount, 
      transaction_id,
      payment_method,
      sender_number,
      metadata 
    } = webhookData;

    if (!metadata?.payment_id) {
      console.error("Missing payment_id in metadata");
      return new Response(
        JSON.stringify({ error: "Missing payment_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Find the payment
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("*, courses(name)")
      .eq("id", metadata.payment_id)
      .single();

    if (paymentError || !payment) {
      console.error("Payment not found:", paymentError);
      return new Response(
        JSON.stringify({ error: "Payment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if already verified (idempotency)
    if (payment.status === "verified") {
      console.log("Payment already verified, skipping");
      return new Response(
        JSON.stringify({ success: true, message: "Already processed" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if transaction_id already used (prevent replay)
    if (transaction_id) {
      const { data: existingTrx } = await supabase
        .from("payments")
        .select("id")
        .eq("transaction_id", transaction_id)
        .neq("id", payment.id)
        .eq("status", "verified")
        .maybeSingle();

      if (existingTrx) {
        console.error("Transaction ID already used:", transaction_id);
        return new Response(
          JSON.stringify({ error: "Transaction already processed" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Validate amount
    const webhookAmount = parseFloat(amount);
    const paymentAmount = parseFloat(payment.amount);
    if (Math.abs(webhookAmount - paymentAmount) > 1) { // Allow 1 taka tolerance
      console.error("Amount mismatch:", { webhookAmount, paymentAmount });
      return new Response(
        JSON.stringify({ error: "Amount mismatch" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check status
    if (status !== "COMPLETED") {
      console.log("Payment not completed, status:", status);
      // Update with response but don't verify
      await supabase
        .from("payments")
        .update({
          gateway_response: webhookData,
          transaction_id: transaction_id || payment.transaction_id,
        })
        .eq("id", payment.id);

      return new Response(
        JSON.stringify({ success: true, message: "Status updated" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Payment completed - update and create enrollment
    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: "verified",
        verified_at: new Date().toISOString(),
        gateway_invoice_id: invoice_id,
        gateway_response: webhookData,
        transaction_id: transaction_id || payment.transaction_id,
        sender_number: sender_number || payment.sender_number,
      })
      .eq("id", payment.id);

    if (updateError) {
      console.error("Failed to update payment:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update payment" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if enrollment already exists
    const { data: existingEnrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", payment.user_id)
      .eq("course_id", payment.course_id)
      .maybeSingle();

    if (!existingEnrollment) {
      // Create enrollment
      const { error: enrollError } = await supabase
        .from("enrollments")
        .insert({
          user_id: payment.user_id,
          course_id: payment.course_id,
          payment_id: payment.id,
        });

      if (enrollError) {
        console.error("Failed to create enrollment:", enrollError);
        // Don't fail the webhook, payment is already verified
      }
    }

    // Update coupon used_count if applicable
    if (payment.coupon_id) {
      const { data: coupon } = await supabase
        .from("coupons")
        .select("used_count")
        .eq("id", payment.coupon_id)
        .single();
      
      if (coupon) {
        await supabase
          .from("coupons")
          .update({ used_count: (coupon.used_count || 0) + 1 })
          .eq("id", payment.coupon_id);
      }
    }

    // Send notification to user
    try {
      await supabase.from("user_notifications").insert({
        user_id: payment.user_id,
        title: "পেমেন্ট সফল! 🎉",
        message: `${(payment.courses as any)?.name || "কোর্স"} এ আপনার এনরোলমেন্ট সম্পন্ন হয়েছে।`,
        url: "/dashboard",
      });
    } catch (_) {
      // Ignore notification errors
    }

    console.log("Payment verified and enrollment created:", payment.id);

    return new Response(
      JSON.stringify({ success: true, message: "Payment verified and enrollment created" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
