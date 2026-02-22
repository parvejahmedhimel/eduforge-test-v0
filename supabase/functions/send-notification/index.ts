import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Get the user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin
    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (!roles) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { title, message, url } = await req.json();

    if (!title || !message) {
      return new Response(
        JSON.stringify({ error: 'Title and message are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get PushNotifications.io API key
    const pushApiKey = Deno.env.get('PUSHNOTIFICATIONS_API_KEY');
    if (!pushApiKey) {
      console.error('PUSHNOTIFICATIONS_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Push notification API not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Sending notification via PushNotifications.io API');
    console.log('API Key length:', pushApiKey.length);

    // Send notification via PushNotifications.io API
    const pushResponse = await fetch('https://api.pushnotifications.io/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${pushApiKey}`
      },
      body: JSON.stringify({
        title,
        body: message,
        url: url || undefined,
        icon: 'https://edu-forge-engine.lovable.app/icon-192.png'
      })
    });

    let recipientsCount = 0;
    let status = 'sent';

    const responseText = await pushResponse.text();
    console.log('Push API response status:', pushResponse.status);
    console.log('Push API response:', responseText);

    if (pushResponse.ok) {
      try {
        const pushData = JSON.parse(responseText);
        recipientsCount = pushData.recipients || pushData.count || 0;
      } catch (e) {
        console.error('Failed to parse push response:', e);
      }
    } else {
      console.error('Push API error:', pushResponse.status, responseText);
      status = 'failed';
    }

    // Store notification in database using service role
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    await adminClient.from('notifications').insert({
      title,
      message,
      url,
      sent_by: user.id,
      recipients_count: recipientsCount,
      status
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Notification sent successfully',
        recipients: recipientsCount 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
