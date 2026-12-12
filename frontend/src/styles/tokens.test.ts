import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { STAGES } from '../lib/stages';

// Contrast of every text color pair in docs/spec.md section 2.1, in both modes (R13.6).

type Tokens = Record<string, string>;
interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const css = readFileSync(path.resolve(__dirname, 'tokens.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

function blocks(): { selector: string; tokens: Tokens }[] {
  return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector, body]) => ({
    selector: selector.trim(),
    tokens: Object.fromEntries(
      [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        value.trim(),
      ]),
    ),
  }));
}

const [shared, light, dark] = blocks();

function resolve(mode: Tokens, name: string): string {
  const value = mode[name] ?? shared.tokens[name];
  if (value === undefined) throw new Error(`${name} isn't defined`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference ? resolve(mode, reference[1]) : value;
}

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d) : hex[1].match(/../g)!;
    const [r, g, b] = digits.map((d) => parseInt(d, 16));
    return { r, g, b, a: 1 };
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (rgba) {
    const [r, g, b, a = 1] = rgba[1].split(',').map(Number);
    return { r, g, b, a };
  }
  throw new Error(`Not a color: ${value}`);
}

/** A semi-transparent color as it looks over an opaque one. */
function over(top: Rgba, below: Rgba): Rgba {
  const mix = (t: number, b: number) => t * top.a + b * (1 - top.a);
  return { r: mix(top.r, below.r), g: mix(top.g, below.g), b: mix(top.b, below.b), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

interface Pair {
  text: string;
  background: string;
}

const SURFACES = ['--page', '--panel'];
const SHADES = ['sea-green', 'marigold', 'coral', 'cerulean', 'raspberry'];

/** Text on a background; a background that isn't opaque is checked over each surface. */
const PAIRS: Pair[] = [
  ...['--text', '--text-secondary', '--link', '--danger-text', '--late-text'].flatMap((text) =>
    SURFACES.map((background) => ({ text, background })),
  ),
  ...SHADES.flatMap((shade) =>
    SURFACES.map((background) => ({ text: `--${shade}-text`, background })),
  ),
  { text: '--text', background: '--hover' },
  { text: '--text', background: '--column-bg' },
  { text: '--late-text', background: '--late-bg' },
  { text: '--button-primary-text', background: '--button-primary-bg' },
  { text: '--button-primary-text', background: '--button-primary-hover' },
  { text: '--button-secondary-text', background: '--button-secondary-bg' },
  { text: '--button-secondary-text', background: '--button-secondary-hover' },
  { text: '--on-danger', background: '--danger' },
  { text: '--on-danger', background: '--danger-hover' },
  { text: '--tab-active-text', background: '--tab-active-bg' },
  { text: '--toast-text', background: '--toast-bg' },
  { text: '--toast-error-text', background: '--toast-error-bg' },
  { text: '--midnight', background: '--sea-green' },
  { text: '--avatar-text', background: '--avatar-bg' },
  ...STAGES.flatMap((stage) => [
    { text: `--stage-${stage}-solid-text`, background: `--stage-${stage}-solid` },
    { text: `--stage-${stage}-badge-text`, background: `--stage-${stage}-badge` },
  ]),
];

function contrasts(mode: Tokens): { pair: string; ratio: number }[] {
  return PAIRS.flatMap(({ text, background }) => {
    const color = parseColor(resolve(mode, background));
    const surfaces = color.a < 1 ? SURFACES : [null];
    return surfaces.map((surface) => {
      const ground = surface ? over(color, parseColor(resolve(mode, surface))) : color;
      const ink = over(parseColor(resolve(mode, text)), ground);
      const pair = `${text} on ${background}${surface ? ` over ${surface}` : ''}`;
      return { pair, ratio: ratio(ink, ground) };
    });
  });
}

const below = (results: { pair: string; ratio: number }[]) =>
  results.filter((r) => r.ratio < 4.5).map((r) => r.pair);

/**
 * Light mode fell short of 4.5:1 here before dark mode was added. R13.7 keeps light mode as it
 * was, so these are listed rather than fixed, and any new shortfall still fails the test.
 */
const LIGHT_SHORTFALLS = [
  '--text-secondary on --page', // 4.09:1
  '--text-secondary on --panel', // 4.28:1
  '--late-text on --late-bg over --page', // 3.94:1
  '--late-text on --late-bg over --panel', // 4.34:1
  ...['new', 'qualified', 'proposal', 'negotiation'].flatMap((stage) =>
    SURFACES.map(
      (surface) => `--stage-${stage}-badge-text on --stage-${stage}-badge over ${surface}`,
    ),
  ), // 3.82:1 to 4.42:1
];

describe('tokens.css', () => {
  it('has a shared block, then the light block, then the dark block', () => {
    expect([shared.selector, light.selector, dark.selector]).toEqual([
      ':root',
      ':root',
      ":root[data-mode='dark']",
    ]);
  });

  it('names the same tokens in light and dark mode', () => {
    expect(Object.keys(dark.tokens).sort()).toEqual(Object.keys(light.tokens).sort());
  });

  it('keeps text at 4.5:1 or more in light mode, apart from the shortfalls it already had', () => {
    expect(below(contrasts(light.tokens))).toEqual(LIGHT_SHORTFALLS);
  });

  it('keeps text at 4.5:1 or more in dark mode', () => {
    expect(below(contrasts(dark.tokens))).toEqual([]);
  });

  it("keeps light mode's colors as they were before dark mode (R13.7)", () => {
    const before: Tokens = {
      '--page': '#f0f4f5',
      '--panel': '#ffffff',
      '--text': '#073b4c',
      '--text-secondary': 'rgba(7, 59, 76, 0.65)',
      '--link': '#0e789a',
      '--focus': '#0e789a',
      '--danger': '#c63a5c',
      '--late-text': '#c63a5c',
      '--late-bg': 'rgba(239, 71, 111, 0.12)',
      '--button-primary-bg': '#073b4c',
      '--button-secondary-bg': '#ffffff',
      '--tab-active-bg': '#073b4c',
      '--field-bg': '#ffffff',
      '--field-border': 'rgba(7, 59, 76, 0.18)',
      '--backdrop': 'rgba(7, 59, 76, 0.35)',
      '--toast-bg': '#073b4c',
      '--column-bg': 'rgba(255, 255, 255, 0.7)',
      '--drop-outline': 'rgba(7, 59, 76, 0.25)',
      '--shadow-panel': '0 1px 3px rgba(7, 59, 76, 0.08)',
      '--shadow-lift': '0 12px 28px rgba(7, 59, 76, 0.18)',
      '--sea-green-text': '#037e5e',
      '--marigold-text': '#8c6a25',
      '--coral-text': '#a35c46',
      '--cerulean-text': '#0e789a',
      '--raspberry-text': '#c63a5c',
      '--stage-won-solid': '#073b4c',
      '--stage-lost-solid': '#9db0b6',
    };
    const now = Object.fromEntries(Object.keys(before).map((name) => [name, light.tokens[name]]));
    expect(now).toEqual(before);
  });
});
