// `npm start` (R2.7, R16.8): the built app as Render runs it, one process on PORT or 8000.
import { spawn } from 'node:child_process';

const port = process.env.PORT || '8000';

const child = spawn(
  'uv',
  ['run', 'uvicorn', '--factory', 'backend.app.main:create_app', '--host', '0.0.0.0', '--port', port],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);
child.on('exit', (code) => process.exit(code ?? 0));
