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

    const { invoice_id } = await req.json();

    if (!invoice_id) {
      return new Response(
        JSON.stringify({ error: "invoice_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Verifying invoice_id:", invoice_id);

    // Get online payment settings
    const envApiKey = Deno.env.get("UDDOKTAPAY_API_KEY");
    const envBaseUrl = Deno.env.get("UDDOKTAPAY_BASE_URL");
    
    const { data: onlinePaymentSetting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "online_payment")
      .single();

    const onlinePayment = onlinePaymentSetting?.value as { enabled: boolean; base_url: string; api_key: string } | null;
    const apiKey = envApiKey || onlinePayment?.api_key;
    const baseUrl = envBaseUrl || onlinePayment?.base_url;

    // First, try to find payment by our internal ID (UUID format)
    let payment = null;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    
    if (uuidRegex.test(invoice_id)) {
      // It's our internal payment ID
      const { data: paymentById } = await supabase
        .from("payments")
        .select("*, courses(name)")
        .eq("id", invoice_id)
        .maybeSingle();
      
      if (paymentById) {
        payment = paymentById;
        console.log("Found payment by internal ID:", payment.id);
      }
    }

    // If not found by internal ID, try by gateway_invoice_id
    if (!payment) {
      const { data: paymentByGateway } = await supabase
        .from("payments")
        .select("*, courses(name)")
        .eq("gateway_invoice_id", invoice_id)
        .maybeSingle();
      
      if (paymentByGateway) {
        payment = paymentByGateway;
        console.log("Found payment by gateway_invoice_id:", payment.id);
      }
    }

    // If still not found, call UddoktaPay verify API to get metadata
    if (!payment && apiKey && baseUrl) {
      console.log("Payment not found locally, calling UddoktaPay verify API...");
      
      const gatewayBaseUrl = baseUrl.replace(/\/$/, "");
      const verifyResponse = await fetch(`${gatewayBaseUrl}/verify-payment`, {
        method: "POST",
        headers: {
          "RT-UDDOKTAPAY-API-KEY": apiKey,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({ invoice_id }),
      });

      const verifyData = await verifyResponse.json();
      console.log("UddoktaPay verify response:", JSON.stringify(verifyData));

      if (verifyResponse.ok && verifyData.metadata?.payment_id) {
        // Found payment_id in metadata - fetch our payment record
        const { data: paymentByMetadata } = await supabase
          .from("payments")
          .select("*, courses(name)")
          .eq("id", verifyData.metadata.payment_id)
          .maybeSingle();
        
        if (paymentByMetadata) {
          payment = paymentByMetadata;
          console.log("Found payment via metadata:", payment.id);
          
          // Update gateway_invoice_id if not set (for future lookups)
          if (!payment.gateway_invoice_id || payment.gateway_invoice_id !== invoice_id) {
            await supabase
              .from("payments")
              .update({ gateway_invoice_id: invoice_id })
              .eq("id", payment.id);
          }

          // If payment is COMPLETED, process it immediately
          if (verifyData.status === "COMPLETED" && payment.status !== "verified") {
            const { error: updateError } = await supabase
              .from("payments")
              .update({
                status: "verified",
                verified_at: new Date().toISOString(),
                gateway_response: verifyData,
                transaction_id: verifyData.transaction_id || payment.transaction_id,
                sender_number: verifyData.sender_number || payment.sender_number,
              })
              .eq("id", payment.id);

            if (!updateError) {
              // Create enrollment
              const { data: existingEnrollment } = await supabase
                .from("enrollments")
                .select("id")
                .eq("user_id", payment.user_id)
                .eq("course_id", payment.course_id)
                .maybeSingle();

              if (!existingEnrollment) {
                await supabase
                  .from("enrollments")
                  .insert({
                    user_id: payment.user_id,
                    course_id: payment.course_id,
                    payment_id: payment.id,
                  });
                console.log("Enrollment created for user:", payment.user_id);
              }

              // Send notification
              try {
                await supabase.from("user_notifications").insert({
                  user_id: payment.user_id,
                  title: "পেমেন্ট সফল! 🎉",
                  message: `${(payment.courses as any)?.name || "কোর্স"} এ আপনার এনরোলমেন্ট সম্পন্ন হয়েছে।`,
                  url: "/dashboard",
                });
              } catch (_) {}

              return new Response(
                JSON.stringify({
                  success: true, 
                  status: "verified",
                  message: "Payment verified successfully"
                }),
                { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          }
        }
      }
    }

    if (!payment) {
      console.error("Payment not found for invoice_id:", invoice_id);
      return new Response(
        JSON.stringify({ error: "Payment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // If already verified, return success
    if (payment.status === "verified") {
      return new Response(
        JSON.stringify({ 
          success: true, 
          status: "verified",
          message: "Payment already verified"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // If not uddoktapay type, just return current status
    if (payment.gateway_type !== "uddoktapay") {
      return new Response(
        JSON.stringify({ 
          success: true, 
          status: payment.status,
          message: "Manual payment pending verification"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!apiKey || !baseUrl || !payment.gateway_invoice_id) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          status: payment.status,
          message: "Awaiting webhook confirmation"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call UddoktaPay verify API with stored gateway_invoice_id
    const gatewayBaseUrl = baseUrl.replace(/\/$/, "");
    
    const verifyResponse = await fetch(`${gatewayBaseUrl}/verify-payment`, {
      method: "POST",
      headers: {
        "RT-UDDOKTAPAY-API-KEY": apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({ invoice_id: payment.gateway_invoice_id }),
    });

    const verifyData = await verifyResponse.json();
    console.log("Verify response for stored gateway_invoice_id:", JSON.stringify(verifyData));

    if (!verifyResponse.ok) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          status: payment.status,
          message: "Verification pending"
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check status from verify API
    if (verifyData.status !== "COMPLETED") {
      return new Response(
        JSON.stringify({ 
          success: true, 
          status: "pending",
          message: `Payment status: ${verifyData.status}`
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Payment is completed - update
    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status: "verified",
        verified_at: new Date().toISOString(),
        gateway_response: verifyData,
        transaction_id: verifyData.transaction_id || payment.transaction_id,
        sender_number: verifyData.sender_number || payment.sender_number,
      })
      .eq("id", payment.id);

    if (updateError) {
      console.error("Failed to update payment:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update payment" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create enrollment if not exists
    const { data: existingEnrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", payment.user_id)
      .eq("course_id", payment.course_id)
      .maybeSingle();

    if (!existingEnrollment) {
      await supabase
        .from("enrollments")
        .insert({
          user_id: payment.user_id,
          course_id: payment.course_id,
          payment_id: payment.id,
        });
      console.log("Enrollment created for user:", payment.user_id);
    }

    // Send notification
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

    return new Response(
      JSON.stringify({
        success: true, 
        status: "verified",
        message: "Payment verified successfully"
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
