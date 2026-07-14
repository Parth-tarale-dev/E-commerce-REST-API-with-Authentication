// --- Application State ---
const state = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    cart: { items: [], total_amount: 0.0 },
    products: [],
    categories: [],
    activeCategory: null,
    activeFilters: {
        search: '',
        minPrice: null,
        maxPrice: null,
        sortBy: 'id'
    },
    currentPage: 1,
    pageSize: 6,
    currentView: 'catalog', // 'catalog', 'details', 'orders'
    activeProductId: null
};

const API_BASE = '/api/v1';

// --- API Helper Client ---
async function apiCall(endpoint, method = 'GET', body = null, isUrlEncoded = false) {
    const headers = {};
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
    }

    let requestBody = null;
    if (body) {
        if (isUrlEncoded) {
            headers['Content-Type'] = 'application/x-www-form-urlencoded';
            const params = new URLSearchParams();
            for (const key in body) {
                params.append(key, body[key]);
            }
            requestBody = params.toString();
        } else {
            headers['Content-Type'] = 'application/json';
            requestBody = JSON.stringify(body);
        }
    }

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method,
            headers,
            body: requestBody
        });

        if (response.status === 204) {
            return null;
        }

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || 'An error occurred');
        }
        return data;
    } catch (error) {
        showToast(error.message, 'error');
        throw error;
    }
}

// --- App Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initAuthUI();
    fetchCategories();
    fetchProducts();
    if (state.token) {
        fetchCart();
    }
    resetProductFormCategories();
});

// --- Authentication Flow ---
function initAuthUI() {
    const authButtons = document.getElementById('auth-buttons');
    const adminLink = document.getElementById('admin-nav-link');
    const ordersLink = document.getElementById('orders-nav-link');
    
    if (state.token && state.user) {
        authButtons.innerHTML = `
            <div class="user-profile-nav">
                <span>Welcome, <strong class="text-accent">${state.user.full_name || 'User'}</strong></span>
                <button class="btn btn-secondary btn-sm" onclick="logout()"><i class="fa-solid fa-power-off"></i> Logout</button>
            </div>
        `;
        ordersLink.classList.remove('hidden');
        if (state.user.role === 'admin') {
            adminLink.classList.remove('hidden');
        } else {
            adminLink.classList.add('hidden');
        }
    } else {
        authButtons.innerHTML = `
            <button class="btn btn-glow btn-sm" onclick="openAuthModal('login')">Login</button>
        `;
        adminLink.classList.add('hidden');
        ordersLink.classList.add('hidden');
    }
}

function openAuthModal(tab = 'login') {
    openModal('auth-modal');
    switchAuthTab(tab);
}

function switchAuthTab(tab) {
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const formLogin = document.getElementById('login-form');
    const formRegister = document.getElementById('register-form');

    if (tab === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        formLogin.classList.remove('hidden');
        formRegister.classList.add('hidden');
    } else {
        tabLogin.classList.remove('active');
        tabRegister.classList.add('active');
        formLogin.classList.add('hidden');
        formRegister.classList.remove('hidden');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const tokenData = await apiCall('/auth/token', 'POST', {
            username: email,
            password: password
        }, true);

        state.token = tokenData.access_token;
        localStorage.setItem('token', state.token);
        
        // Fetch current user details
        const userData = await apiCall('/users/me');
        state.user = userData;
        localStorage.setItem('user', JSON.stringify(state.user));

        showToast('Successfully logged in!', 'success');
        closeModal('auth-modal');
        initAuthUI();
        fetchCart();
        navigate('catalog');
        resetLoginForm();
    } catch (err) {
        console.error(err);
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const role = document.getElementById('register-role').value;

    try {
        await apiCall('/auth/register', 'POST', {
            email,
            password,
            full_name: name,
            role
        });

        showToast('Registration successful! Please login.', 'success');
        switchAuthTab('login');
        document.getElementById('login-email').value = email;
        document.getElementById('register-form').reset();
    } catch (err) {
        console.error(err);
    }
}

function logout() {
    state.token = null;
    state.user = null;
    state.cart = { items: [], total_amount: 0.0 };
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    showToast('Successfully logged out.', 'success');
    initAuthUI();
    updateCartUI();
    navigate('catalog');
}

function resetLoginForm() {
    document.getElementById('login-form').reset();
}

// --- Navigation & Modals ---
function navigate(view, productId = null) {
    state.currentView = view;
    
    // Toggle Section visibility
    document.getElementById('catalog-section').classList.add('hidden');
    document.getElementById('details-section').classList.add('hidden');
    document.getElementById('orders-section').classList.add('hidden');
    document.getElementById('hero-banner').classList.add('hidden');

    if (view === 'catalog') {
        document.getElementById('catalog-section').classList.remove('hidden');
        document.getElementById('hero-banner').classList.remove('hidden');
        fetchProducts();
    } else if (view === 'details' && productId) {
        state.activeProductId = productId;
        document.getElementById('details-section').classList.remove('hidden');
        fetchProductDetail(productId);
    } else if (view === 'orders') {
        document.getElementById('orders-section').classList.remove('hidden');
        fetchOrders();
    }
}

function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}

