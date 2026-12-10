// `npm run check` and `npm run check:quick` (with --quick, no end-to-end tests).
// Runs every check, even after one fails, then lists the results and fails if any failed.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const quick = process.argv.includes('--quick');
const onWindows = process.platform === 'win32';

const CHECKS = [
  { name: 'gitleaks', run: gitleaks },
  { name: 'Prettier (frontend)', run: () => sh('npx prettier --check . --log-level warn', 'frontend') },
  { name: 'ESLint (frontend)', run: () => sh('npx eslint . --max-warnings 0', 'frontend') },
  { name: 'tsc (frontend)', run: () => sh('npm run typecheck -w frontend') },
  { name: 'ruff format (backend)', run: () => sh('uv run ruff format --check') },
  { name: 'ruff check (backend)', run: () => sh('uv run ruff check') },
  { name: 'ty (backend)', run: () => sh('uv run ty check') },
  { name: 'Unit tests and coverage (frontend)', run: () => sh('npm run test:frontend') },
  { name: 'Tests and coverage (backend)', run: () => sh('npm run test:backend') },
  ...(quick ? [] : [{ name: 'End-to-end tests', run: () => sh('npm run test:e2e') }]),
];

function sh(command, cwd = '.') {
  const result = spawnSync(command, { cwd, stdio: 'inherit', shell: true });
  return result.status === 0;
}

function output(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', shell: onWindows });
  return result.status === 0 ? result.stdout : null;
}

/**
 * Every commit on every branch, then the files not yet committed: changed or new, and not
 * ignored by git. Ignored files, such as .env, are never scanned.
 */
function gitleaks() {
  if (output('gitleaks', ['version']) === null) {
    console.error(
      'gitleaks was not found on your PATH. Install it from https://github.com/gitleaks/gitleaks#installing\n' +
        '(Windows: winget install Gitleaks.Gitleaks; Mac: brew install gitleaks), then open a new terminal.',
    );
    return false;
  }
  const flags = '--no-banner --redact --log-level warn';
  let ok = sh(`gitleaks git ${flags} --log-opts=--all`);

  const listed = [
    output('git', ['ls-files', '--modified', '--others', '--exclude-standard']),
    output('git', ['diff', '--cached', '--name-only']),
  ];
  const uncommitted = [...new Set(listed.join('\n').split('\n').filter(Boolean))].filter((file) =>
    existsSync(file),
  );
  // One scan of a copy is much quicker than one gitleaks run per file.
  const copy = mkdtempSync(path.join(tmpdir(), 'gitleaks-'));
  try {
    for (const file of uncommitted) cpSync(file, path.join(copy, file));
    console.log(`Scanning ${uncommitted.length} uncommitted files, copied to ${copy}`);
    ok = sh(`gitleaks dir ${flags} "${copy}"`) && ok;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
  if (ok) console.log('gitleaks: no leaks in the history or in the uncommitted files');
  return ok;
}

const results = [];
for (const check of CHECKS) {
  console.log(`\n=== ${check.name} ===`);
  const started = Date.now();
  const passed = check.run();
  results.push({ ...check, passed, seconds: Math.round((Date.now() - started) / 1000) });
}

console.log(`\n=== npm run ${quick ? 'check:quick' : 'check'} ===`);
for (const { name, passed, seconds } of results) {
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name} (${seconds} s)`);
}
const failed = results.filter((r) => !r.passed).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed.` : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
