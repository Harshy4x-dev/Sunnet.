
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

let currentUser = null;

const campaignList = document.getElementById("campaignList");

onAuthStateChanged(auth, (user) => {
  currentUser = user;

  if (user) {
    loadCampaigns(user.uid);
  }
});

async function loadCampaigns(uid) {
  try {
    const campaignQuery = query(
      collection(db, "campaigns"),
      where("userId", "==", uid)
    );

    const snapshot = await getDocs(campaignQuery);

    campaignList.innerHTML = "";

    if (snapshot.empty) {
      campaignList.innerHTML =
        '<p class="muted">No campaigns submitted yet.</p>';
      return;
    }

    snapshot.forEach((doc) => {
      const campaign = doc.data();

      const item = document.createElement("div");
      item.className = "transaction";

      const details = document.createElement("span");
      details.textContent =
        campaign.title + " · " + campaign.days + " days";

      const status = document.createElement("span");
      status.className = "status";
      status.textContent = campaign.status || "Pending";

      item.append(details, status);
      campaignList.appendChild(item);
    });

  } catch (error) {
    console.error("Campaign loading error:", error);
  }
}

window.submitCampaign = async function () {
  const title = document.getElementById("adTitle").value.trim();
  const description =
    document.getElementById("adDescription").value.trim();
  const category = document.getElementById("adCategory").value;

  if (!currentUser) {
    alert("Please log in to submit an advertisement.");
    window.location.href = "auth.html";
    return;
  }

  if (!title || !description || !category) {
    alert("Please complete all advertisement details.");
    return;
  }

  const selectedPackage =
    document.querySelector(".package.selected");

  if (!selectedPackage) {
    alert("Please select a promotion package.");
    return;
  }

  const days = Number(selectedPackage.dataset.days);
  const price = Number(selectedPackage.dataset.price);

  try {
    const button = document.querySelector(
      'button[onclick="submitCampaign()"]'
    );

    button.disabled = true;
    button.textContent = "Saving...";

    await addDoc(collection(db, "campaigns"), {
      userId: currentUser.uid,
      title,
      description,
      category,
      days,
      price,
      status: "Pending approval",
      paymentStatus: "Unpaid",
      createdAt: serverTimestamp()
    });

    alert(
      "Campaign details saved successfully! Your advertisement is awaiting payment and approval."
    );

    document.getElementById("adTitle").value = "";
    document.getElementById("adDescription").value = "";
    document.getElementById("adCategory").value = "";

    await loadCampaigns(currentUser.uid);

    button.textContent = "Continue to Promotion";
    button.disabled = false;

  } catch (error) {
    console.error(error);
    alert("Could not save campaign. We will check the Firebase permissions.");

    const button = document.querySelector(
      'button[onclick="submitCampaign()"]'
    );

    if (button) {
      button.disabled = false;
      button.textContent = "Continue to Promotion";
    }
  }
};
