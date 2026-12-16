import jwt from "jsonwebtoken";
import mongoose from "mongoose";

function getToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  return header.slice(7).trim();
}

export function requireAuth(req, res, next) {
  const token = getToken(req);
  if (!token) return res.status(401).json({ message: "Please log in to continue." });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!mongoose.isValidObjectId(payload.sub)) {
      return res.status(401).json({ message: "Invalid login token. Please log in again." });
    }
    req.user = { id: payload.sub, username: payload.username };
    next();
  } catch {
    return res.status(401).json({ message: "Your login has expired. Please log in again." });
  }
}

export function optionalAuth(req, res, next) {
  const token = getToken(req);
  if (!token) return next();

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (mongoose.isValidObjectId(payload.sub)) {
      req.user = { id: payload.sub, username: payload.username };
    }
    next();
  } catch {
    return res.status(401).json({ message: "Your login has expired. Please log in again." });
  }
}
