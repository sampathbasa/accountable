// `npm run dev:test` (R2.6): the app in test mode, so you can sign in as test@example.com or
// alex@example.com (password test-password) with no Supabase. It uses the local SQLite file and
// never reads .env. The variables are set here because Windows shells can't set them inline.
import { spawn } from 'node:child_process';

const env = {
  ...process.env,
  ACCOUNTABLE_TEST_AUTH: '1',
  ACCOUNTABLE_DB: 'data/accountable.db',
  TEAM_TIMEZONE: 'Europe/London',
};

const backend =
  'uv run uvicorn --factory backend.app.main:create_app --port 8000 --reload --reload-dir backend';
const frontend = 'npm run dev -w frontend';

const child = spawn(`npx concurrently -k -n api,web -c auto "${backend}" "${frontend}"`, {
  env,
  stdio: 'inherit',
  shell: true,
});
child.on('exit', (code) => process.exit(code ?? 0));
