import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getFCMToken, onForegroundMessage } from "@/lib/firebase";
import { toast } from "sonner";
import type { User } from "@supabase/supabase-js";

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export const usePushNotifications = () => {
  const [permission, setPermission] = useState<PermissionState>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Get user directly from Supabase to avoid useAuth context dependency
  useEffect(() => {
    let mounted = true;
    
    supabase.auth.getUser().then(({ data }) => {
      if (mounted) setUser(data.user);
    });
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (mounted) setUser(session?.user ?? null);
    });
    
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      setPermission('unsupported');
      return;
    }
    setPermission(Notification.permission as PermissionState);
    
    // Check if already subscribed
    const existingToken = localStorage.getItem('fcm_token');
    if (existingToken && Notification.permission === 'granted') {
      setIsSubscribed(true);
    }
  }, []);

  // Listen for foreground messages
  useEffect(() => {
    if (permission !== 'granted') return;

    const unsubscribe = onForegroundMessage((payload) => {
      // Show toast for foreground notifications
      toast(payload.notification?.title || 'নতুন নোটিফিকেশন', {
        description: payload.notification?.body,
        action: payload.data?.url ? {
          label: 'দেখুন',
          onClick: () => window.location.href = payload.data.url
        } : undefined
      });
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [permission]);

  const saveTokenToDatabase = useCallback(async (token: string) => {
    try {
      const { error } = await supabase
        .from('push_subscriptions')
        .upsert({
          subscription_id: token,
          user_id: user?.id || null,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'subscription_id'
        });

      if (error) {
        console.error('Failed to save FCM token:', error);
        return false;
      }

      localStorage.setItem('fcm_token', token);
      console.log('FCM token saved to database');
      return true;
    } catch (error) {
      console.error('Error saving token:', error);
      return false;
    }
  }, [user]);

  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      return 'unsupported';
    }

    setLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result as PermissionState);
      
      if (result === 'granted') {
        // Get FCM token
        const token = await getFCMToken();
        
        if (token) {
          const saved = await saveTokenToDatabase(token);
          
          if (saved) {
            setIsSubscribed(true);
            
            // Show confirmation notification
            if ('serviceWorker' in navigator) {
              const registration = await navigator.serviceWorker.ready;
              await registration.showNotification('নোটিফিকেশন চালু হয়েছে! 🎉', {
                body: 'আপনি এখন থেকে সকল আপডেট পাবেন',
                icon: '/icon-192.png',
                badge: '/icon-192.png',
              });
            }
          }
        }
      }
      
      return result;
    } catch (error) {
      console.error('Permission request failed:', error);
      return 'denied';
    } finally {
      setLoading(false);
    }
  }, [saveTokenToDatabase]);

  // Update token when user logs in
  useEffect(() => {
    if (user && permission === 'granted') {
      const existingToken = localStorage.getItem('fcm_token');
      if (existingToken) {
        // Update the token with user_id
        saveTokenToDatabase(existingToken);
      }
    }
  }, [user, permission, saveTokenToDatabase]);

  return {
    permission,
    isSubscribed,
    loading,
    requestPermission,
    isSupported: permission !== 'unsupported',
    user, // Expose user so consumers don't need to call useAuth again
  };
};
