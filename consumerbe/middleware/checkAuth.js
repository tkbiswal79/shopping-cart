const jwt = require("jsonwebtoken");
const asyncHandler = require("./asyncHandler");

const checkAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : req.cookies?.token;

  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized: No token" });
  }

  jwt.verify(token, process.env.SECRET_KEY, (err, decoded) => {
    if (err) {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }
    req.userId = decoded.id;
    next();
  });
});

module.exports = checkAuth;
