import { resolveSrv } from "node:dns/promises";
import { loadEnvironment, validateEnvironment, getMongoHost, envFilePath } from "../config/environment.js";

loadEnvironment();
const problems = validateEnvironment();

console.log("\nSeatSync configuration check");
console.log("-----------------------------");
console.log(`Environment file: ${envFilePath}`);

if (problems.length) {
  console.error("\nConfiguration needs attention:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

const uri = process.env.MONGO_URI.trim();
const host = getMongoHost();
console.log("MONGO_URI: present (credentials hidden)");
console.log(`MongoDB hostname being used: ${host}`);
console.log(`JWT_SECRET: configured (${process.env.JWT_SECRET.length} characters)`);

if (uri.startsWith("mongodb+srv://")) {
  try {
    const records = await resolveSrv(`_mongodb._tcp.${host}`);
    if (!records.length) throw new Error("No MongoDB SRV records were returned.");
    console.log("Atlas SRV DNS: OK");
  } catch (error) {
    console.error("\nAtlas SRV DNS lookup failed.");
    console.error(`DNS error: ${error.code || error.message}`);
    console.error("This means the hostname in MONGO_URI cannot be resolved. Do not use the cluster display name as the hostname.");
    console.error("In Atlas, open Database → Connect → Drivers, copy the full URI, and take the hostname between @ and the next /.");
    console.error("Also check that the hostname was not accidentally truncated when editing backend/.env.");
    process.exit(2);
  }
}

console.log("\nConfiguration looks valid. Next run: npm run seed\n");
