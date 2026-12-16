const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function request(path, options = {}) {
  const token = localStorage.getItem("seatsync-token");
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The request was cancelled. Please try again.");
    throw new Error(`Cannot reach the SeatSync backend at ${API_BASE}. Start the backend in a separate terminal and check backend/.env (especially MONGO_URI and PORT).`);
  }

  const responseText = await response.text();
  let data = {};
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText.slice(0, 180) };
    }
  }

  if (!response.ok) {
    throw new Error(data.details || data.message || `Request failed with status ${response.status}`);
  }
  return data;
}

export function registerUser(details) {
  return request("/auth/register", { method: "POST", body: JSON.stringify(details) });
}

export function loginUser(details) {
  return request("/auth/login", { method: "POST", body: JSON.stringify(details) });
}

export function getCurrentUser() {
  return request("/auth/me");
}

export function getEvents() {
  return request("/events");
}

export function getEvent(eventId) {
  return request(`/events/${eventId}`);
}

export function holdSeat(seatId) {
  return request(`/seats/${seatId}/hold`, { method: "POST", body: JSON.stringify({}) });
}

export function releaseSeat(seatId) {
  return request(`/seats/${seatId}/release`, { method: "POST", body: JSON.stringify({}) });
}

export function payDummy({ seatIds, accountNumber, accountPassword, amount }) {
  return request("/payments/dummy", {
    method: "POST",
    body: JSON.stringify({ seatIds, accountNumber, accountPassword, amount })
  });
}

export function getMyBookings() {
  return request("/bookings/my");
}
