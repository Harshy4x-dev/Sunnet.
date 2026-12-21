import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

let currentUser = null;
let advertiserReady = false;
const campaignList = document.getElementById("campaignList");
const accountStatus = document.getElementById("accountStatus");
const submitButton = document.querySelector('button[onclick="submitCampaign()"]');
const message = document.createElement("p");
message.id = "campaignMessage";
message.setAttribute("role", "status");
message.style.cssText = "font-size:12px;line-height:1.6;margin-top:12px;color:#8A5A00";
submitButton?.insertAdjacentElement("afterend", message);

function showMessage(value, isError = false) {
  if (!message) return;
  message.textContent = value;
  message.style.color = isError ? "#B42318" : "#8A5A00";
}

function money(value) {
  return "₦" + Number(value || 0).toLocaleString("en-NG");
}

function renderCampaigns(records) {
  campaignList.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No campaigns submitted yet.";
    campaignList.appendChild(empty);
    return;
  }
  records.sort((a, b) => {
    const at = a.createdAt?.toMillis?.() || 0;
    const bt = b.createdAt?.toMillis?.() || 0;
    return bt - at;
  });
  records.forEach(campaign => {
    const item = document.createElement("div");
    item.className = "transaction";
    const details = document.createElement("span");
    details.textContent = (campaign.title || "Untitled campaign") +
      " · " + Number(campaign.days || 0) + " days · " + money(campaign.price);
    const status = document.createElement("span");
    status.className = "status";
    status.textContent = (campaign.status || "Pending") +
      " / " + (campaign.paymentStatus || "Unpaid");
    item.append(details, status);
    campaignList.appendChild(item);
  });
}

async function loadCampaigns(uid) {
  try {
    const campaignQuery = query(
      collection(db, "campaigns"),
      where("userId", "==", uid)
    );
    const snapshot = await getDocs(campaignQuery);
    renderCampaigns(snapshot.docs.map(item => item.data()));
  } catch (error) {
    console.error("Campaign loading error:", error);
    campaignList.textContent = "Campaign history could not be loaded. Please refresh.";
  }
}

onAuthStateChanged(auth, async user => {
  currentUser = user;
  advertiserReady = false;
  if (!user) {
    window.location.replace("auth.html");
    return;
  }
  if (accountStatus) accountStatus.textContent = "Verifying your advertiser account...";
  try {
    const profile = await getDoc(doc(db, "users", user.uid));
    if (!profile.exists() || profile.data().role !== "advertiser") {
      if (accountStatus) accountStatus.textContent = "This page is for SUNNET advertiser accounts. Redirecting to your account...";
      window.location.replace(profile.exists() && profile.data().role === "seller" ? "seller-dashboard.html" : "dashboard.html");
      return;
    }
    advertiserReady = true;
    if (accountStatus) accountStatus.textContent = "Signed in as " + (user.displayName || user.email || "SUNNET advertiser");
    await loadCampaigns(user.uid);
  } catch (error) {
    console.error("Advertiser account check:", error);
    if (accountStatus) accountStatus.textContent = "We could not verify this account. Please refresh or sign in again.";
  }
});

document.getElementById("signOutLink")?.addEventListener("click", async event => {
  event.preventDefault();
  try {
    await signOut(auth);
    window.location.replace("auth.html");
  } catch (error) {
    showMessage("Could not sign out. Please try again.", true);
  }
});

window.submitCampaign = async function () {
  const title = document.getElementById("adTitle").value.trim();
  const description = document.getElementById("adDescription").value.trim();
  const category = document.getElementById("adCategory").value;
  if (!currentUser || !advertiserReady) {
    showMessage("Please sign in with your advertiser account before submitting.", true);
    return;
  }
  if (title.length < 4 || title.length > 100) {
    showMessage("Enter a campaign title between 4 and 100 characters.", true);
    return;
  }
  if (description.length < 10 || description.length > 1000) {
    showMessage("Enter a description between 10 and 1,000 characters.", true);
    return;
  }
  if (!category) {
    showMessage("Choose an advertising category.", true);
    return;
  }
  const selectedPackage = document.querySelector(".package.selected");
  if (!selectedPackage) {
    showMessage("Choose a promotion duration.", true);
    return;
  }
  const days = Number(selectedPackage.dataset.days);
  const price = Number(selectedPackage.dataset.price);
  const validPackages = {1:500,3:1200,7:2500,14:4000,30:6500};
  if (validPackages[days] !== price) {
    showMessage("That advertising package is not valid. Please select it again.", true);
    return;
  }
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
  }
  showMessage("Saving your campaign details...");
  try {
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
    document.getElementById("adTitle").value = "";
    document.getElementById("adDescription").value = "";
    document.getElementById("adCategory").value = "";
    showMessage("Campaign submitted. It is pending review and remains unpaid. No payment has been taken.");
    await loadCampaigns(currentUser.uid);
  } catch (error) {
    console.error("Campaign submission error:", error);
    showMessage("Could not submit the campaign. Please try again or contact SUNNET support.", true);
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "Submit campaign for review";
    }
  }
};
