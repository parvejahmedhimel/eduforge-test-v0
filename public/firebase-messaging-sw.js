// Firebase Messaging Service Worker
importScripts("https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyD6gahZCEe3dwdK8qxUXnvKJqvkY_7Z8xM",
  authDomain: "edup-7b6ad.firebaseapp.com",
  projectId: "edup-7b6ad",
  storageBucket: "edup-7b6ad.firebasestorage.app",
  messagingSenderId: "785081989182",
  appId: "1:785081989182:web:c9ebe8898146c2ab40796f"
});

const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Background message received:', payload);
  
  const notificationTitle = payload.notification?.title || payload.data?.title || 'EduForge';
  const notificationOptions = {
    body: payload.notification?.body || payload.data?.body || 'নতুন আপডেট আছে!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [100, 50, 100],
    data: {
      url: payload.data?.url || payload.fcmOptions?.link || '/'
    },
    actions: [
      { action: 'open', title: 'দেখুন' },
      { action: 'close', title: 'বাদ দিন' }
    ]
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(urlToOpen) && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});
