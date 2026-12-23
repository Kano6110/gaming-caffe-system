import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { hostname, networkInterfaces } from 'node:os';
import path from 'node:path';

function machineIdentity(directory: string) {
  const file = path.join(directory, 'station-id');
  try {
    writeFileSync(file, randomUUID(), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  const id = readFileSync(file, 'utf8').trim();
  if (!id) throw new Error('Empty station identity');
  return id;
}

function localAddress() {
  return Object.values(networkInterfaces()).flat()
    .find(entry => entry && entry.family === 'IPv4' && !entry.internal)?.address ?? '127.0.0.1';
}

export function createStation(directory: string, notify: () => void) {
  const base = process.env.CAFE_API_URL || 'http://localhost:5000';
  const secret = process.env.AGENT_SECRET;
  let machineId: string;
  let computerId: string;
  let token: string | undefined;
  let busy = false;
  let timer: ReturnType<typeof setInterval>;
  let state = { name: 'Station', status: 'Connecting', ready: false };

  function publish(status: string, name = state.name) {
    state = { name, status, ready: status === 'Online' };
    notify();
  }

  function post(route: string, body: object, headers: Record<string, string>) {
    return fetch(base + route, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      if (!secret) return publish('Agent setup required');
      const headers = { 'x-agent-secret': secret };
      const identity = { machineId, ipAddress: localAddress() };
      let response = computerId ? await post('/comp/heartbeat', identity, headers) : null;
      if (!response || response.status === 404) {
        response = await post('/comp/register', { ...identity, name: hostname().slice(0, 64) }, headers);
      }
      if (response.status === 401) return publish('Agent authorization failed');
      if (!response.ok) return publish('Station unavailable');
      const { computer } = await response.json();
      if (!computer?.id || !computer.name) return publish('Invalid station response');
      computerId = computer.id;
      const status = { AVAILABLE: 'Online', MAINTENANCE: 'Maintenance', DISABLED: 'Disabled' };
      publish(status[computer.mode as keyof typeof status] ?? 'Unavailable', computer.name);
    } catch {
      publish('Offline — retrying');
    } finally {
      busy = false;
    }
  }

  return {
    state: () => state,
    start() {
      try {
        machineId = machineIdentity(directory);
      } catch {
        return publish('Station identity unavailable');
      }
      void refresh();
      timer = setInterval(refresh, 15000);
    },
    stop() { clearInterval(timer); },
    async login(username: string, password: string) {
      if (!state.ready) return { ok: false, message: state.status };
      try {
        const response = await post('/auth/login', { username, password, computerId }, {});
        const data = await response.json();
        if (!response.ok || !data.accessToken || data.user?.role !== 'USER') {
          return { ok: false, message: typeof data.error === 'string' ? data.error : 'Login failed' };
        }
        token = data.accessToken;
        return { ok: true, user: { username: data.user.username, playtimeSecs: data.user.playtimeSecs } };
      } catch {
        return { ok: false, message: 'Cannot reach the café server. Try again.' };
      }
    },
    async logout() {
      if (!token) return;
      const current = token;
      token = undefined;
      try {
        await post('/auth/logout', {}, { Authorization: 'Bearer ' + current });
      } catch {
        console.warn('Server logout could not be confirmed.');
      }
    },
  };
}
