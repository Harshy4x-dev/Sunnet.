
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyD_A41Jn-NcWWC-YkWED_0binz3gzqgFMf0",
  authDomain: "sunnet-1.firebaseapp.com",
  projectId: "sunnet-1",
  storageBucket: "sunnet-1.firebasestorage.app",
  messagingSenderId: "123918725924",
  appId: "1:123918725924:web:c94083d52f4b548cfdb9b1",
  measurementId: "G-SDGMTDB9B0"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
