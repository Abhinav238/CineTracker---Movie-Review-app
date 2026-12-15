// server.js
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");
const session = require("express-session");

dotenv.config();


const authRoutes = require("./routes/authRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const diaryRoutes = require("./routes/diaryRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware

// Session middleware
app.use(session({
    secret: process.env.SESSION_SECRET || "secretkey", // Store in .env for safety
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,         // true if using HTTPS
        httpOnly: true,
        sameSite: "lax"        // or "none" if you're testing with HTTPS and cross-origin
    }
}));

app.use(cors({
    origin: (origin, callback) => {
        // Allow the frontend when it is served locally, regardless of the
        // development-server port (for example Live Server or VS Code).
        if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }
        callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/api", authRoutes);
app.use("/api", wishlistRoutes);
app.use("/api", reviewRoutes);
app.use("/api", diaryRoutes);

app.use((err, req, res, next) => {
    if (err.message === "Origin not allowed by CORS") {
        return res.status(403).json({ message: "This site is not allowed to access the API." });
    }
    console.error("Unhandled API error:", err);
    res.status(500).json({ message: "Something went wrong. Please try again." });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
