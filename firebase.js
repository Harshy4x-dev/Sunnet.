import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBDFFAdhQY4k0rM1c5pzqT_MA7qZaButIE",
  authDomain: "sunnet-6.firebaseapp.com",
  projectId: "sunnet-6",
  storageBucket: "sunnet-6.firebasestorage.app",
  messagingSenderId: "781989381342",
  appId: "1:781989381342:web:cfde34b0129357b8f9ae4f",
  measurementId: "G-43J4HDPTY5"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
