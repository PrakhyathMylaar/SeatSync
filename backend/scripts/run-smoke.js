import { randomBytes } from "node:crypto";

const baseUrl = (process.env.API_URL || "http://localhost:5000/api").replace(/\/$/, "");
const suffix = randomBytes(4).toString("hex");
const testUser = {
  username: `smoke_${suffix}`,
  fullName: "SeatSync Smoke Test",
  email: `seatsync.smoke.${suffix}@example.com`,
  password: "SmokeTest123!"
};

async function api(path, { method = "GET", token, body, expectedStatus } = {}) {
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch (error) {
    throw new Error(`Cannot connect to ${baseUrl}. Is npm run dev running? ${error.message}`);
  }

  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  if (expectedStatus && response.status === expectedStatus) return data;
  if (!response.ok) {
    throw new Error(`${method} ${path} returned HTTP ${response.status}: ${data.message || data.details || text}`);
  }
  return data;
}

function assert(condition, message) {
  if (!condition) throw new Error(`CHECK FAILED: ${message}`);
  console.log(`PASS  ${message}`);
}

async function main() {
  console.log("\nSeatSync end-to-end smoke test");
  console.log("This test creates a temporary test user and confirms two demo seats.\n");

  const health = await fetch("http://localhost:5000/health").then(async (r) => ({ ok: r.ok, data: await r.json() }));
  assert(health.ok && health.data.database === "connected", "Backend is running and MongoDB is connected");

  const diagnostics = await api("/diagnostics");
  assert(diagnostics.counts?.movies === 3, "Database contains 3 movies");
  assert(diagnostics.counts?.theatres === 3, "Database contains DRC, INOX and PVR");
  assert(diagnostics.counts?.screenings === 36, "Database contains 36 screenings");
  assert(diagnostics.counts?.seats === 2160, "Database contains 2,160 seats");

  const registered = await api("/auth/register", { method: "POST", body: testUser });
  assert(Boolean(registered.token && registered.user?.id), "New user registration returns a JWT and user");

  const login = await api("/auth/login", {
    method: "POST",
    body: { username: testUser.username, password: testUser.password }
  });
  assert(Boolean(login.token), "Registered user can log in with the correct password");

  const me = await api("/auth/me", { token: login.token });
  assert(me.user?.username === testUser.username, "JWT-protected /auth/me returns the correct user");
  const badLogin = await api("/auth/login", {
    method: "POST",
    body: { username: testUser.username, password: "WrongPassword123!" },
    expectedStatus: 401
  });
  assert(badLogin.message?.includes("Incorrect"), "Incorrect password is rejected with HTTP 401");

  const secondUser = {
    username: `smoke_b_${suffix}`,
    fullName: "SeatSync Second Smoke User",
    email: `seatsync.smoke.b.${suffix}@example.com`,
    password: "SmokeTest123!"
  };
  await api("/auth/register", { method: "POST", body: secondUser });
  const secondLogin = await api("/auth/login", {
    method: "POST",
    body: { username: secondUser.username, password: secondUser.password }
  });
  assert(Boolean(secondLogin.token), "A second user account can register and log in");

  const events = await api("/events");
  assert(events.events?.length === 36, "GET /events returns all 36 screenings");
  const event = events.events[0];
  assert(Boolean(event.movieId?.title && event.theatreId?.name && event.showTime), "Event listing populates movie and theatre details");

  const layout = await api(`/events/${event._id}`, { token: login.token });
  assert(layout.seats?.length === 60, "A screening returns its 60-seat layout");
  const selectedSeats = layout.seats.filter((seat) => seat.status === "available").slice(0, 2);
  assert(selectedSeats.length === 2, "Two available seats can be selected for the smoke test");

  await api(`/seats/${selectedSeats[0].id}/hold`, { method: "POST", token: login.token, body: {} });
  const conflictingHold = await api(`/seats/${selectedSeats[0].id}/hold`, {
    method: "POST", token: secondLogin.token, body: {}, expectedStatus: 409
  });
  assert(conflictingHold.message?.includes("no longer available"), "A second account cannot hold a seat already held by the first");
  const secondUserLayout = await api(`/events/${event._id}`, { token: secondLogin.token });
  const heldForOther = secondUserLayout.seats.find((seat) => seat.id === selectedSeats[0].id);
  assert(heldForOther?.status === "held" && heldForOther.isMine === false, "Other users see the seat as held but not as their own");

  await api(`/seats/${selectedSeats[1].id}/hold`, { method: "POST", token: login.token, body: {} });
  const heldLayout = await api(`/events/${event._id}`, { token: login.token });
  const heldIds = new Set(heldLayout.seats.filter((seat) => seat.isMine).map((seat) => seat.id));
  assert(selectedSeats.every((seat) => heldIds.has(seat.id)), "Selected seats are held by the logged-in user");

  const total = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
  const payment = await api("/payments/dummy", {
    method: "POST",
    token: login.token,
    body: {
      seatIds: selectedSeats.map((seat) => seat.id),
      accountNumber: "123456789012",
      accountPassword: "DemoPass123",
      amount: total
    }
  });
  assert(payment.booking?.paymentStatus === "simulated_success", "Dummy payment confirms a booking");
  assert(payment.booking?.seatNumbers?.length === 2, "One booking reference contains both seats");

  const finalLayout = await api(`/events/${event._id}`, { token: login.token });
  const bookedIds = new Set(finalLayout.seats.filter((seat) => seat.status === "booked").map((seat) => seat.id));
  assert(selectedSeats.every((seat) => bookedIds.has(seat.id)), "Both seats are persisted as booked");

  const bookings = await api("/bookings/my", { token: login.token });
  assert(bookings.bookings?.some((item) => item.bookingReference === payment.booking.bookingReference), "User booking history contains the confirmed booking");

  console.log("\nALL SMOKE TESTS PASSED.");
  console.log(`Test accounts created: ${testUser.username}, ${secondUser.username}`);
  console.log(`Test booking reference: ${payment.booking.bookingReference}`);
  console.log("Run npm run seed to reset demo seats/bookings before the final presentation (test user accounts are kept).\n");
}

main().catch((error) => {
  console.error("\nSMOKE TEST FAILED:", error.message);
  console.error("Fix the reported backend/database issue, then run npm run smoke again.\n");
  process.exit(1);
});
