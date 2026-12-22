// Change this if your server logs a different port (server.ts logged 5000).
const BASE = "http://localhost:5000";

let token = null;
export const setToken = (t) => { token = t; };

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Request failed");
  return data;
}

// ADMIN/STAFF login: no computerId (server rejects it for these roles)
export const login = (username, password) =>
  req("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
export const logout = () => req("/auth/logout", { method: "POST" });

export const getComputers = () => req("/computers");
export const updateComputer = (id, body) =>
  req(`/computers/${id}`, { method: "PATCH", body: JSON.stringify(body) });
export const deleteComputer = (id) => req(`/computers/${id}`, { method: "DELETE" });

export const getActiveSessions = () => req("/sessions/active");
export const getSessionHistory = () => req("/sessions/history");
export const endSession = (id) => req(`/sessions/${id}/end`, { method: "POST" });

// Playtime: your charge endpoint takes hours
export const chargeUser = (userId, hours) =>
  req("/playtime/charge", { method: "POST", body: JSON.stringify({ userId, hours }) });
export const createCustomer = (username, password) =>
  req("/auth/register", { method: "POST", body: JSON.stringify({ username, password, role: "USER" }) });
