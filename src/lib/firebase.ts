import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: 'AIzaSyDp999vSwq7cdqT0jhe18UGIF7Sw9TzLco',
  authDomain: 'burkitservice.firebaseapp.com',
  projectId: 'burkitservice',
  storageBucket: 'burkitservice.firebasestorage.app',
  messagingSenderId: '108977638947',
  appId: '1:108977638947:web:c70f54f2d1e65f05abeb96',
  measurementId: 'G-S17W24NJJM',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export let analytics: Analytics | null = null;

export const analyticsReady: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isSupported()
        .then((supported) => {
          if (supported) {
            analytics = getAnalytics(app);
            return analytics;
          }
          return null;
        })
        .catch(() => null)
    : Promise.resolve(null);
