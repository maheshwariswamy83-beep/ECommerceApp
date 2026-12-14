const API_URL = "https://ecommerceapp-5kx5.onrender.com";

let token = localStorage.getItem("token");
let cart = [];

const productList = document.getElementById("productList");

// Load products
async function loadProducts() {
    try {
        const response = await fetch(`${API_URL}/api/products`);
        const products = await response.json();

        productList.innerHTML = "";

        if (products.length === 0) {
            productList.innerHTML = "<p>No products available yet.</p>";
            return;
        }

        products.forEach(product => {
            const card = document.createElement("div");
            card.className = "product-card";

            const image = document.createElement("img");
            image.src = product.image || "https://placehold.co/300x200?text=Product";
            image.alt = product.name;

            const name = document.createElement("h3");
            name.textContent = product.name;

            const price = document.createElement("p");
            price.textContent = `₹${product.price}`;

            const description = document.createElement("p");
            description.textContent = product.description || "";

            const button = document.createElement("button");
            button.textContent = "Add to Cart";
            button.onclick = () => addToCart(product);

            card.append(image, name, price, description, button);
            productList.appendChild(card);
        });
    } catch {
        productList.textContent = "Unable to load products.";
    }
}

// Add to cart
function addToCart(product) {
    const existing = cart.find(item => item.productId === product._id);

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({
            productId: product._id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }

    updateCart();
}

// Update cart
function updateCart() {
    const cartItems = document.getElementById("cartItems");
    const cartTotal = document.getElementById("cartTotal");
    const cartCount = document.getElementById("cartCount");

    cartItems.innerHTML = "";

    let total = 0;
    let count = 0;

    cart.forEach(item => {
        total += item.price * item.quantity;
        count += item.quantity;

        const div = document.createElement("div");
        div.className = "cart-item";

        const info = document.createElement("span");
        info.textContent = `${item.name} × ${item.quantity} - ₹${item.price * item.quantity}`;

        const removeButton = document.createElement("button");
        removeButton.textContent = "Remove";
        removeButton.onclick = () => {
            cart = cart.filter(product => product.productId !== item.productId);
            updateCart();
        };

        div.append(info, removeButton);
        cartItems.appendChild(div);
    });

    cartTotal.textContent = total;
    cartCount.textContent = count;
}

// Register
async function register() {
    const username = document.getElementById("username").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch(`${API_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, email, password })
        });

        const data = await response.json();
        document.getElementById("authMessage").textContent = data.message;
    } catch {
        document.getElementById("authMessage").textContent =
            "Unable to connect to server.";
    }
}

// Login
async function login() {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        const response = await fetch(`${API_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            document.getElementById("authMessage").textContent = data.message;
            return;
        }

        token = data.token;
        localStorage.setItem("token", token);

        document.getElementById("authMessage").textContent =
            "Login successful!";
    } catch {
        document.getElementById("authMessage").textContent =
            "Unable to connect to server.";
    }
}

// Logout
function logout() {
    localStorage.removeItem("token");
    token = null;
    document.getElementById("authMessage").textContent = "Logged out successfully.";
}

// Checkout
async function checkout() {
    const message = document.getElementById("cartMessage");

    if (!token) {
        message.textContent = "Please login before checkout.";
        return;
    }

    if (cart.length === 0) {
        message.textContent = "Your cart is empty.";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                products: cart.map(item => ({
                    productId: item.productId,
                    quantity: item.quantity
                }))
            })
        });

        const data = await response.json();

        message.textContent = response.ok
            ? data.message
            : data.message || "Checkout failed.";

        if (response.ok) {
            cart = [];
            updateCart();
        }
    } catch {
        message.textContent = "Unable to connect to server.";
    }
}

loadProducts();
updateCart();