function closeModalOnOverlay(e, modalId) {
    if (e.target.id === modalId) {
        closeModal(modalId);
    }
}

function scrollToCatalog() {
    document.getElementById('catalog-section').scrollIntoView({ behavior: 'smooth' });
}

// --- Product Data Fetching & Rendering ---
async function fetchCategories() {
    try {
        const categories = await apiCall('/categories');
        state.categories = categories;
        renderCategoryFilters();
    } catch (err) {
        console.error(err);
    }
}

function renderCategoryFilters() {
    const list = document.getElementById('category-filter-buttons');
    let html = `<button class="cat-btn ${state.activeCategory === null ? 'active' : ''}" onclick="filterByCategory(null)">All Categories</button>`;
    
    state.categories.forEach(cat => {
        html += `
            <button class="cat-btn ${state.activeCategory === cat.id ? 'active' : ''}" onclick="filterByCategory(${cat.id})">
                ${cat.name}
            </button>
        `;
    });
    list.innerHTML = html;
}

async function fetchProducts() {
    let query = `/products?page=${state.currentPage}&size=${state.pageSize}`;
    if (state.activeCategory) {
        query += `&category_id=${state.activeCategory}`;
    }
    if (state.activeFilters.search) {
        query += `&search=${encodeURIComponent(state.activeFilters.search)}`;
    }
    if (state.activeFilters.minPrice) {
        query += `&min_price=${state.activeFilters.minPrice}`;
    }
    if (state.activeFilters.maxPrice) {
        query += `&max_price=${state.activeFilters.maxPrice}`;
    }
    if (state.activeFilters.sortBy) {
        query += `&sort_by=${state.activeFilters.sortBy}`;
    }

    try {
        const products = await apiCall(query);
        state.products = products;
        renderProducts();
        
        // Quick pagination UI boundary check
        document.getElementById('page-num').innerText = `Page ${state.currentPage}`;
        document.getElementById('prev-page-btn').disabled = state.currentPage === 1;
        // If items are less than page size, assume no next page
        document.getElementById('next-page-btn').disabled = products.length < state.pageSize;
    } catch (err) {
        console.error(err);
    }
}

// Generates dynamic graphic SVGs for product visuals
function generateSvgVisual(name, catId) {
    const seed = name.charCodeAt(0) + (name.charCodeAt(1) || 0);
    const hue = seed % 360;
    
    // Choose icon depending on product name matches
    let iconClass = "fa-laptop";
    const lowerName = name.toLowerCase();
    if (lowerName.includes("keyboard") || lowerName.includes("mouse") || lowerName.includes("accessory")) {
        iconClass = "fa-keyboard";
    } else if (lowerName.includes("phone") || lowerName.includes("mobile") || lowerName.includes("smart")) {
        iconClass = "fa-mobile-screen-button";
    } else if (lowerName.includes("book") || lowerName.includes("guide") || lowerName.includes("tutorial")) {
        iconClass = "fa-book-open";
    } else if (lowerName.includes("shirt") || lowerName.includes("apparel") || lowerName.includes("wear")) {
        iconClass = "fa-shirt";
    } else if (lowerName.includes("watch") || lowerName.includes("band")) {
        iconClass = "fa-stopwatch";
    } else if (lowerName.includes("audio") || lowerName.includes("head") || lowerName.includes("sound") || lowerName.includes("speaker")) {
        iconClass = "fa-headphones";
    }
    
    return `
        <svg width="100%" height="100%" viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="grad-${seed}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style="stop-color:hsl(${hue}, 85%, 55%);stop-opacity:1" />
                    <stop offset="100%" style="stop-color:hsl(${(hue + 60) % 360}, 90%, 35%);stop-opacity:1" />
                </linearGradient>
            </defs>
            <rect width="100%" height="100%" fill="url(#grad-${seed})" opacity="0.15" />
            <circle cx="200" cy="150" r="70" fill="url(#grad-${seed})" opacity="0.3" filter="blur(8px)" />
            <rect x="130" y="80" width="140" height="140" rx="18" fill="url(#grad-${seed})" opacity="0.85" />
            <g transform="translate(182, 132) scale(2.2)" fill="#ffffff">
                <path d="${getFontAwesomePath(iconClass)}"/>
            </g>
        </svg>
    `;
}

