// Change this if your server logs a different port (server.ts logged 5000).
const BASE = "http://localhost:5000";

let session = null;
export function setToken(token, onExpired) {
  session = token ? { token, onExpired } : null;
}

async function req(path, options = {}) {
  const current = path === "/auth/login" ? null : session;
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(current ? { Authorization: `Bearer ${current.token}` } : {}),
      ...options.headers,
    },
  });
  // Ignore duplicate failures and responses from an earlier sign-in.
  if (res.status === 401 && current && current === session) {
    setToken(null);
    current.onExpired?.();
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Request failed");
  return data;
}

// ADMIN/STAFF login: no computerId (server rejects it for these roles)
export const login = (username, password) =>
  req("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
export const logout = () => req("/auth/logout", { method: "POST" });

async function requestList(path, key) {
  const data = await req(path, { signal: AbortSignal.timeout(15000) });
  if (!Array.isArray(data?.[key])) throw new Error(`Invalid ${key} response`);
  return data;
}

export const getComputers = () => requestList("/comp", "computers");
export const updateComputer = (id, body) =>
  req(`/comp/${id}`, { method: "PATCH", body: JSON.stringify(body) });
export const deleteComputer = (id) => req(`/comp/${id}`, { method: "DELETE" });

export const getActiveSessions = () => requestList("/sessions/active", "sessions");
export const getSessionHistory = () => requestList("/sessions/history", "sessions");
// Target the selected session even if the customer has since logged in again.
export const endSession = (id) => req(`/admin/sessions/${id}/end`, { method: "POST" });

// Playtime: your charge endpoint takes hours
export const chargeUser = (userId, hours) =>
  req("/playtime/charge", { method: "POST", body: JSON.stringify({ userId, hours }) });
export const createCustomer = (username, password) =>
  req("/auth/register", { method: "POST", body: JSON.stringify({ username, password, role: "USER" }) });
