// Run by `npm install` (postinstall). Stops with a clear message if uv isn't on the PATH.
import { spawnSync } from 'node:child_process';

const result = spawnSync('uv', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });

if (result.error || result.status !== 0) {
  console.error(
    [
      '',
      'Accountable needs uv to run its Python backend, and uv was not found on your PATH.',
      'Install it from https://docs.astral.sh/uv/getting-started/installation/',
      'then open a new terminal and run `npm install` again.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

console.log(`Found ${result.stdout.trim()}`);
