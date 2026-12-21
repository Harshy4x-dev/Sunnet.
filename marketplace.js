
import { db } from "./firebase.js";

import {
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const productGrid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

let allListings = [];
let selectedCategory = "All";

function getCart() {
  try {
    return JSON.parse(localStorage.getItem("sunnetCart") || "[]");
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("sunnetCart", JSON.stringify(cart));
}

function addToCart(item) {
  const cart = getCart();
  const existing = cart.find(product => product.id === item.id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      id: item.id,
      title: item.title || item.name || "Product",
      price: Number(item.price) || 0,
      imageUrl: item.imageUrl || item.image || "",
      location: item.location || "Nigeria",
      sellerId: item.ownerId || "",
      quantity: 1
    });
  }

  saveCart(cart);
  return cart.length;
}

function renderListings() {
  if (!productGrid || !searchInput) return;

  const search = searchInput.value.trim().toLowerCase();

  const filtered = allListings.filter(item => {
    const title = (item.title || item.name || "").toLowerCase();
    const description = (item.description || "").toLowerCase();
    const category = (item.category || "").toLowerCase();

    const matchesSearch =
      title.includes(search) ||
      description.includes(search) ||
      category.includes(search);

    const matchesCategory =
      selectedCategory === "All" ||
      item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  productGrid.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent =
      "No approved products found. Please check back soon.";
    productGrid.appendChild(empty);
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement("article");
    card.className = "product";

    const image = document.createElement("img");
    image.src = item.imageUrl || item.image || "";
    image.alt = item.title || item.name || "Product";
    image.onerror = () => {
      image.style.display = "none";
    };

    const title = document.createElement("h3");
    title.textContent = item.title || item.name || "Untitled listing";

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = item.price != null
      ? "₦" + Number(item.price).toLocaleString("en-NG")
      : "Price not listed";

    const description = document.createElement("p");
    description.textContent = item.description || "";

    const location = document.createElement("small");
    location.textContent = item.location || "Nigeria";

    const detailsLink = document.createElement("a");
    detailsLink.href = "product.html?id=" + encodeURIComponent(item.id);
    detailsLink.textContent = "View product details";
    detailsLink.style.display = "block";
    detailsLink.style.marginTop = "12px";
    detailsLink.style.color = "#0B1B3B";
    detailsLink.style.fontWeight = "800";
    detailsLink.style.fontSize = "13px";
    detailsLink.style.textDecoration = "none";

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.textContent = "Add to Cart";
    addButton.style.width = "100%";
    addButton.style.marginTop = "12px";
    addButton.style.padding = "11px";
    addButton.style.border = "0";
    addButton.style.borderRadius = "9px";
    addButton.style.background = "#f47721";
    addButton.style.color = "#fff";
    addButton.style.fontWeight = "700";
    addButton.style.cursor = "pointer";

    addButton.addEventListener("click", () => {
      const count = addToCart(item);
      addButton.textContent = "Added to Cart ✓";
      addButton.disabled = true;

      setTimeout(() => {
        addButton.textContent = "Add to Cart";
        addButton.disabled = false;
      }, 1200);

      console.log("SUNNET cart items:", count);
    });

    card.append(
      image,
      title,
      price,
      description,
      location,
      detailsLink,
      addButton
    );

    productGrid.appendChild(card);
  });
}

async function loadListings() {
  if (!productGrid) return;

  try {
    const listingsQuery = query(
      collection(db, "listings"),
      where("status", "in", ["active", "approved"])
    );

    const snapshot = await getDocs(listingsQuery);

    allListings = snapshot.docs.map(document => ({
      id: document.id,
      ...document.data()
    }));

    renderListings();

  } catch (error) {
    console.error("SUNNET marketplace loading error:", error);

    productGrid.innerHTML =
      '<div class="empty">We could not load products. Please try again later.</div>';
  }
}

searchButton?.addEventListener("click", renderListings);
searchInput?.addEventListener("input", renderListings);

document.querySelectorAll(".categories button").forEach(button => {
  button.addEventListener("click", () => {
    selectedCategory = button.dataset.category || "All";

    document.querySelectorAll(".categories button")
      .forEach(item => { item.classList.remove("active"); item.setAttribute("aria-pressed", "false"); });

    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
    renderListings();
  });
});

loadListings();
