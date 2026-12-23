(() => {
  "use strict";
  const CART_KEY = "threadlineCart";
  const USER_KEY = "threadlineDemoUser";
  const PROFILE_KEY = "threadlineDemoProfiles";
  const PENDING_KEY = "threadlinePendingItem";

  const readJSON = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const getCart = () => readJSON(CART_KEY, []);
  const setCart = (cart) => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartCount(); };
  const currentUser = () => {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY)); }
    catch { return null; }
  };
  const money = (amount) => `$${Number(amount || 0).toFixed(2)}`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[ch]));

  function updateCartCount() {
    const count = getCart().reduce((sum, item) => sum + Number(item.qty || 0), 0);
    document.querySelectorAll("[data-cart-count]").forEach(el => el.textContent = count);
  }

  function updateAccountLink() {
    const user = currentUser();
    document.querySelectorAll("[data-account-link]").forEach(link => {
      if (user) {
        link.textContent = `Hi, ${user.name || user.email.split("@")[0]} · Log out`;
        link.href = "#logout";
        link.addEventListener("click", event => {
          event.preventDefault();
          sessionStorage.removeItem(USER_KEY);
          window.location.href = "index.html";
        }, { once: true });
      }
    });
  }

  function showToast(message) {
    let toast = document.querySelector(".store-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "store-toast";
      toast.setAttribute("role", "status");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function makeItem(button) {
    const name = button.dataset.productName || "Threadline item";
    const price = Number(button.dataset.productPrice || 0);
    const image = button.dataset.productImage || "";
    const sizeTarget = button.hasAttribute("data-product-size-target");
    const chosen = document.querySelector(".size-options button.chosen");
    const size = sizeTarget ? (chosen?.textContent.trim() || "M") : (button.dataset.productSize || "M");
    return { id: `${name}::${size}`, name, price, image, size, qty: 1 };
  }

  function addItem(item) {
    const cart = getCart();
    const found = cart.find(entry => entry.id === item.id);
    if (found) found.qty += 1;
    else cart.push(item);
    setCart(cart);
  }

  function requireLoginFor(item, buyNow) {
    if (item) sessionStorage.setItem(PENDING_KEY, JSON.stringify({ item, buyNow }));
    const next = buyNow ? "cart.html" : "cart.html";
    window.location.href = `login.html?next=${encodeURIComponent(next)}`;
  }

  document.addEventListener("click", event => {
    const addButton = event.target.closest("[data-add-to-cart]");
    const buyButton = event.target.closest("[data-buy-now]");
    const actionButton = addButton || buyButton;
    if (actionButton) {
      const item = makeItem(actionButton);
      if (!currentUser()) {
        requireLoginFor(item, Boolean(buyButton));
        return;
      }
      addItem(item);
      if (buyButton) window.location.href = "cart.html";
      else showToast(`${item.name} · size ${item.size} added to your bag.`);
      return;
    }

    const qtyButton = event.target.closest("[data-qty-change]");
    if (qtyButton) {
      const id = qtyButton.dataset.itemId;
      const delta = Number(qtyButton.dataset.qtyChange);
      const cart = getCart();
      const item = cart.find(entry => entry.id === id);
      if (item) item.qty = Math.max(1, item.qty + delta);
      setCart(cart);
      renderCart();
      return;
    }

    const removeButton = event.target.closest("[data-remove-item]");
    if (removeButton) {
      setCart(getCart().filter(item => item.id !== removeButton.dataset.itemId));
      renderCart();
    }
  });

  function safeImage(url) {
    try {
      const parsed = new URL(url, window.location.href);
      return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
    } catch { return ""; }
  }

  function renderCart() {
    const container = document.getElementById("cart-items");
    if (!container) return;
    const cart = getCart();
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    const countEl = document.getElementById("cart-item-count");
    const subtotalEl = document.getElementById("cart-subtotal");
    const totalEl = document.getElementById("cart-total");
    if (countEl) countEl.textContent = `${count} ${count === 1 ? "item" : "items"}`;
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    if (subtotalEl) subtotalEl.textContent = money(subtotal);
    if (totalEl) totalEl.textContent = money(subtotal);
    if (!cart.length) {
      container.innerHTML = '<div class="empty-cart"><span>YOUR BAG IS TAKING A BREATHER</span><h3>Nothing here just yet.</h3><p>Find a piece you love and add it to your bag.</p><a class="btn btn-dark" href="shop.html">Explore the collection <span>→</span></a></div>';
      return;
    }
    container.innerHTML = cart.map(item => `
      <article class="cart-row">
        <img src="${escapeHTML(safeImage(item.image))}" alt="${escapeHTML(item.name)}" onerror="this.style.display='none'">
        <div class="cart-row-info"><h3>${escapeHTML(item.name)}</h3><p>Size: ${escapeHTML(item.size)}</p><strong>${money(item.price)}</strong>
          <div class="quantity-control"><button type="button" aria-label="Decrease quantity" data-qty-change="-1" data-item-id="${escapeHTML(item.id)}">−</button><span>${item.qty}</span><button type="button" aria-label="Increase quantity" data-qty-change="1" data-item-id="${escapeHTML(item.id)}">+</button></div>
        </div>
        <div class="cart-row-end"><strong>${money(item.price * item.qty)}</strong><button class="remove-item" type="button" data-remove-item data-item-id="${escapeHTML(item.id)}">Remove</button></div>
      </article>`).join("");
  }

  function getNextPage() {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    return ["cart.html", "shop.html", "index.html", "product.html"].includes(next) ? next : "index.html";
  }

  function finishSignIn(user) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (pending) {
      try { addItem(JSON.parse(pending).item); } catch { /* ignore malformed demo state */ }
      sessionStorage.removeItem(PENDING_KEY);
    }
    window.location.href = getNextPage();
  }

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(loginForm);
      const email = String(data.get("email")).trim().toLowerCase();
      const password = String(data.get("password"));
      if (!email || password.length < 4) return;
      const profiles = readJSON(PROFILE_KEY, []);
      const profile = profiles.find(person => person.email === email);
      const name = profile?.name || email.split("@")[0];
      finishSignIn({ name, email });
    });
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(registerForm);
      const name = String(data.get("name")).trim();
      const email = String(data.get("email")).trim().toLowerCase();
      const password = String(data.get("password"));
      if (!name || !email || password.length < 4) return;
      const profiles = readJSON(PROFILE_KEY, []);
      const existing = profiles.find(person => person.email === email);
      if (existing) {
        showToast("An account profile with this email already exists. Please sign in.");
        return;
      }
      profiles.push({ name, email });
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
      finishSignIn({ name, email });
    });
  }

  const checkoutButton = document.getElementById("checkout-button");
  if (checkoutButton) {
    checkoutButton.addEventListener("click", () => {
      if (!currentUser()) {
        window.location.href = "login.html?next=cart.html";
        return;
      }
      if (!getCart().length) {
        showToast("Your bag is empty. Add a piece before checkout.");
        return;
      }
      showToast("Demo checkout: connect a secure backend and payment provider to place orders.");
    });
  }

  const cartPage = document.getElementById("cart-items");
  if (cartPage) {
    if (!currentUser()) {
      window.location.href = "login.html?next=cart.html";
      return;
    }
    const greeting = document.getElementById("cart-greeting");
    const user = currentUser();
    if (greeting && user) greeting.textContent = `A look at your picks, ${user.name}.`;
    renderCart();
  }

  // Product page: update the selected size used by Add to Bag / Buy Now.
  document.querySelectorAll(".size-options button").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".size-options button").forEach(item => item.classList.remove("chosen"));
      button.classList.add("chosen");
      const caption = document.querySelector(".size-options + .option-caption");
      if (caption) caption.textContent = `Size ${button.textContent.trim()} selected`;
    });
  });

  updateCartCount();
  updateAccountLink();
})();