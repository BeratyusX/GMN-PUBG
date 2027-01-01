import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBfyxW0FEyKkfkHjCW82qfdeRoCRR7b9s8",
  authDomain: "pubg-console-df607.firebaseapp.com",
  projectId: "pubg-console-df607",
  storageBucket: "pubg-console-df607.firebasestorage.app",
  messagingSenderId: "733545085794",
  appId: "1:733545085794:web:0e4670d5c4d5ef4d570a3b",
  measurementId: "G-B2CS1NHYTK"
};

export const ADMIN_EMAIL = "BURAYA_KENDI_EPOSTANI_YAZ@gmail.com";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