// Simple path mapper for common FontAwesome icons
function getFontAwesomePath(icon) {
    const paths = {
        "fa-laptop": "M0 64C0 46.3 14.3 32 32 32H352c17.7 0 32 14.3 32 32V256H0V64zM0 288H384v16c0 17.7-14.3 32-32 32H32c-17.7 0-32-14.3-32-32V288z",
        "fa-keyboard": "M32 32C14.3 32 0 46.3 0 64V256c0 17.7 14.3 32 32 32H448c17.7 0 32-14.3 32-32V64c0-17.7-14.3-32-32-32H32zm64 64c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16h16zm80 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H160c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16h16zm80 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H240c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16h16zm80 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H320c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16h16zm80 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H400c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16h16zM96 176c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V192c0-8.8 7.2-16 16-16h16zm256 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H144c-8.8 0-16-7.2-16-16V192c0-8.8 7.2-16 16-16H352zm80 0c8.8 0 16 7.2 16 16v16c0 8.8-7.2 16-16 16H400c-8.8 0-16-7.2-16-16V192c0-8.8 7.2-16 16-16h16z",
        "fa-mobile-screen-button": "M80 0C44.7 0 16 28.7 16 64V448c0 35.3 28.7 64 64 64H240c35.3 0 64-28.7 64-64V64c0-35.3-28.7-64-64-64H80zM160 400a32 32 0 1 1 0 64 32 32 0 1 1 0-64z",
        "fa-book-open": "M24 32C10.7 32 0 42.7 0 56V408c0 13.3 10.7 24 24 24H216V32H24zM240 32V432H432c13.3 0 24-10.7 24-24V56c0-13.3-10.7-24-24-24H240z",
        "fa-shirt": "M112 0C98.2 0 86.1 9.4 82.5 22.7L49.1 149C40.9 179.6 62.4 208 94 208H120v248c0 30.9 25.1 56 56 56H280c30.9 0 56-25.1 56-56V208h26c31.6 0 53.1-28.4 44.9-59L373.5 22.7C369.9 9.4 357.8 0 344 0H272c0 26.5-21.5 48-48 48s-48-21.5-48-48H112z",
        "fa-stopwatch": "M176 0h96v32H176V0zM64 128a160 160 0 1 1 320 0A160 160 0 1 1 64 128zM240 72c0-8.8-7.2-16-16-16H208v96h48v-16h-32V72z",
        "fa-headphones": "M192 0C86 0 0 86 0 192v96c0 44.2 35.8 80 80 80h32c17.7 0 32-14.3 32-32V256c0-17.7-14.3-32-32-32H48V192c0-79.5 64.5-144 144-144s144 64.5 144 144v32H272c-17.7 0-32 14.3-32 32v80c0 17.7 14.3 32 32 32h32c44.2 0 80-35.8 80-80V192C384 86 298 0 192 0z"
    };
    return paths[icon] || paths["fa-laptop"];
}

