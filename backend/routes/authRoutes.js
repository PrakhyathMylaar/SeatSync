import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

function publicUser(user) {
  return {
    id: String(user._id),
    username: user.username,
    fullName: user.fullName,
    email: user.email
  };
}

function createToken(user) {
  return jwt.sign(
    { username: user.username },
    process.env.JWT_SECRET,
    { subject: String(user._id), expiresIn: "7d" }
  );
}

router.post("/register", async (req, res, next) => {
  try {
    const body = req.body || {};
    const { username, fullName, email, password } = body;
    const cleanUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
    const cleanName = typeof fullName === "string" ? fullName.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      return res.status(400).json({ message: "Username must be 3–24 characters and use letters, numbers or underscores." });
    }
    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ message: "Enter your full name (2–80 characters)." });
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return res.status(400).json({ message: "Password must be 8–72 characters long." });
    }

    const existing = await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] });
    if (existing) {
      return res.status(409).json({ message: "That username or email is already registered. Please log in instead." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      username: cleanUsername,
      fullName: cleanName,
      email: cleanEmail,
      passwordHash
    });

    res.status(201).json({
      message: "Registration successful.",
      token: createToken(user),
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Username or email already exists." });
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const body = req.body || {};
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !password) {
      return res.status(400).json({ message: "Enter both username and password." });
    }

    const user = await User.findOne({ username }).select("+passwordHash");
    // A missing hash can happen if an old/incomplete user document exists.
    // Treat it as an invalid login instead of allowing bcrypt to throw a 500.
    const passwordMatches = Boolean(user?.passwordHash) && await bcrypt.compare(password, user.passwordHash);
    if (!user || !passwordMatches) {
      return res.status(401).json({ message: "Incorrect username or password." });
    }

    res.json({
      message: "Login successful.",
      token: createToken(user),
      user: publicUser(user)
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ message: "Account not found. Please register again." });
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

export default router;
