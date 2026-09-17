// equipment.js — CropIntel Equipment Marketplace & Rentals

let selectedEquipment = null;
let allEquipment = [];
let userPostings = [];

const DEFAULT_EQUIPMENT = [
    { 
        id: 1, 
        name: 'Mahindra 575 DI Heavy Tractor', 
        category: 'tractor', 
        daily_rate: 1500, 
        location: 'Ludhiana, Punjab', 
        image_url: 'images/mahindra_575_di_tractor.png',
        isDefault: true
    },
    { 
        id: 2, 
        name: 'Swaraj 855 Combine Harvester', 
        category: 'harvester', 
        daily_rate: 3200, 
        location: 'Karnal, Haryana', 
        image_url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80',
        isDefault: true
    },
    { 
        id: 3, 
        name: 'John Deere 5310 4WD Heavy Tractor', 
        category: 'tractor', 
        daily_rate: 2200, 
        location: 'Rajkot, Gujarat', 
        image_url: 'https://images.unsplash.com/photo-1530267981375-f0de937f5f13?auto=format&fit=crop&w=600&q=80',
        isDefault: true
    },
    { 
        id: 4, 
        name: 'AgriScan High-Tech Spraying Drone', 
        category: 'drone', 
        daily_rate: 1200, 
        location: 'Nashik, Maharashtra', 
        image_url: 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?auto=format&fit=crop&w=600&q=80',
        isDefault: true
    },
    { 
        id: 5, 
        name: 'Heavy Duty Power Soil Tiller', 
        category: 'tiller', 
        daily_rate: 950, 
        location: 'Bathinda, Punjab', 
        image_url: 'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=600&q=80',
        isDefault: true
    }
];

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

document.addEventListener('DOMContentLoaded', () => {
    loadPostedEquipment();
    fetchEquipment();
    setupEventListeners();
    updateMyListingsBadge();
});

function loadPostedEquipment() {
    try {
        const raw = localStorage.getItem('cropintel_posted_equipment');
        userPostings = raw ? JSON.parse(raw) : [];
    } catch (e) {
        userPostings = [];
    }
}

function savePostedEquipment() {
    try {
        localStorage.setItem('cropintel_posted_equipment', JSON.stringify(userPostings));
    } catch (e) {}
    updateMyListingsBadge();
}

function updateMyListingsBadge() {
    const badge = document.getElementById('my-listings-count');
    if (badge) badge.textContent = userPostings.length;
}

async function fetchEquipment() {
    let apiItems = [];
    try {
        const response = await fetch('/api/v1/equipment/');
        if (response.ok) {
            const data = await response.json();
            if (data.status === 'success' && Array.isArray(data.data) && data.data.length > 0) {
                apiItems = data.data;
            }
        }
    } catch (error) {
        console.warn('Equipment API unreachable, using catalog');
    }

    const mergedMap = new Map();
    [...userPostings, ...apiItems, ...DEFAULT_EQUIPMENT].forEach(item => {
        const key = item.id || item.name;
        if (!mergedMap.has(key)) {
            mergedMap.set(key, item);
        }
    });

    allEquipment = Array.from(mergedMap.values());
    renderEquipment(allEquipment);
}

