// TEMPORARY MOCK — replace this with a real call to your backend:
//   POST /auth/login  { username, password, computerId }
// Map real response fields the same way this mock does:
//   200 -> { ok: true, remainingSeconds: <from session/user playtimeSecs> }
//   401/402/409 -> { ok: false, message: <error body's `error` field> }
export function mockLogin(username, password) {
  return new Promise((resolve) => {
    setTimeout(() => {
      if (username === "demo" && password === "demo123") {
        resolve({ ok: true, remainingSeconds: 2 * 3600 + 47 * 60 + 35 });
      } else if (username === "nofunds" && password === "demo123") {
        resolve({ ok: false, message: "No playtime remaining. See the front desk to add time." });
      } else if (username === "occupied" && password === "demo123") {
        resolve({ ok: false, message: "This station is already in use. Ask staff for help." });
      } else {
        resolve({ ok: false, message: "Login failed — check your username and password." });
      }
    }, 800);
  });
}
