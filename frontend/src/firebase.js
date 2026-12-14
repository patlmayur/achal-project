import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile,
  signOut
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'YOUR_FIREBASE_API_KEY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mayur-demo-clg.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mayur-demo-clg',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'mayur-demo-clg.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '183014606777',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:183014606777:web:764fee3406b45ca8779868',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-E08LT35TEW'
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
export const auth = getAuth(app);
auth.useDeviceLanguage();

// Google Authentication
export const googleProvider = new GoogleAuthProvider();

// Initialize Analytics (browser only)
let analytics = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}

export {
  app as firebaseApp,
  analytics,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile,
  signOut
};

export default app;