function renderProducts() {
    const grid = document.getElementById('products-grid');
    if (state.products.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-folder-open empty-icon"></i>
                <p>No products match your filter search</p>
            </div>
        `;
        return;
    }

    let html = '';
    state.products.forEach(prod => {
        html += `
            <div class="product-card">
                <div>
                    <div class="product-img" onclick="navigate('details', ${prod.id})">
                        ${generateSvgVisual(prod.name, prod.category_id)}
                    </div>
                    <div class="product-info">
                        <h4 class="product-title" onclick="navigate('details', ${prod.id})">${prod.name}</h4>
                        <p class="product-desc">${prod.description || 'No description available.'}</p>
                    </div>
                </div>
                <div class="product-footer">
                    <div class="card-price">$${prod.price.toFixed(2)}</div>
                    <div class="card-actions">
                        <button class="btn btn-secondary btn-icon" title="View details" onclick="navigate('details', ${prod.id})">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        <button class="btn btn-primary btn-icon" title="Add to bag" onclick="addToCart(${prod.id}, 1)">
                            <i class="fa-solid fa-bag-shopping"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    grid.innerHTML = html;
}

// --- Product Details Fetch & Render ---
async function fetchProductDetail(productId) {
    try {
        const prod = await apiCall(`/products/${productId}`);
        renderProductDetail(prod);
        fetchReviews(productId);
    } catch (err) {
        console.error(err);
    }
}

function renderProductDetail(prod) {
    const container = document.getElementById('product-detail-card');
    
    // Check stars
    let starHtml = '';
    const ratingVal = prod.average_rating || 0;
    for (let i = 1; i <= 5; i++) {
        if (i <= Math.round(ratingVal)) {
            starHtml += `<i class="fa-solid fa-star"></i>`;
        } else {
            starHtml += `<i class="fa-regular fa-star"></i>`;
        }
    }

    container.innerHTML = `
        <div class="detail-img-wrapper">
            ${generateSvgVisual(prod.name, prod.category_id)}
        </div>
        <div class="detail-info">
            <span class="detail-category">${prod.category ? prod.category.name : 'Uncategorized'}</span>
            <h1 class="detail-title">${prod.name}</h1>
            <div class="rating-summary">
                <div class="stars">${starHtml}</div>
                <span>(${ratingVal ? ratingVal.toFixed(1) : 'No'} / 5.0 from ${prod.reviews_count} reviews)</span>
            </div>
            <p class="detail-desc">${prod.description || 'No description available for this premium piece.'}</p>
            
            <div class="detail-meta">
                <div class="detail-price">$${prod.price.toFixed(2)}</div>
                <div class="detail-stock">
                    Availability: 
                    <span class="stock-badge ${prod.stock > 0 ? 'in-stock' : 'out-stock'}">
                        ${prod.stock > 0 ? `${prod.stock} In Stock` : 'Out of Stock'}
                    </span>
                </div>
            </div>
            
            <div class="detail-actions">
                <div class="qty-select">
                    <button class="qty-btn" onclick="adjustDetailQty(-1)">-</button>
                    <span id="detail-qty-val" class="qty-val">1</span>
                    <button class="qty-btn" onclick="adjustDetailQty(1)">+</button>
                </div>
                <button class="btn btn-glow" ${prod.stock === 0 ? 'disabled' : ''} onclick="addDetailToCart(${prod.id})">
                    <i class="fa-solid fa-bag-shopping"></i> Add to Bag
                </button>
            </div>
        </div>
    `;
}

function adjustDetailQty(amount) {
    const qtyValEl = document.getElementById('detail-qty-val');
    let current = parseInt(qtyValEl.innerText);
    current += amount;
    if (current < 1) current = 1;
    qtyValEl.innerText = current;
}

function addDetailToCart(productId) {
    const qty = parseInt(document.getElementById('detail-qty-val').innerText);
    addToCart(productId, qty);
    document.getElementById('detail-qty-val').innerText = '1';
}

// --- Cart Core & Overlay UI ---
function toggleCart(show) {
    const drawer = document.getElementById('cart-drawer');
    if (show) {
        drawer.classList.remove('hidden');
        if (state.token) {
            fetchCart();
        } else {
            showToast('Please log in to manage your bag.', 'warning');
            openAuthModal('login');
            drawer.classList.add('hidden');
        }
    } else {
        drawer.classList.add('hidden');
    }
}

function closeCartOnOverlay(e) {
    if (e.target.id === 'cart-drawer') {
        toggleCart(false);
    }
}

async function fetchCart() {
    if (!state.token) return;
    try {
        const cartData = await apiCall('/cart');
        state.cart = cartData;
        updateCartUI();
    } catch (err) {
        console.error(err);
    }
}

function updateCartUI() {
    // Set Badge count
    const badge = document.getElementById('cart-badge');
    const trigger = document.querySelector('.cart-trigger');
    const itemsCount = state.cart.items.reduce((acc, curr) => acc + curr.quantity, 0);
    
    badge.innerText = itemsCount;
    
    // Add wiggle trigger effect
    if (itemsCount > 0) {
        trigger.classList.add('shake');
        setTimeout(() => trigger.classList.remove('shake'), 400);
    }

    // Set totals
    document.getElementById('cart-subtotal').innerText = `$${state.cart.total_amount.toFixed(2)}`;

    // Draw Cart Items
    const container = document.getElementById('cart-items-container');
    if (state.cart.items.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-shopping-bag empty-icon"></i>
                <p>Your bag is empty.</p>
            </div>
        `;
        return;
    }

    let html = '';
    state.cart.items.forEach(item => {
        html += `
            <div class="cart-item">
                <div class="cart-item-img">
                    ${generateSvgVisual(item.product.name, item.product.category_id)}
                </div>
                <div class="cart-item-info">
                    <div>
                        <div class="cart-item-title">${item.product.name}</div>
                        <div class="price-tag">$${item.product.price.toFixed(2)}</div>
                    </div>
                    <div class="cart-item-qty">
                        <button onclick="updateCartItemQty(${item.product_id}, ${item.quantity - 1})">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="updateCartItemQty(${item.product_id}, ${item.quantity + 1})">+</button>
                    </div>
                </div>
                <button class="cart-item-remove" onclick="removeCartItem(${item.product_id})">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
    });
    container.innerHTML = html;
}