function renderEquipment(items) {
    const grid = document.getElementById('marketplace-grid');
    const countEl = document.getElementById('count');
    if (!grid) return;

    if (countEl) countEl.textContent = items.length;

    if (items.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
                <i class="fas fa-search-minus" style="font-size: 3rem; margin-bottom: 1rem; color: #cbd5e1;"></i>
                <h3>No equipment requirements found matching your search filters.</h3>
                <p style="margin-top: 0.5rem;">Try adjusting category, price range, or location.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = '';
    items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'equipment-card';
        const fallbackImg = 'https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=600&q=80';
        const imgUrl = item.image_url || fallbackImg;
        const isUserItem = userPostings.some(p => String(p.id) === String(item.id));

        card.innerHTML = `
            <div class="image-container">
                <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.name)}" onerror="this.src='${fallbackImg}'">
                <span class="category-badge">${escapeHtml((item.category || 'EQUIPMENT').toUpperCase())}</span>
                ${isUserItem ? `<span style="position:absolute; top:1rem; right:1rem; background:#10b981; color:white; font-size:0.7rem; font-weight:700; padding:2px 8px; border-radius:12px;">MY LISTING</span>` : ''}
            </div>
            <div class="card-content">
                <h3 class="card-title">${escapeHtml(item.name)}</h3>
                <div class="card-location"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(item.location || 'India')}</div>
                <div class="price-tag">
                    <span class="price-val">₹${escapeHtml(String(item.daily_rate))}</span>
                    <span class="price-unit">/ day</span>
                </div>
                <button class="btn-rent" onclick="openBookingModal(${JSON.stringify(item).replace(/"/g, '&quot;')})">
                    <i class="fas fa-calendar-check"></i> Check Availability & Rent
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

function setupEventListeners() {
    // Price range slider
    const priceRange = document.getElementById('price-range');
    const priceMaxVal = document.getElementById('price-max-val');
    if (priceRange && priceMaxVal) {
        priceRange.addEventListener('input', () => {
            priceMaxVal.textContent = `₹${parseInt(priceRange.value, 10).toLocaleString()}`;
        });
    }

    // Sidebar search filter button
    const searchBtn = document.getElementById('search-filter-btn');
    if (searchBtn) {
        searchBtn.addEventListener('click', applyFilters);
    }

    // Reset filter button
    const resetBtn = document.getElementById('reset-filter-btn');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetFilters);
    }

    // Post equipment modal button
    const postBtn = document.getElementById('post-equipment-btn');
    if (postBtn) {
        postBtn.addEventListener('click', openPostModal);
    }

    // My listings button
    const myListingsBtn = document.getElementById('my-listings-btn');
    if (myListingsBtn) {
        myListingsBtn.addEventListener('click', openMyListingsModal);
    }

    // Post equipment form submit
    const postForm = document.getElementById('post-equipment-form');
    if (postForm) {
        postForm.addEventListener('submit', handlePostEquipment);
    }

    // Date change listeners for booking estimate
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    if (startDate && endDate) {
        startDate.addEventListener('change', updateEstimate);
        endDate.addEventListener('change', updateEstimate);
    }
}

function applyFilters() {
    const checkedCats = Array.from(document.querySelectorAll('.cat-checkbox:checked')).map(cb => cb.value.toLowerCase());
    const maxPrice = parseInt(document.getElementById('price-range')?.value || '10000', 10);
    const locationQuery = (document.getElementById('location-input')?.value || '').trim().toLowerCase();

    const filtered = allEquipment.filter(item => {
        const itemCat = (item.category || '').toLowerCase();
        const matchesCategory = checkedCats.length === 0 || checkedCats.includes(itemCat);

        const itemRate = parseInt(item.daily_rate || 0, 10);
        const matchesPrice = itemRate <= maxPrice;

        const itemLoc = (item.location || '').toLowerCase();
        const matchesLocation = !locationQuery || itemLoc.includes(locationQuery);

        return matchesCategory && matchesPrice && matchesLocation;
    });

    renderEquipment(filtered);

    if (typeof Swal !== 'undefined') {
        Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'info',
            title: `Found ${filtered.length} equipment requirement(s)`,
            showConfirmButton: false,
            timer: 2000
        });
    }
}

function resetFilters() {
    document.querySelectorAll('.cat-checkbox').forEach(cb => cb.checked = false);
    const priceRange = document.getElementById('price-range');
    const priceMaxVal = document.getElementById('price-max-val');
    if (priceRange) priceRange.value = 10000;
    if (priceMaxVal) priceMaxVal.textContent = '₹10,000';

    const locInput = document.getElementById('location-input');
    if (locInput) locInput.value = '';

    renderEquipment(allEquipment);
}

// ── Booking Modal Logic ──────────────────────────────────────────────────────
window.openBookingModal = function(item) {
    selectedEquipment = item;
    const titleEl = document.getElementById('modal-title');
    if (titleEl) titleEl.textContent = `Rent ${item.name}`;

    const estEl = document.getElementById('estimate');
    if (estEl) estEl.textContent = '₹0';

    const modal = document.getElementById('booking-modal');
    if (modal) modal.style.display = 'flex';
};

window.closeBookingModal = function() {
    const modal = document.getElementById('booking-modal');
    if (modal) modal.style.display = 'none';
};

function updateEstimate() {
    const startEl = document.getElementById('start-date');
    const endEl = document.getElementById('end-date');
    if (!startEl || !endEl) return;

    const start = startEl.value;
    const end = endEl.value;

    if (start && end && selectedEquipment) {
        const d1 = new Date(start);
        const d2 = new Date(end);
        const diffTime = Math.abs(d2 - d1);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;

        const rent = diffDays * selectedEquipment.daily_rate;
        const deposit = rent * 0.2;
        const estEl = document.getElementById('estimate');
        if (estEl) estEl.textContent = `₹${Math.round(rent + deposit).toLocaleString()}`;
    }
}

const confirmBtn = document.getElementById('confirm-booking-btn');
if (confirmBtn) {
    confirmBtn.onclick = async () => {
        const startEl = document.getElementById('start-date');
        const endEl = document.getElementById('end-date');
        const start = startEl ? startEl.value : '';
        const end = endEl ? endEl.value : '';

        if (!start || !end) {
            alert('Please select valid start and end dates.');
            return;
        }

        closeBookingModal();
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'Booking Request Submitted! 🚜',
                text: `Rental request for "${selectedEquipment.name}" confirmed. Escrow hold applied.`,
                icon: 'success',
                confirmButtonColor: '#2563eb'
            });
        } else {
            alert(`🎉 Rental request for "${selectedEquipment.name}" confirmed! Owner notified.`);
        }
    };
}

// ── Post Equipment Modal Logic ───────────────────────────────────────────────
function openPostModal() {
    const modal = document.getElementById('post-modal');
    if (modal) modal.style.display = 'flex';
}

window.closePostModal = function() {
    const modal = document.getElementById('post-modal');
    if (modal) modal.style.display = 'none';
};

function handlePostEquipment(e) {
    e.preventDefault();

    const name = (document.getElementById('post-name')?.value || '').trim();
    const category = (document.getElementById('post-category')?.value || 'tractor').trim();
    const rate = parseInt(document.getElementById('post-rate')?.value || '1500', 10);
    const location = (document.getElementById('post-location')?.value || '').trim();
    const image_url = (document.getElementById('post-image')?.value || '').trim();

    if (!name || !rate || !location) {
        alert('Please fill in all required fields.');
        return;
    }

    const fallbackImages = {
        tractor: 'images/mahindra_575_di_tractor.png',
        harvester: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80',
        drone: 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?auto=format&fit=crop&w=600&q=80',
        tiller: 'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=600&q=80',
        irrigation: 'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=600&q=80'
    };

    const newPosting = {
        id: 'user_eq_' + Date.now(),
        name: name,
        category: category,
        daily_rate: rate,
        location: location,
        image_url: image_url || fallbackImages[category] || fallbackImages.tractor,
        postedAt: new Date().toLocaleDateString()
    };

    userPostings.unshift(newPosting);
    savePostedEquipment();

    allEquipment.unshift(newPosting);
    renderEquipment(allEquipment);

    document.getElementById('post-equipment-form')?.reset();
    closePostModal();

    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: 'Equipment Listed Successfully! 🎉',
            text: `"${name}" is now live on CropIntel Equipment Marketplace.`,
            icon: 'success',
            confirmButtonColor: '#2563eb'
        });
    } else {
        alert(`✅ Equipment "${name}" posted successfully to CropIntel Marketplace!`);
    }
}

// ── My Listings Modal Logic ──────────────────────────────────────────────────
function openMyListingsModal() {
    renderMyListings();
    const modal = document.getElementById('my-listings-modal');
    if (modal) modal.style.display = 'flex';
}

window.closeMyListingsModal = function() {
    const modal = document.getElementById('my-listings-modal');
    if (modal) modal.style.display = 'none';
};

function renderMyListings() {
    const container = document.getElementById('my-listings-container');
    if (!container) return;

    if (userPostings.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:2rem 1rem; color:var(--text-muted);">
                <i class="fas fa-folder-open" style="font-size:2.5rem; color:#cbd5e1; margin-bottom:0.75rem;"></i>
                <p>You haven't posted any equipment listings yet.</p>
                <button onclick="closeMyListingsModal(); openPostModal();" style="margin-top:1rem; background:var(--primary); color:white; border:none; padding:0.5rem 1rem; border-radius:10px; font-weight:600; cursor:pointer;">
                    <i class="fas fa-plus"></i> Post Your First Equipment
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = userPostings.map((item, index) => `
        <div style="background:var(--secondary); padding:1rem; border-radius:14px; display:flex; justify-content:space-between; align-items:center;">
            <div>
                <strong style="font-size:1rem; color:var(--text-main);">${escapeHtml(item.name)}</strong>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:2px;">
                    ₹${escapeHtml(String(item.daily_rate))}/day • ${escapeHtml(item.location)}
                </div>
            </div>
            <button onclick="removeUserPosting(${index})" style="background:#ef4444; color:white; border:none; padding:0.4rem 0.8rem; border-radius:8px; font-size:0.8rem; font-weight:600; cursor:pointer;">
                <i class="fas fa-trash"></i> Delete
            </button>
        </div>
    `).join('');
}

window.removeUserPosting = function(index) {
    const item = userPostings[index];
    userPostings.splice(index, 1);
    savePostedEquipment();

    if (item) {
        allEquipment = allEquipment.filter(eq => String(eq.id) !== String(item.id));
        renderEquipment(allEquipment);
    }

    renderMyListings();
};
