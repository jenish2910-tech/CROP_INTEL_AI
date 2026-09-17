// farmer.js — CropIntel Farmer Connection Platform Logic

let products = [];
let requests = [];
let predictions = [];

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getDomElements() {
  return {
    productForm: document.getElementById("product-form"),
    buyForm: document.getElementById("buy-form"),
    productDisplay: document.getElementById("product-display"),
    buyRequestDisplay: document.getElementById("buy-request-display"),
    predictionHistoryDisplay: document.getElementById("prediction-history-display"),
    productCount: document.getElementById("product-count"),
    requestCount: document.getElementById("request-count"),
    historyCount: document.getElementById("history-count")
  };
}

function loadStoredFarmerData() {
  try {
    const p = localStorage.getItem("cropintel_farmer_products");
    products = p ? JSON.parse(p) : [];
  } catch (e) {
    products = [];
  }

  try {
    const r = localStorage.getItem("cropintel_farmer_requests");
    requests = r ? JSON.parse(r) : [];
  } catch (e) {
    requests = [];
  }

  try {
    const pred = localStorage.getItem("cropintel_predictions");
    predictions = pred ? JSON.parse(pred) : [
      { id: "pred_1", crop: "Wheat (HD-2967)", yield: "4.2 Tons/Hectare", date: new Date().toISOString() },
      { id: "pred_2", crop: "Rice (Basmati 370)", yield: "3.8 Tons/Hectare", date: new Date(Date.now() - 86400000 * 3).toISOString() }
    ];
  } catch (e) {
    predictions = [];
  }
}

function saveFarmerProducts() {
  try {
    localStorage.setItem("cropintel_farmer_products", JSON.stringify(products));
  } catch (e) {
    console.warn("Could not save products to localStorage", e);
  }
}

function saveFarmerRequests() {
  try {
    localStorage.setItem("cropintel_farmer_requests", JSON.stringify(requests));
  } catch (e) {
    console.warn("Could not save requests to localStorage", e);
  }
}

function savePredictions() {
  try {
    localStorage.setItem("cropintel_predictions", JSON.stringify(predictions));
  } catch (e) {
    console.warn("Could not save predictions to localStorage", e);
  }
}

function updateProductCount() {
  const { productCount } = getDomElements();
  if (productCount) {
    productCount.textContent = `${products.length} Product${products.length !== 1 ? "s" : ""}`;
  }
}

function updateRequestCount() {
  const { requestCount } = getDomElements();
  if (requestCount) {
    requestCount.textContent = `${requests.length} Request${requests.length !== 1 ? "s" : ""}`;
  }
}

function updateHistoryCount() {
  const { historyCount } = getDomElements();
  if (historyCount) {
    historyCount.textContent = `${predictions.length} Prediction${predictions.length !== 1 ? "s" : ""}`;
  }
}

function createProductItem(product, index) {
  return `
    <div class="listing-item" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
      <div class="listing-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="listing-title" style="font-weight: 700; font-size: 1.1rem; color: #10b981;">${escapeHtml(product.name)}</div>
          <div class="listing-price" style="font-weight: 600; color: #38bdf8; font-size: 1rem; margin-top: 4px;">Price: ${escapeHtml(product.price)}</div>
        </div>
        <button class="delete-btn" onclick="removeProduct(${index})" style="background: #ef4444; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.85rem;">
          <i class="fas fa-trash"></i> Delete
        </button>
      </div>
      <div class="listing-details" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 12px; font-size: 0.88rem; opacity: 0.9;">
        <div class="listing-detail"><i class="fas fa-user" style="color:#a7f3d0;"></i> ${escapeHtml(product.sellerName)}</div>
        <div class="listing-detail"><i class="fas fa-phone" style="color:#a7f3d0;"></i> ${escapeHtml(product.contact)}</div>
        <div class="listing-detail"><i class="fas fa-boxes" style="color:#a7f3d0;"></i> Qty: ${escapeHtml(product.quantity)}</div>
        <div class="listing-detail"><i class="fas fa-calendar-alt" style="color:#a7f3d0;"></i> ${escapeHtml(product.createdAt || new Date().toLocaleDateString())}</div>
      </div>
    </div>
  `;
}