async function addToCart(productId, quantity) {
    if (!state.token) {
        showToast('Please log in to add items to your cart.', 'warning');
        openAuthModal('login');
        return;
    }
    try {
        await apiCall('/cart/items', 'POST', { product_id: productId, quantity });
        showToast('Added item to bag!', 'success');
        fetchCart();
    } catch (err) {
        console.error(err);
    }
}

async function updateCartItemQty(productId, quantity) {
    if (quantity <= 0) {
        removeCartItem(productId);
        return;
    }
    try {
        await apiCall(`/cart/items/${productId}`, 'PUT', { quantity });
        fetchCart();
    } catch (err) {
        console.error(err);
    }
}

async function removeCartItem(productId) {
    try {
        await apiCall(`/cart/items/${productId}`, 'DELETE');
        showToast('Removed item.', 'success');
        fetchCart();
    } catch (err) {
        console.error(err);
    }
}

async function clearCart() {
    try {
        await apiCall('/cart', 'DELETE');
        showToast('Cleared your bag.', 'success');
        fetchCart();
    } catch (err) {
        console.error(err);
    }
}

async function checkout() {
    if (state.cart.items.length === 0) {
        showToast('Your bag is empty!', 'warning');
        return;
    }
    try {
        await apiCall('/orders', 'POST');
        showToast('Order checkout completed successfully!', 'success');
        toggleCart(false);
        fetchCart();
        navigate('orders');
    } catch (err) {
        console.error(err);
    }
}

// --- Orders Listing ---
async function fetchOrders() {
    try {
        const orders = await apiCall('/orders');
        renderOrders(orders);
    } catch (err) {
        console.error(err);
    }
}

