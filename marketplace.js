
import { db } from "./firebase.js";

import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const productGrid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const searchButton = document.getElementById("searchButton");

let allListings = [];
let selectedCategory = "All";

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
    productGrid.innerHTML =
      '<div class="empty">No listings found yet. Please check back soon.</div>';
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

    card.append(image, title, price, description, location);
    productGrid.appendChild(card);
  });
}

async function loadListings() {
  if (!productGrid) return;

  try {
    const snapshot = await getDocs(collection(db, "listings"));

    allListings = snapshot.docs
      .map(document => ({
        id: document.id,
        ...document.data()
      }))
      .filter(item =>
        item.status === "active" || item.status === "approved"
      );

    renderListings();
  } catch (error) {
    console.error("Marketplace loading error:", error);
    productGrid.innerHTML =
      '<div class="empty">We could not load listings. Please try again later.</div>';
  }
}

searchButton?.addEventListener("click", renderListings);
searchInput?.addEventListener("input", renderListings);

document.querySelectorAll(".categories button")
  .forEach(button => {
    button.addEventListener("click", () => {
      selectedCategory = button.dataset.category || "All";

      document.querySelectorAll(".categories button")
        .forEach(item => item.classList.remove("active"));

      button.classList.add("active");
      renderListings();
    });
  });

loadListings();
