// controllers/authController.js
const db = require("../models/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

exports.register = async (req, res) => {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (username.length < 3 || username.length > 50 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
        return res.status(400).json({ message: "Use a 3–50 character username, a valid email, and an 8+ character password." });
    }

    const hashed = await bcrypt.hash(password, 10);

    db.query(
        "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
        [username, email, hashed],
        (err, result) => {
            if (err) {
                if (err.code === "ER_DUP_ENTRY") {
                    return res.status(409).json({ message: "That username or email is already in use." });
                }
                console.error("Registration failed:", err);
                return res.status(500).json({ message: "Could not create your account. Please try again." });
            }
            res.status(201).json({ message: "User registered successfully" });
        }
    );
};

exports.login = (req, res) => {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!username || !password) {
        return res.status(400).json({ message: "Username and password are required." });
    }

    db.query("SELECT * FROM users WHERE username = ?", [username], async (err, results) => {
        if (err) {
            console.error("Login lookup failed:", err);
            return res.status(500).json({ message: "Could not sign you in. Please try again." });
        }
        if (results.length === 0) return res.status(401).json({ message: "Invalid username or password." });

        const user = results[0];
        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) return res.status(401).json({ message: "Invalid username or password." });

        const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET);
        res.cookie("token", token, {
            httpOnly: true,
            sameSite: "Lax", // or "None" for cross-site
            secure: false    // ✅ Set to true if using HTTPS
          });
          
        // The frontend stores this token in sessionStorage. Unlike a cookie,
        // sessionStorage is isolated to each browser tab, so different tabs
        // can stay signed in as different users.
        res.json({ message: "Login successful", token, user: { id: user.id, username: user.username } });
    });
};

exports.logout = (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        sameSite: "Lax",
        secure: false
    });
    res.json({ message: "Logged out successfully" });
};

exports.checkStatus = (req, res) => {
    const authorization = req.get("authorization");
    const token = authorization?.startsWith("Bearer ")
        ? authorization.slice(7)
        : req.cookies.token;
    if (!token) return res.json({ authenticated: false });

    try {
        const user = jwt.verify(token, process.env.JWT_SECRET);
        res.json({ authenticated: true, user });
    } catch {
        res.json({ authenticated: false });
    }
};