function renderOrders(orders) {
    const container = document.getElementById('orders-list');
    if (orders.length === 0) {
        container.innerHTML = `
            <div class="empty-state glass-panel">
                <i class="fa-solid fa-box-open empty-icon"></i>
                <p>No orders checkout history found.</p>
            </div>
        `;
        return;
    }

    let html = '';
    orders.forEach(order => {
        const dateStr = new Date(order.created_at).toLocaleDateString(undefined, {
            year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        
        let itemsHtml = '';
        order.items.forEach(item => {
            itemsHtml += `
                <div class="order-summary-item">
                    <span>${item.product ? item.product.name : 'Unknown Product'} <strong>x${item.quantity}</strong></span>
                    <span>$${(item.price_at_purchase * item.quantity).toFixed(2)} ($${item.price_at_purchase.toFixed(2)} each)</span>
                </div>
            `;
        });

        html += `
            <div class="order-card glass-panel">
                <div class="order-card-header">
                    <div>
                        <strong>Order #${order.id}</strong>
                        <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">Placed on ${dateStr}</div>
                    </div>
                    <span class="order-status-badge order-status-${order.status}">${order.status}</span>
                </div>
                <div class="order-items-summary">
                    ${itemsHtml}
                    <div class="order-summary-item" style="border-top: 1px solid var(--border-color); padding-top: 8px; margin-top: 8px; font-weight: 700;">
                        <span>Total Paid:</span>
                        <span class="price-tag">$${order.total_amount.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

// --- Reviews ---
async function fetchReviews(productId) {
    try {
        const reviews = await apiCall(`/products/${productId}/reviews`);
        renderReviews(reviews);
    } catch (err) {
        console.error(err);
    }
}

function renderReviews(reviews) {
    const list = document.getElementById('reviews-list');
    if (reviews.length === 0) {
        list.innerHTML = `<p style="color: var(--text-muted); padding: 20px 0;">No reviews written yet. Be the first to review!</p>`;
        return;
    }

    let html = '';
    reviews.forEach(rev => {
        let starsHtml = '';
        for (let i = 1; i <= 5; i++) {
            if (i <= rev.rating) {
                starsHtml += `<i class="fa-solid fa-star"></i>`;
            } else {
                starsHtml += `<i class="fa-regular fa-star"></i>`;
            }
        }
        
        const initial = rev.user ? rev.user.email[0].toUpperCase() : 'C';
        const name = rev.user ? (rev.user.full_name || rev.user.email) : 'Customer';
        const dateStr = new Date(rev.created_at).toLocaleDateString();

        html += `
            <div class="review-item">
                <div class="review-item-header">
                    <div class="reviewer-info">
                        <div class="reviewer-avatar">${initial}</div>
                        <div>
                            <strong>${name}</strong>
                            <div style="font-size: 0.75rem; color: var(--text-muted);">${dateStr}</div>
                        </div>
                    </div>
                    <div class="stars">${starsHtml}</div>
                </div>
                <p class="review-item-comment">${rev.comment || 'No comment provided.'}</p>
            </div>
        `;
    });
    list.innerHTML = html;
}

function toggleReviewForm() {
    if (!state.token) {
        showToast('Please login to write a review.', 'warning');
        openAuthModal('login');
        return;
    }
    const container = document.getElementById('review-form-container');
    container.classList.toggle('hidden');
}

async function submitReview(e) {
    e.preventDefault();
    const comment = document.getElementById('review-comment').value;
    const ratingRadios = document.getElementsByName('rating');
    let rating = 0;
    for (let radio of ratingRadios) {
        if (radio.checked) {
            rating = parseInt(radio.value);
            break;
        }
    }

    if (rating === 0) {
        showToast('Please select a rating score.', 'warning');
        return;
    }

    try {
        await apiCall(`/products/${state.activeProductId}/reviews`, 'POST', {
            rating,
            comment
        });
        showToast('Review submitted successfully!', 'success');
        document.getElementById('review-form').reset();
        document.getElementById('review-form-container').classList.add('hidden');
        // Refresh detail page and reviews list
        fetchProductDetail(state.activeProductId);
    } catch (err) {
        console.error(err);
    }
}

// --- Filters & Catalog Queries ---
function filterByCategory(catId) {
    state.activeCategory = catId;
    state.currentPage = 1;
    renderCategoryFilters();
    fetchProducts();
}

let searchTimeout = null;
function handleSearch(e) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        state.activeFilters.search = e.target.value;
        state.currentPage = 1;
        fetchProducts();
    }, 450);
}

function applyFilters() {
    const minVal = parseFloat(document.getElementById('price-min').value);
    const maxVal = parseFloat(document.getElementById('price-max').value);
    
    state.activeFilters.minPrice = isNaN(minVal) ? null : minVal;
    state.activeFilters.maxPrice = isNaN(maxVal) ? null : maxVal;
    state.activeFilters.sortBy = document.getElementById('sort-select').value;
    state.currentPage = 1;
    
    fetchProducts();
}

function resetFilters() {
    document.getElementById('price-min').value = '';
    document.getElementById('price-max').value = '';
    document.getElementById('sort-select').value = 'id';
    document.getElementById('global-search').value = '';
    
    state.activeFilters.minPrice = null;
    state.activeFilters.maxPrice = null;
    state.activeFilters.sortBy = 'id';
    state.activeFilters.search = '';
    state.activeCategory = null;
    state.currentPage = 1;
    
    renderCategoryFilters();
    fetchProducts();
}

function changePage(amount) {
    state.currentPage += amount;
    if (state.currentPage < 1) state.currentPage = 1;
    fetchProducts();
}

// --- Admin Panel Controls ---
function openAdminModal() {
    if (!state.user || state.user.role !== 'admin') {
        showToast('Administrators authorization required.', 'error');
        return;
    }
    openModal('admin-modal');
    switchAdminTab('products');
}

function switchAdminTab(tab) {
    const btns = document.querySelectorAll('.admin-tab-btn');
    const views = document.querySelectorAll('.admin-view');
    
    btns.forEach(btn => btn.classList.remove('active'));
    views.forEach(v => v.classList.add('hidden'));

    if (tab === 'products') {
        btns[0].classList.add('active');
        document.getElementById('admin-tab-products').classList.remove('hidden');
        fetchAdminProducts();
        resetProductFormCategories();
    } else if (tab === 'categories') {
        btns[1].classList.add('active');
        document.getElementById('admin-tab-categories').classList.remove('hidden');
        fetchAdminCategories();
    } else if (tab === 'orders') {
        btns[2].classList.add('active');
        document.getElementById('admin-tab-orders').classList.remove('hidden');
        fetchAdminOrders();
    }
}

// --- Admin Products CRUD ---
async function fetchAdminProducts() {
    try {
        const prods = await apiCall('/products?size=100'); // get all
        const tbody = document.getElementById('admin-products-table-body');
        let html = '';
        prods.forEach(prod => {
            html += `
                <tr>
                    <td>${prod.id}</td>
                    <td><strong>${prod.name}</strong></td>
                    <td class="price-tag">$${prod.price.toFixed(2)}</td>
                    <td>${prod.stock} items</td>
                    <td>
                        <button class="btn btn-secondary btn-sm" onclick="editProduct(${JSON.stringify(prod).replace(/"/g, '&quot;')})"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button class="btn btn-secondary btn-sm text-accent" onclick="deleteProduct(${prod.id})"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

function showProductForm() {
    document.getElementById('product-form').classList.remove('hidden');
    document.getElementById('product-form-title').innerText = 'Add New Product';
    document.getElementById('product-form').reset();
    document.getElementById('admin-prod-id').value = '';
}

function hideProductForm() {
    document.getElementById('product-form').classList.add('hidden');
    document.getElementById('product-form').reset();
}

function resetProductFormCategories() {
    const select = document.getElementById('admin-prod-category');
    let html = '<option value="">Select Category</option>';
    state.categories.forEach(cat => {
        html += `<option value="${cat.id}">${cat.name}</option>`;
    });
    select.innerHTML = html;
}

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('admin-prod-id').value;
    const name = document.getElementById('admin-prod-name').value;
    const category_id = parseInt(document.getElementById('admin-prod-category').value) || null;
    const price = parseFloat(document.getElementById('admin-prod-price').value);
    const stock = parseInt(document.getElementById('admin-prod-stock').value);
    const description = document.getElementById('admin-prod-desc').value;

    const payload = { name, category_id, price, stock, description };

    try {
        if (id) {
            // Update
            await apiCall(`/products/${id}`, 'PUT', payload);
            showToast('Product updated!', 'success');
        } else {
            // Create
            await apiCall('/products', 'POST', payload);
            showToast('Product created!', 'success');
        }
        hideProductForm();
        fetchAdminProducts();
        fetchProducts(); // refresh catalog
    } catch (err) {
        console.error(err);
    }
}

function editProduct(prod) {
    showProductForm();
    document.getElementById('product-form-title').innerText = 'Edit Product';
    document.getElementById('admin-prod-id').value = prod.id;
    document.getElementById('admin-prod-name').value = prod.name;
    document.getElementById('admin-prod-category').value = prod.category_id || '';
    document.getElementById('admin-prod-price').value = prod.price;
    document.getElementById('admin-prod-stock').value = prod.stock;
    document.getElementById('admin-prod-desc').value = prod.description || '';
}

async function deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
        await apiCall(`/products/${id}`, 'DELETE');
        showToast('Product deleted.', 'success');
        fetchAdminProducts();
        fetchProducts();
    } catch (err) {
        console.error(err);
    }
}

