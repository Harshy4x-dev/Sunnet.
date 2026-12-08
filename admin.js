
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const ADMIN_UID = "ZI09Lbor9NVEz5hYuqfl2DB7SGu1";

const money = (amount) =>
  "₦" + Number(amount || 0).toLocaleString("en-NG");

function show(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function renderRows(id, rows, fields) {
  const container = document.getElementById(id);
  if (!container) return;

  container.replaceChildren();

  if (!rows.length) {
    container.textContent = "No records available yet.";
    return;
  }

  const table = document.createElement("table");
  table.className = "admin-table";

  const header = document.createElement("tr");

  fields.forEach((field) => {
    const th = document.createElement("th");
    th.textContent = field.label;
    header.appendChild(th);
  });

  table.appendChild(header);

  rows.slice(0, 8).forEach((record) => {
    const tr = document.createElement("tr");

    fields.forEach((field) => {
      const td = document.createElement("td");
      const value = record[field.key];

      td.textContent =
        value === undefined || value === null
          ? "—"
          : String(value);

      tr.appendChild(td);
    });

    table.appendChild(tr);
  });

  container.appendChild(table);
}

async function loadAdminDashboard() {
  show("adminStatus", "Loading your dashboard...");

  try {
    const [
      usersSnapshot,
      campaignsSnapshot,
      paymentsSnapshot,
      withdrawalsSnapshot,
      adTransactionsSnapshot
    ] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "campaigns")),
      getDocs(collection(db, "payments")),
      getDocs(collection(db, "withdrawals")),
      getDocs(collection(db, "advertisingTransactions"))
    ]);

    const users = usersSnapshot.docs.map(doc => doc.data());
    const campaigns = campaignsSnapshot.docs.map(doc => doc.data());
    const payments = paymentsSnapshot.docs.map(doc => doc.data());
    const withdrawals = withdrawalsSnapshot.docs.map(doc => doc.data());
    const adTransactions = adTransactionsSnapshot.docs.map(doc => doc.data());

    const verifiedPayments = payments.filter(
      payment => payment.status === "verified"
    );

    const pendingWithdrawals = withdrawals.filter(
      item => item.status === "pending"
    );

    const verifiedTotal = verifiedPayments.reduce(
      (sum, payment) => sum + Number(payment.amount || 0), 0
    );

    const advertisingTotal = adTransactions
      .filter(item => item.status === "verified")
      .reduce(
        (sum, item) => sum + Number(item.amount || 0), 0
      );

    show("totalUsers", users.length);
    show("totalCampaigns", campaigns.length);
    show("totalPayments", money(verifiedTotal));
    show("pendingWithdrawals", pendingWithdrawals.length);
    show("adTransactions", money(advertisingTotal));

    show(
      "platformRevenue",
      "Not configured"
    );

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

    show("adminStatus", "Administrator access confirmed.");
  } catch (error) {
    console.error("Admin dashboard error:", error);
    show(
      "adminStatus",
      "Could not load records. Check Firebase permissions."
    );
  }
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "auth.html";
    return;
  }

  if (user.uid !== ADMIN_UID) {
    show("adminStatus", "Access denied.");
    window.location.href = "dashboard.html";
    return;
  }

  loadAdminDashboard();
});

document.getElementById("logoutButton")?.addEventListener(
  "click",
  async () => {
    await signOut(auth);
    window.location.href = "auth.html";
  }
);
