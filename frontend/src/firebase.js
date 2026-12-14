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
  apiKey: "AIzaSyDzbVZmCPBi6DBfNw22xspvmH4bynNq--E",
  authDomain: "mayur-demo-clg.firebaseapp.com",
  projectId: "mayur-demo-clg",
  storageBucket: "mayur-demo-clg.firebasestorage.app",
  messagingSenderId: "183014606777",
  appId: "1:183014606777:web:764fee3406b45ca8779868",
  measurementId: "G-E08LT35TEW"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
auth.useDeviceLanguage();
const googleProvider = new GoogleAuthProvider();

let analytics = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(firebaseApp);
    }
  })
  .catch(() => {});

export {
  firebaseApp,
  analytics,
  auth,
  googleProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile,
  signOut
};
