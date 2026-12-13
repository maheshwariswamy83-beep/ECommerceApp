const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// USER MODEL
const User = mongoose.model("User", new mongoose.Schema({
    username: String,
    email: { type: String, unique: true },
    password: String,
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user"
    }
}));

// PRODUCT MODEL
const Product = mongoose.model("Product", new mongoose.Schema({
    name: { type: String, required: true },
    description: String,
    price: { type: Number, required: true },
    image: String,
    category: String
}, { timestamps: true }));

// ORDER MODEL
const Order = mongoose.model("Order", new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    products: [{
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product"
        },
        quantity: Number
    }],
    totalAmount: Number,
    status: { type: String, default: "Placed" }
}, { timestamps: true }));

// AUTHENTICATION
function authenticate(req, res, next) {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Login required."
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.userId = decoded.userId;
        req.role = decoded.role;
        next();
    } catch {
        return res.status(401).json({
            message: "Invalid token."
        });
    }
}

// ADMIN CHECK
function adminOnly(req, res, next) {
    if (req.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required."
        });
    }
    next();
}

// REGISTER
app.post("/api/auth/register", async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password || password.length < 8) {
            return res.status(400).json({
                message: "Enter all details. Password must be at least 8 characters."
            });
        }

        const existing = await User.findOne({ email });

        if (existing) {
            return res.status(409).json({
                message: "Email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            username,
            email,
            password: hashedPassword
        });

        res.status(201).json({
            message: "Registration successful. Please login."
        });

    } catch (error) {
        console.error("Registration error:", error.message);
        res.status(500).json({
            message: "Registration failed."
        });
    }
});

// LOGIN
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                message: "Incorrect email or password."
            });
        }

        const token = jwt.sign(
            {
                userId: user._id.toString(),
                role: user.role
            },
            JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.json({
            token,
            role: user.role
        });

    } catch (error) {
        console.error("Login error:", error.message);
        res.status(500).json({
            message: "Login failed."
        });
    }
});

// VIEW PRODUCTS
app.get("/api/products", async (req, res) => {
    try {
        const products = await Product.find();
        res.json(products);

    } catch (error) {
        console.error("Products error:", error.message);
        res.status(500).json({
            message: "Could not load products."
        });
    }
});

// ADD PRODUCT - ADMIN ONLY
app.post("/api/products", authenticate, adminOnly, async (req, res) => {
    try {
        const { name, description, price, image, category } = req.body;

        if (!name || price == null || Number(price) < 0) {
            return res.status(400).json({
                message: "Valid product name and price required."
            });
        }

        const product = await Product.create({
            name,
            description,
            price: Number(price),
            image,
            category
        });

        res.status(201).json(product);

    } catch (error) {
        console.error("Add product error:", error.message);
        res.status(500).json({
            message: "Could not add product."
        });
    }
});

// PLACE ORDER
app.post("/api/orders", authenticate, async (req, res) => {
    try {
        const { products } = req.body;

        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({
                message: "Cart is empty."
            });
        }

        let totalAmount = 0;
        const orderProducts = [];

        for (const item of products) {
            const product = await Product.findById(item.productId);
            const quantity = Number(item.quantity);

            if (!product || !Number.isInteger(quantity) || quantity < 1) {
                return res.status(400).json({
                    message: "Invalid product or quantity."
                });
            }

            totalAmount += product.price * quantity;

            orderProducts.push({
                productId: product._id,
                quantity
            });
        }

        const order = await Order.create({
            userId: req.userId,
            products: orderProducts,
            totalAmount
        });

        res.status(201).json({
            message: "Order placed successfully!",
            order
        });

    } catch (error) {
        console.error("Order error:", error.message);
        res.status(500).json({
            message: "Could not place order."
        });
    }
});

// VIEW MY ORDERS
app.get("/api/orders", authenticate, async (req, res) => {
    try {
        const orders = await Order.find({
            userId: req.userId
        }).populate("products.productId");

        res.json(orders);

    } catch (error) {
        console.error("Orders error:", error.message);
        res.status(500).json({
            message: "Could not load orders."
        });
    }
});

// START SERVER
async function startServer() {
    try {
        if (!process.env.MONGODB_URI || !JWT_SECRET) {
            throw new Error("MONGODB_URI or JWT_SECRET missing in .env");
        }

        await mongoose.connect(process.env.MONGODB_URI);

        console.log("MongoDB Connected Successfully!");

        // ADD SAMPLE PRODUCTS IF DATABASE IS EMPTY
        const productCount = await Product.countDocuments();

        if (productCount === 0) {
            await Product.insertMany([
                {
                    name: "Wireless Headphones",
                    description: "Comfortable Bluetooth headphones",
                    price: 1499,
                    category: "Electronics"
                },
                {
                    name: "Smart Watch",
                    description: "Smart watch with fitness tracking",
                    price: 1999,
                    category: "Accessories"
                },
                {
                    name: "Backpack",
                    description: "Stylish everyday backpack",
                    price: 899,
                    category: "Fashion"
                },
                {
                    name: "Running Shoes",
                    description: "Comfortable sports shoes",
                    price: 1299,
                    category: "Footwear"
                }
            ]);

            console.log("Sample products added!");
        }

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error);
    }
}

startServer();