// --- Admin Categories CRUD ---
async function fetchAdminCategories() {
    try {
        const cats = await apiCall('/categories');
        const tbody = document.getElementById('admin-categories-table-body');
        let html = '';
        cats.forEach(cat => {
            html += `
                <tr>
                    <td>${cat.id}</td>
                    <td><strong>${cat.name}</strong></td>
                    <td>${cat.description || ''}</td>
                    <td>
                        <button class="btn btn-secondary btn-sm text-accent" onclick="deleteCategory(${cat.id})"><i class="fa-solid fa-trash-can"></i></button>
                    </td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

async function saveCategory(e) {
    e.preventDefault();
    const name = document.getElementById('admin-cat-name').value;
    const description = document.getElementById('admin-cat-desc').value;

    try {
        await apiCall('/categories', 'POST', { name, description });
        showToast('Category created!', 'success');
        document.getElementById('category-form').reset();
        fetchAdminCategories();
        fetchCategories(); // refresh active categories
    } catch (err) {
        console.error(err);
    }
}

async function deleteCategory(id) {
    if (!confirm('Are you sure you want to delete this category? (All products under this category will become uncategorized)')) return;
    try {
        await apiCall(`/categories/${id}`, 'DELETE');
        showToast('Category deleted.', 'success');
        fetchAdminCategories();
        fetchCategories();
    } catch (err) {
        console.error(err);
    }
}

// --- Admin Orders Portal ---
async function fetchAdminOrders() {
    try {
        const orders = await apiCall('/orders');
        const tbody = document.getElementById('admin-orders-table-body');
        let html = '';
        orders.forEach(order => {
            const dateStr = new Date(order.created_at).toLocaleDateString();
            
            // Choose actions based on current status
            let actionsHtml = '';
            if (order.status === 'pending') {
                actionsHtml = `
                    <button class="btn btn-primary btn-sm" onclick="changeOrderStatus(${order.id}, 'processing')">Process</button>
                    <button class="btn btn-secondary btn-sm text-accent" onclick="changeOrderStatus(${order.id}, 'cancelled')">Cancel</button>
                `;
            } else if (order.status === 'processing') {
                actionsHtml = `
                    <button class="btn btn-primary btn-sm" onclick="changeOrderStatus(${order.id}, 'shipped')">Ship</button>
                    <button class="btn btn-secondary btn-sm text-accent" onclick="changeOrderStatus(${order.id}, 'cancelled')">Cancel</button>
                `;
            } else if (order.status === 'shipped') {
                actionsHtml = `
                    <button class="btn btn-primary btn-sm" onclick="changeOrderStatus(${order.id}, 'delivered')">Deliver</button>
                `;
            } else if (order.status === 'cancelled') {
                actionsHtml = `
                    <button class="btn btn-secondary btn-sm" onclick="changeOrderStatus(${order.id}, 'pending')">Reactivate</button>
                `;
            } else {
                actionsHtml = `<span style="font-size: 0.85rem; color: var(--text-muted);">Completed</span>`;
            }

            html += `
                <tr>
                    <td>#${order.id}</td>
                    <td>User #${order.user_id}</td>
                    <td>${dateStr}</td>
                    <td class="price-tag">$${order.total_amount.toFixed(2)}</td>
                    <td><span class="order-status-badge order-status-${order.status}">${order.status}</span></td>
                    <td>${actionsHtml}</td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    } catch (err) {
        console.error(err);
    }
}

async function changeOrderStatus(orderId, newStatus) {
    try {
        await apiCall(`/orders/${orderId}/status`, 'PUT', { status: newStatus });
        showToast(`Order status updated to ${newStatus}`, 'success');
        fetchAdminOrders();
    } catch (err) {
        console.error(err);
    }
}

// --- Notification Toast Alert ---
let toastTimeout = null;
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const msgEl = document.getElementById('toast-message');
    
    msgEl.innerText = message;
    
    // Set border colors depending on type
    if (type === 'error') {
        toast.style.borderColor = 'var(--error)';
        toast.style.boxShadow = '0 10px 30px rgba(239, 68, 68, 0.2)';
    } else if (type === 'warning') {
        toast.style.borderColor = 'var(--warning)';
        toast.style.boxShadow = '0 10px 30px rgba(245, 158, 11, 0.2)';
    } else {
        toast.style.borderColor = 'var(--accent)';
        toast.style.boxShadow = '0 10px 30px rgba(0, 242, 254, 0.2)';
    }

    toast.classList.remove('hidden');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, 4000);
}
