import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const envFilePath = path.join(backendDirectory, ".env");

/**
 * Always load the .env file beside backend/package.json.
 * override:true prevents an old PowerShell/Machine environment variable
 * (for example MONGO_URI containing YOUR_CLUSTER) from silently winning.
 */
export function loadEnvironment() {
  const result = dotenv.config({ path: envFilePath, override: true });
  if (result.error && result.error.code !== "ENOENT") {
    throw new Error(`Could not read ${envFilePath}: ${result.error.message}`);
  }
  return result;
}

export function validateEnvironment() {
  const problems = [];
  const mongoUri = (process.env.MONGO_URI || "").trim();
  const jwtSecret = process.env.JWT_SECRET || "";

  if (!mongoUri) {
    problems.push("MONGO_URI is missing. Add your MongoDB Atlas connection string to backend/.env.");
  } else {
    try {
      const parsed = new URL(mongoUri);
      if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol)) {
        problems.push("MONGO_URI must start with mongodb:// or mongodb+srv://.");
      }
      if (!parsed.hostname) problems.push("MONGO_URI has no hostname.");
      if (/YOUR_CLUSTER|YOUR_USERNAME|YOUR_PASSWORD|<|>/i.test(mongoUri)) {
        problems.push("MONGO_URI still contains a placeholder. Copy the complete connection string from Atlas → Database → Connect → Drivers.");
      }
    } catch {
      problems.push("MONGO_URI is not a valid MongoDB connection URI. Copy it again from Atlas → Database → Connect → Drivers.");
    }
  }

  if (!jwtSecret || jwtSecret.length < 32 || /replace_this|change_this|your_secret/i.test(jwtSecret)) {
    problems.push("JWT_SECRET must be a private random value with at least 32 characters. Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\".");
  }

  return problems;
}

export function getMongoHost() {
  try {
    return new URL(process.env.MONGO_URI).hostname;
  } catch {
    return "(invalid or missing)";
  }
}
