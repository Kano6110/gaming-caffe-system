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
  if (!res.ok) {
    const error = new Error(typeof data.error === "string" ? data.error : "Request failed");
    error.status = res.status;
    throw error;
  }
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
export async function getPlaytimeHistory(userId, page) {
  const path = `/playtime/${encodeURIComponent(userId)}/transactions?page=${page}&pageSize=10`;
  const data = await requestList(path, "transactions");
  if (data.pagination?.page !== page || !Number.isInteger(data.pagination.totalPages)
      || !Number.isInteger(data.pagination.total) || data.transactions.some(row => row.userId !== userId)) {
    throw new Error("Invalid playtime history");
  }
  return data;
}
export const correctPlaytime = (userId, minutes, reason) =>
  req("/playtime/corrections", {
    method: "POST", body: JSON.stringify({ userId, minutes, reason }), signal: AbortSignal.timeout(15000),
  });
export const setCustomerStatus = (id, isActive) =>
  req(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH", body: JSON.stringify({ isActive }), signal: AbortSignal.timeout(15000),
  });

export const renameCustomer = (id, username) =>
  req(`/customers/${encodeURIComponent(id)}/username`, { method: "PATCH", body: JSON.stringify({ username }) });
export const resetCustomerPassword = (id, password) =>
  req(`/customers/${encodeURIComponent(id)}/password`, { method: "PATCH", body: JSON.stringify({ password }) });

export async function getCustomer(id) {
  const data = await req(`/customers/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(15000) });
  const customer = data?.customer;
  if (customer?.id !== id || !Array.isArray(customer.sessions) || !Array.isArray(customer.transactions)) {
    throw new Error("Invalid customer profile");
  }
  return customer;
}

export function getCustomers({ search, isActive, page }) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);
  if (isActive !== "") params.set("isActive", isActive);
  return requestList(`/customers?${params}`, "customers");
}
export const updateComputer = (id, body) =>
  req(`/comp/${id}`, { method: "PATCH", body: JSON.stringify(body) });
export const deleteComputer = (id) => req(`/comp/${id}`, { method: "DELETE" });

export const getActiveSessions = () => requestList("/sessions/active", "sessions");
export async function getSessionHistory({ page = 1, search = "" } = {}) {
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (search) params.set("search", search);
  const data = await requestList(`/sessions/history?${params}`, "sessions");
  if (data.pagination?.page !== page || !Number.isInteger(data.pagination.totalPages)
      || !Number.isInteger(data.pagination.total)) throw new Error("Invalid session history");
  return data;
}
// Target the selected session even if the customer has since logged in again.
export const endSession = (id) => req(`/admin/sessions/${encodeURIComponent(id)}/end`, {
  method: "POST", signal: AbortSignal.timeout(15000),
});

// Playtime: your charge endpoint takes hours
export const chargeUser = (userId, hours) =>
  req("/playtime/charge", {
    method: "POST", body: JSON.stringify({ userId, hours }), signal: AbortSignal.timeout(15000),
  });
export const createCustomer = (username, password) =>
  req("/auth/register", { method: "POST", body: JSON.stringify({ username, password, role: "USER" }) });
