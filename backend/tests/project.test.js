import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFile(path.join(backendDir, file), "utf8");

test("seed configuration defines the required 3 movies, 3 theatres and 4 showtimes", async () => {
  const seed = await read("seed/seed.js");
  assert.equal((seed.match(/title: "(?:Project Orion|Echoes of Tomorrow|Chase Protocol)"/g) || []).length, 3);
  assert.equal((seed.match(/key: "(?:drc|inox|pvr)"/g) || []).length, 3);
  assert.match(seed, /\["09:15", "12:45", "16:30", "20:15"\]/);
  assert.match(seed, /const rows = \["A", "B", "C", "D", "E", "F"\]/);
  assert.match(seed, /const seatsPerRow = 10/);
});

test("event route registers Movie and Theatre before populate", async () => {
  const route = await read("routes/eventRoutes.js");
  assert.match(route, /import "\.\.\/models\/Movie\.js"/);
  assert.match(route, /import "\.\.\/models\/Theatre\.js"/);
  assert.match(route, /populate\("movieId"/);
  assert.match(route, /populate\("theatreId"/);
});

test("authentication hashes passwords and returns a JWT", async () => {
  const route = await read("routes/authRoutes.js");
  assert.match(route, /bcrypt\.hash\(password/);
  assert.match(route, /bcrypt\.compare\(password/);
  assert.match(route, /jwt\.sign\(/);
});

test("payment validates held seats and does not persist dummy password", async () => {
  const route = await read("routes/paymentRoutes.js");
  assert.match(route, /heldByUser: req\.user\.id/);
  assert.match(route, /holdExpiresAt: \{ \$gt: now \}/);
  assert.match(route, /withTransaction/);
  assert.match(route, /maskedAccountNumber/);
  assert.doesNotMatch(route, /accountPassword\s*:/);
});

test("seat holds use a conditional atomic update and Socket.IO events", async () => {
  const route = await read("routes/seatRoutes.js");
  assert.match(route, /findOneAndUpdate\(/);
  assert.match(route, /status: "available"/);
  assert.match(route, /seat:updated/);
});
