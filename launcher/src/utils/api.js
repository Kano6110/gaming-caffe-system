export async function login(username, password) {
  try {
    return await window.station.login(username, password);
  } catch {
    return { ok: false, message: "Station unavailable. Contact staff." };
  }
}

export const logout = () => window.station.logout();
