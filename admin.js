import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";\nimport { collection, query, where, getDocs, doc, updateDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const money = value => "₦" + Number(value || 0).toLocaleString("en-NG");

function show(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
}

function renderRows(id, rows, fields) {
  const container = $(id);
  if (!container) return;
  container.replaceChildren();
  if (!rows.length) {
    container.textContent = "No records available yet.";
    return;
  }
  const table = document.createElement("table");
  table.className = "admin-table";
  const header = document.createElement("tr");
  fields.forEach(field => {
    const th = document.createElement("th");
    th.textContent = field.label;
    header.appendChild(th);
  });
  table.appendChild(header);
  rows.slice(0, 8).forEach(record => {
    const tr = document.createElement("tr");
    fields.forEach(field => {
      const td = document.createElement("td");
      const value = record[field.key];
      td.textContent = value == null ? "—" : String(value);
      tr.appendChild(td);
    });
    table.appendChild(tr);
  });
  container.appendChild(table);
}


async function loadSellerApplications() {
  const host = $("sellerApplications");
  if (!host) return;
  host.textContent = "Loading seller applications...";
  try {
    const snapshot = await getDocs(query(collection(db, "sellerApplications"), where("status", "==", "pending")));
    host.replaceChildren();
    if (snapshot.empty) { host.textContent = "No pending seller applications."; return; }
    snapshot.forEach(item => {
      const d = item.data();
      const card = document.createElement("article");
      card.style.cssText = "padding:16px;margin:12px 0;border:1px solid #d8e0ea;border-radius:12px;background:var(--sn-card,#fff)";
      const title = document.createElement("h3"); title.textContent = d.storeName || d.fullName || "Seller application";
      const details = document.createElement("p");
      details.textContent = [d.fullName,d.email,d.phone,[d.city,d.state,d.country].filter(Boolean).join(", "),d.storeDescription].filter(Boolean).join(" · ");
      details.style.cssText = "font-size:12px;line-height:1.7;overflow-wrap:anywhere";
      const actions = document.createElement("div"); actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
      const approve = document.createElement("button"); approve.textContent = "Approve seller"; approve.className = "btn";
      const reject = document.createElement("button"); reject.textContent = "Reject"; reject.className = "btn";
      approve.addEventListener("click", () => decideSeller(item.id, "approved", approve, reject));
      reject.addEventListener("click", () => decideSeller(item.id, "rejected", approve, reject));
      actions.append(approve,reject); card.append(title,details,actions); host.append(card);
    });
  } catch (error) { console.error(error); host.textContent = "Could not load seller applications: " + error.message; }
}
async function decideSeller(uid, status, approve, reject) {
  approve.disabled = true; reject.disabled = true;
  try {
    await updateDoc(doc(db, "sellerApplications", uid), { status, reviewedAt: serverTimestamp() });
    if (status === "approved") {
      await setDoc(doc(db, "users", uid), { role: "seller", sellerApproved: true, sellerApprovedAt: serverTimestamp() }, { merge: true });
    }
    await loadSellerApplications();
  } catch (error) {
    console.error(error); show("adminStatus", "Could not update seller application: " + error.message);
    approve.disabled = false; reject.disabled = false;
  }
}
\nasync function loadAdminDashboard(user) {
  show("adminStatus", "Loading secure administrator data...");
  try {
    const token = await user.getIdToken(true);
    const response = await fetch("/api/admin-overview", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store"
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Administrator access denied.");
    }
    const records = result.records || {};
    const users = records.users || [];
    const campaigns = records.campaigns || [];
    const payments = records.payments || [];
    const withdrawals = records.withdrawals || [];
    const adTransactions = records.advertisingTransactions || [];

    const verifiedPayments = payments.filter(item => item.status === "verified");
    const pendingWithdrawals = withdrawals.filter(item => item.status === "pending");
    const verifiedTotal = verifiedPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const advertisingTotal = adTransactions
      .filter(item => item.status === "verified")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    show("totalUsers", users.length);
    show("totalCampaigns", campaigns.length);
    show("totalPayments", money(verifiedTotal));
    show("pendingWithdrawals", pendingWithdrawals.length);
    show("adTransactions", money(advertisingTotal));
    show("platformRevenue", "Not configured");

    renderRows("usersList", users, [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "role", label: "Account type" }
    ]);
    renderRows("campaignList", campaigns, [
      { key: "title", label: "Advertisement" },
      { key: "days", label: "Duration" },
      { key: "status", label: "Status" },
      { key: "paymentStatus", label: "Payment" }
    ]);
    renderRows("withdrawalList", withdrawals, [
      { key: "userId", label: "User ID" },
      { key: "amount", label: "Amount" },
      { key: "status", label: "Status" }
    ]);
    await loadSellerApplications();\n    show("adminStatus", "Secure administrator access confirmed.");
  } catch (error) {
    console.error("SUNNET admin dashboard:", error);
    show("adminStatus", error.message || "Could not load administrator data.");
  }
}

onAuthStateChanged(auth, user => {
  if (!user) {
    window.location.href = "auth.html";
    return;
  }
  loadAdminDashboard(user);
});

$("logoutButton")?.addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "auth.html";
});
