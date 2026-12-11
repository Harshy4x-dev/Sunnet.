
import { auth, db } from "./Firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp,
  getDoc
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const form = document.getElementById("auth-form");
const message = document.getElementById("auth-message");

function showMessage(text) {
  if (message) message.textContent = text;
}

function dashboardFor(role) {
  if (role === "seller") return "seller-dashboard.html";
  if (role === "advertiser") return "advertiser-dashboard.html";
  if (role === "restaurant") return "restaurant-dashboard.html";
  return "dashboard.html";
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("fullName")?.value.trim();
  const email = document.getElementById("email")?.value.trim();
  const password = document.getElementById("password")?.value;
  const role = document.getElementById("accountType")?.value;
  const mode = form.dataset.mode || "register";

  if (!email || !password) {
    showMessage("Enter your email and password.");
    return;
  }

  try {
    showMessage("Please wait...");

    if (mode === "register") {
      if (!name) {
        showMessage("Enter your full name.");
        return;
      }

      if (!["buyer", "seller", "advertiser"].includes(role)) {
        showMessage("Choose a valid account type.");
        return;
      }

      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      await setDoc(doc(db, "users", result.user.uid), {
        name,
        email,
        role,
        createdAt: serverTimestamp()
      });

      window.location.href = dashboardFor(role);

    } else {
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      const userDoc = await getDoc(
        doc(db, "users", result.user.uid)
      );

      if (!userDoc.exists()) {
        showMessage("Account profile not found. Contact support.");
        return;
      }

      const userData = userDoc.data();

      window.location.href = dashboardFor(userData.role);
    }

  } catch (error) {
    console.error("SUNNET authentication error:", error);

    showMessage(
      error.code === "auth/email-already-in-use"
        ? "This email is already registered."
        : error.code === "auth/invalid-credential"
        ? "Incorrect email or password."
        : error.message || "Something went wrong. Please try again."
    );
  }
});
