import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

// Every color lives in styles/tokens.css, so each mode is defined in one place.
const SRC = path.resolve(__dirname, '..');
const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(css|tsx?)$/.test(entry.name) ? [full] : [];
  });
}

function isExempt(file: string): boolean {
  return file.endsWith(path.join('styles', 'tokens.css')) || /\.test\.tsx?$/.test(file);
}

function colorLiterals(file: string): string[] {
  return readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) =>
      [...line.matchAll(COLOR)].map((m) => `${path.relative(SRC, file)}:${i + 1}: ${m[0]}`),
    );
}

describe('color values', () => {
  it('appear only in tokens.css', () => {
    const found = sourceFiles(SRC)
      .filter((file) => !isExempt(file))
      .flatMap(colorLiterals);
    expect(found).toEqual([]);
  });
});
