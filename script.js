
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const listingGrid = document.getElementById("listingGrid");

searchForm.addEventListener("submit", function(event) {
  event.preventDefault();

  const query = searchInput.value.trim().toLowerCase();
  const products = listingGrid.querySelectorAll(".product");
  let matches = 0;

  products.forEach(product => {
    const content = product.textContent.toLowerCase();
    const found = !query || content.includes(query);
    product.style.display = found ? "" : "none";
    if (found) matches++;
  });

  if (matches === 0) {
    alert("No sample listings found. More listings will appear as SUNNET grows.");
  }
});
