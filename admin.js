import { auth } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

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

async function loadAdminDashboard(user) {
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
    show("adminStatus", "Secure administrator access confirmed.");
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
