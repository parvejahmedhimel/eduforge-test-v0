import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage, Messaging } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyD6gahZCEe3dwdK8qxUXnvKJqvkY_7Z8xM",
  authDomain: "edup-7b6ad.firebaseapp.com",
  projectId: "edup-7b6ad",
  storageBucket: "edup-7b6ad.appspot.com",
  messagingSenderId: "785081989182",
  appId: "1:785081989182:web:c9ebe8898146c2ab40796f"
};

// VAPID Key for web push
export const VAPID_KEY = "BNWLNtM3na1H_jetlxEEQn0Q36KjnwtJ5loJogQTmPt4A24Fwn8uC7YF1O6jCPX8qmwqYHZ-PNgeHgl4L47SDNk";

// Initialize Firebase
export const firebaseApp = initializeApp(firebaseConfig);

// Get messaging instance (only in browser)
let messaging: Messaging | null = null;

export const getFirebaseMessaging = (): Messaging | null => {
  if (typeof window === 'undefined') return null;
  
  if (!messaging && 'Notification' in window && 'serviceWorker' in navigator) {
    try {
      messaging = getMessaging(firebaseApp);
    } catch (error) {
      console.error('Failed to initialize Firebase Messaging:', error);
      return null;
    }
  }
  
  return messaging;
};

// Wait for service worker to be ready
const waitForServiceWorkerActive = async (registration: ServiceWorkerRegistration): Promise<void> => {
  if (registration.active) return;
  
  return new Promise((resolve) => {
    const sw = registration.installing || registration.waiting;
    if (!sw) {
      resolve();
      return;
    }
    
    sw.addEventListener('statechange', () => {
      if (sw.state === 'activated') {
        resolve();
      }
    });
  });
};

// Get FCM token
export const getFCMToken = async (): Promise<string | null> => {
  const messagingInstance = getFirebaseMessaging();
  if (!messagingInstance) return null;

  try {
    // Register service worker first
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    console.log('Firebase SW registered:', registration);

    // Wait for SW to be active
    await waitForServiceWorkerActive(registration);
    console.log('Firebase SW is now active');

    const token = await getToken(messagingInstance, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration
    });

    if (token) {
      console.log('✅ FCM Token:', token);
      return token;
    } else {
      console.log('No FCM token available');
      return null;
    }
  } catch (error) {
    console.error('Error getting FCM token:', error);
    return null;
  }
};

// Listen for foreground messages
export const onForegroundMessage = (callback: (payload: any) => void) => {
  const messagingInstance = getFirebaseMessaging();
  if (!messagingInstance) return () => {};

  return onMessage(messagingInstance, (payload) => {
    console.log('Foreground message received:', payload);
    callback(payload);
  });
};