function createRequestItem(request, index) {
  return `
    <div class="listing-item" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
      <div class="listing-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="listing-title" style="font-weight: 700; font-size: 1.1rem; color: #38bdf8;">${escapeHtml(request.productName)}</div>
          <div class="listing-price" style="font-weight: 600; color: #10b981; font-size: 1rem; margin-top: 4px;">Needed Qty: ${escapeHtml(request.quantity)}</div>
        </div>
        <button class="delete-btn" onclick="removeRequest(${index})" style="background: #ef4444; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.85rem;">
          <i class="fas fa-trash"></i> Delete
        </button>
      </div>
      <div class="listing-details" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 12px; font-size: 0.88rem; opacity: 0.9;">
        <div class="listing-detail"><i class="fas fa-user" style="color:#38bdf8;"></i> ${escapeHtml(request.buyerName)}</div>
        <div class="listing-detail"><i class="fas fa-phone" style="color:#38bdf8;"></i> ${escapeHtml(request.contact)}</div>
        <div class="listing-detail"><i class="fas fa-calendar-alt" style="color:#38bdf8;"></i> ${escapeHtml(request.createdAt || new Date().toLocaleDateString())}</div>
      </div>
    </div>
  `;
}

function createPredictionItem(prediction, index) {
  const dateStr = prediction.date ? new Date(prediction.date).toLocaleDateString() : new Date().toLocaleDateString();
  return `
    <div class="listing-item" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
      <div class="listing-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div class="listing-title" style="font-weight: 700; font-size: 1.1rem; color: #f59e0b;">🌾 ${escapeHtml(prediction.crop)}</div>
          <div class="listing-price" style="font-weight: 600; color: #10b981; font-size: 1rem; margin-top: 4px;">Predicted Yield: ${escapeHtml(prediction.yield)}</div>
        </div>
        <button class="delete-btn" onclick="removePrediction(${index})" style="background: #ef4444; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.85rem;">
          <i class="fas fa-trash"></i> Delete
        </button>
      </div>
      <div class="listing-details" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 12px; font-size: 0.88rem; opacity: 0.9;">
        <div class="listing-detail"><i class="fas fa-seedling" style="color:#f59e0b;"></i> Crop Recommendation</div>
        <div class="listing-detail"><i class="fas fa-clock" style="color:#f59e0b;"></i> Predicted: ${escapeHtml(dateStr)}</div>
      </div>
    </div>
  `;
}

function renderProducts() {
  const { productDisplay } = getDomElements();
  if (!productDisplay) return;

  if (products.length === 0) {
    productDisplay.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-box-open"></i>
        <p>No products listed yet. Add your first product!</p>
      </div>
    `;
  } else {
    productDisplay.innerHTML = products
      .map((product, index) => createProductItem(product, index))
      .join("");
  }
  updateProductCount();
}

function renderRequests() {
  const { buyRequestDisplay } = getDomElements();
  if (!buyRequestDisplay) return;

  if (requests.length === 0) {
    buyRequestDisplay.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-clipboard-list"></i>
        <p>No buy requests yet. Submit your first request!</p>
      </div>
    `;
  } else {
    buyRequestDisplay.innerHTML = requests
      .map((request, index) => createRequestItem(request, index))
      .join("");
  }
  updateRequestCount();
}

