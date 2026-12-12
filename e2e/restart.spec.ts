import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import path from 'node:path';

import { expect, signInAs, TEST_USER, test } from './fixtures';

const PORT = 8002;
const DB = path.resolve('data/e2e-restart.db');
const PYTHON = process.platform === 'win32' ? path.resolve('.venv/Scripts/python.exe') : path.resolve('.venv/bin/python');
const ORIGIN = `http://127.0.0.1:${PORT}`;
const BASE = `${ORIGIN}/api`;

/** The virtualenv's Python directly, not `uv run`, so stopping it stops the server. */
function start(): ChildProcess {
  return spawn(PYTHON, ['-m', 'uvicorn', '--factory', 'backend.app.main:create_app', '--port', String(PORT), '--log-level', 'warning'], {
    env: { ...process.env, ACCOUNTABLE_DB: DB, ACCOUNTABLE_TEST_AUTH: '1', TEAM_TIMEZONE: 'Europe/London' },
    stdio: 'ignore',
  });
}

function stop(server: ChildProcess) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']);
  else server.kill('SIGTERM');
}

async function waitUntilUp() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('The backend did not start');
}

async function waitUntilDown() {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${BASE}/health`);
    } catch {
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('The backend did not stop');
}

/** The signing key is made when the backend starts, so a token has to come from the running one. */
async function authorization() {
  const { access_token } = await signInAs(TEST_USER, ORIGIN);
  return { Authorization: `Bearer ${access_token}` };
}

test('a record added before a restart is still there after it', async () => {
  let server = start();
  try {
    await waitUntilUp();
    const r = await fetch(`${BASE}/organizations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authorization()) },
      body: JSON.stringify({ name: 'Survives Restart Ltd' }),
    });
    expect(r.status).toBe(201);
    const { id } = await r.json();

    stop(server);
    await waitUntilDown();
    server = start();
    await waitUntilUp();

    const again = await fetch(`${BASE}/organizations/${id}`, { headers: await authorization() });
    expect(again.status).toBe(200);
    expect((await again.json()).name).toBe('Survives Restart Ltd');
  } finally {
    stop(server);
  }
});
