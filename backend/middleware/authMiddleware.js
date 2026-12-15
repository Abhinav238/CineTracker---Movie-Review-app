// middleware/authMiddleware.js
const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {
    const authorization = req.get("authorization");
    const token = authorization?.startsWith("Bearer ")
        ? authorization.slice(7)
        : req.cookies.token;

    if (!token) return res.status(401).json({ message: "Not authenticated" });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(403).json({ message: "Invalid token" });
    }
}

module.exports = authenticate;