function renderPredictions() {
  const { predictionHistoryDisplay } = getDomElements();
  if (!predictionHistoryDisplay) return;

  if (predictions.length === 0) {
    predictionHistoryDisplay.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-chart-line"></i>
        <h3>No prediction history yet 📊</h3>
        <p>Use our AI tools to get crop recommendations and yield predictions. Your history will appear here.</p>
      </div>
    `;
  } else {
    predictionHistoryDisplay.innerHTML = predictions
      .map((prediction, index) => createPredictionItem(prediction, index))
      .join("");
  }
  updateHistoryCount();
}

// Global action handlers
window.removeProduct = function (index) {
  products.splice(index, 1);
  saveFarmerProducts();
  renderProducts();
};

window.removeRequest = function (index) {
  requests.splice(index, 1);
  saveFarmerRequests();
  renderRequests();
};

window.removePrediction = function (index) {
  predictions.splice(index, 1);
  savePredictions();
  renderPredictions();
};

document.addEventListener('DOMContentLoaded', () => {
  loadStoredFarmerData();

  // Tab switching logic
  const tabButtons = document.querySelectorAll(".tab-button");
  const sections = document.querySelectorAll(".section");

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const sectionId = button.dataset.section;

      tabButtons.forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");

      sections.forEach((section) => section.classList.remove("active"));
      const targetSec = document.getElementById(`${sectionId}-section`);
      if (targetSec) targetSec.classList.add("active");
    });
  });

  // Pre-fill logged-in user info
  if (window.authManager) {
    const user = window.authManager.getCurrentUser();
    if (user) {
      const sellerInput = document.getElementById("seller-name");
      const buyerInput = document.getElementById("buyer-name");
      if (sellerInput && !sellerInput.value) sellerInput.value = user.fullname || user.email;
      if (buyerInput && !buyerInput.value) buyerInput.value = user.fullname || user.email;
    }
  }

  renderProducts();
  renderRequests();
  renderPredictions();

  const { productForm, buyForm } = getDomElements();

  if (productForm) {
    productForm.addEventListener("submit", function (e) {
      e.preventDefault();

      const sellerName = (document.getElementById("seller-name")?.value || "").trim();
      const sellerContact = (document.getElementById("seller-contact")?.value || "").trim();
      const productName = (document.getElementById("product-name")?.value || "").trim();
      const productQuantity = (document.getElementById("product-quantity")?.value || "").trim();
      const productPrice = (document.getElementById("product-price")?.value || "").trim();

      if (!sellerName || !productName || !productQuantity || !productPrice) {
        alert("Please fill in all required fields.");
        return;
      }

      const product = {
        id: 'prod_' + Date.now(),
        sellerName: sellerName,
        contact: sellerContact || '9876543210',
        name: productName,
        quantity: productQuantity,
        price: productPrice.includes('₹') ? productPrice : `₹${productPrice}`,
        createdAt: new Date().toLocaleDateString()
      };

      products.unshift(product);
      saveFarmerProducts();
      renderProducts();
      productForm.reset();

      // Keep user name filled after reset if logged in
      if (window.authManager) {
        const u = window.authManager.getCurrentUser();
        if (u) {
          const sellerInput = document.getElementById("seller-name");
          if (sellerInput) sellerInput.value = u.fullname || u.email;
        }
      }

      if (typeof Swal !== 'undefined') {
        Swal.fire({
          title: 'Product Listed Successfully! 🎉',
          text: `"${productName}" is now active on your profile and live on the CropIntel Marketplace.`,
          icon: 'success',
          confirmButtonColor: '#2563eb'
        });
      } else {
        alert(`✅ Product "${productName}" added successfully to your profile!`);
      }
    });
  }

  if (buyForm) {
    buyForm.addEventListener("submit", function (e) {
      e.preventDefault();

      const buyerName = (document.getElementById("buyer-name")?.value || "").trim();
      const buyerContact = (document.getElementById("buyer-contact")?.value || "").trim();
      const productName = (document.getElementById("buy-product-name")?.value || "").trim();
      const quantity = (document.getElementById("buy-product-quantity")?.value || "").trim();

      if (!buyerName || !productName || !quantity) {
        alert("Please fill in all required fields.");
        return;
      }

      const request = {
        id: 'req_' + Date.now(),
        buyerName: buyerName,
        contact: buyerContact || '9876543210',
        productName: productName,
        quantity: quantity,
        createdAt: new Date().toLocaleDateString()
      };

      requests.unshift(request);
      saveFarmerRequests();
      renderRequests();
      buyForm.reset();

      if (window.authManager) {
        const u = window.authManager.getCurrentUser();
        if (u) {
          const buyerInput = document.getElementById("buyer-name");
          if (buyerInput) buyerInput.value = u.fullname || u.email;
        }
      }

      if (typeof Swal !== 'undefined') {
        Swal.fire({
          title: 'Buy Request Submitted! 🛒',
          text: `Your request for "${productName}" has been posted to the marketplace network.`,
          icon: 'success',
          confirmButtonColor: '#2563eb'
        });
      } else {
        alert(`✅ Buy request for "${productName}" submitted successfully!`);
      }
    });
  }
});