#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.
/* global process, console, Buffer */

/**
 * @file Writes each `--color-*` token's light and dark value in the theme the
 * docsite's token pages show (the neutral theme over Core's defaults), which
 * a doc's `{@swatch}` tag reads, so the CLI needs no theme code to render it.
 * colorjs.io parses each color and converts it between spaces; this script
 * follows `light-dark()` and `var()`, mixes `color-mix()`, then clips and
 * rounds. `--check` compares.
 * @input packages/core/src/theme/tokenDefaults.ts, the border defaults in
 *   packages/core/src/theme/tokens.stylex.ts, and
 *   packages/themes/neutral/src/neutralTheme.ts
 * @output packages/cli/foundation/doc-compiler/swatch-colors.generated.mjs
 * @position Install (prepare) and CLI pack step. The table is never committed.
 */

import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import Color from 'colorjs.io';
import {format, resolveConfig} from 'prettier';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT =
  'packages/cli/foundation/doc-compiler/swatch-colors.generated.mjs';

/**
 * StyleX runs only in a build; the token sources call it at module scope.
 * This stand-in returns each name as a `var()`, which no value here uses.
 */
const STYLEX_SHIM = `
const vars = () => new Proxy({}, {get: (_, key) => typeof key === 'string' ? 'var(' + key + ')' : undefined});
const passthrough = value => value;
const stylex = {
  defineVars: vars, defineConsts: passthrough, createTheme: () => ({}), create: passthrough,
  props: () => ({}), keyframes: () => 'keyframes', firstThatWorks: (...values) => values[0],
  types: new Proxy({}, {get: () => passthrough}), defineMarker: () => ({}), defaultMarker: () => ({}),
  positionTry: () => 'position-try', when: new Proxy({}, {get: () => () => ':when'}),
  viewTransitionClass: () => 'view-transition', env: {},
};
export default stylex;
export const {defineVars, defineConsts, createTheme, create, props, keyframes, firstThatWorks, types, defineMarker, defaultMarker, positionTry, when, viewTransitionClass, env} = stylex;
`;

/**
 * Every token's authored value, as the docsite's token pages merge them:
 * Core's defaults, the border defaults, then the neutral theme's own tokens.
 * @returns {Promise<Record<string, unknown>>}
 */
async function themeTokens() {
  const entry = [
    `import {tokenDefaults} from ${JSON.stringify(path.join(ROOT, 'packages/core/src/theme/tokenDefaults.ts'))};`,
    `import {borderDefaults} from ${JSON.stringify(path.join(ROOT, 'packages/core/src/theme/tokens.stylex.ts'))};`,
    `import {neutralTheme} from ${JSON.stringify(path.join(ROOT, 'packages/themes/neutral/src/neutralTheme.ts'))};`,
    'export const tokens = {...tokenDefaults, ...borderDefaults, ...(neutralTheme.__inputTokens ?? neutralTheme.tokens)};',
  ].join('\n');
  const result = await build({
    stdin: {contents: entry, resolveDir: ROOT, loader: 'ts'},
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    plugins: [
      {
        // The theme imports Core by its package name; read Core's source, so
        // the table never depends on a build.
        name: 'core-source',
        setup(context) {
          context.onResolve({filter: /^@astryxdesign\/core\/(.+)$/}, args => {
            const sub = args.path.slice('@astryxdesign/core/'.length);
            const base = path.join(ROOT, 'packages/core/src', sub);
            const file = [
              path.join(base, 'index.ts'),
              `${base}.ts`,
              `${base}.tsx`,
            ].find(candidate => fs.existsSync(candidate));
            return file ? {path: file} : undefined;
          });
        },
      },
      {
        name: 'stylex-shim',
        setup(context) {
          context.onResolve({filter: /^@stylexjs\/stylex$/}, () => ({
            path: 'stylex-shim',
            namespace: 'stylex-shim',
          }));
          context.onLoad({filter: /.*/, namespace: 'stylex-shim'}, () => ({
            contents: STYLEX_SHIM,
            loader: 'js',
          }));
        },
      },
    ],
  });
  const source = Buffer.from(result.outputFiles[0].text).toString('base64');
  const module = await import(`data:text/javascript;base64,${source}`);
  return module.tokens;
}

// ---------------------------------------------------------------------------
// Color resolution
// ---------------------------------------------------------------------------

/** @typedef {{r: number, g: number, b: number, a: number}} Rgba channels 0–1 */

/**
 * The value a token authors for one mode: a `[light, dark]` pair's side, or
 * a `light-dark(light, dark)` string's side, else the value itself.
 * @param {unknown} value
 * @param {'light' | 'dark'} mode
 * @returns {string}
 */
export function sideFor(value, mode) {
  if (Array.isArray(value)) return String(value[mode === 'dark' ? 1 : 0]);
  const text = String(value).trim();
  const inner = callArgs(text, 'light-dark');
  if (inner != null && inner.length === 2) {
    return inner[mode === 'dark' ? 1 : 0];
  }
  return text;
}

/**
 * The comma-separated arguments of `name(...)` when `text` is exactly that
 * call, split at top-level commas; otherwise null.
 * @param {string} text
 * @param {string} name
 * @returns {string[] | null}
 */
function callArgs(text, name) {
  // CSS function names match without case.
  if (!text.toLowerCase().startsWith(`${name}(`) || !text.endsWith(')')) {
    return null;
  }
  const body = text.slice(name.length + 1, -1);
  /** @type {string[]} */
  const args = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      args.push(body.slice(start, i).trim());
      start = i + 1;
    }
    if (depth < 0) return null;
  }
  if (depth !== 0) return null;
  args.push(body.slice(start).trim());
  return args;
}

/**
 * Resolve one mode's value of a token to sRGB channels, which may fall
 * outside the sRGB gamut, or say why it does not resolve to one color.
 * @param {string} name
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 * @param {string[]} [trail] the tokens a `var()` chain has passed through
 * @returns {Rgba | {problem: string}}
 */
export function resolveColor(name, mode, tokens, trail = []) {
  const color = resolveToken(name, mode, tokens, trail);
  if ('problem' in color) return color;
  // A missing component (`none`) counts as 0 when converting, as CSS says.
  const [r, g, b, a] = [...color.to('srgb').coords, color.alpha].map(value =>
    value == null ? 0 : Number(value),
  );
  if (![r, g, b, a].every(Number.isFinite)) {
    return {problem: `the value of ${name} does not compute to a finite color`};
  }
  return {r, g, b, a};
}

/**
 * @param {string} name
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 * @param {string[]} trail
 * @returns {Color | {problem: string}}
 */
function resolveToken(name, mode, tokens, trail) {
  if (trail.includes(name)) {
    return {problem: `a cycle of references: ${[...trail, name].join(' → ')}`};
  }
  if (!(name in tokens)) {
    return {
      problem:
        trail.length === 0
          ? 'no such token'
          : `refers to ${name}, which is not defined`,
    };
  }
  return resolveValue(sideFor(tokens[name], mode), mode, tokens, [
    ...trail,
    name,
  ]);
}

/**
 * The color-mix() interpolation spaces CSS Color Level 5 defines (with
 * `display-p3-linear` from Level 4), each with the library's name for it.
 * The polar ones take a hue interpolation method.
 */
const MIX_SPACES = new Map([
  ['srgb', 'srgb'],
  ['srgb-linear', 'srgb-linear'],
  ['display-p3', 'p3'],
  ['display-p3-linear', 'p3-linear'],
  ['a98-rgb', 'a98rgb'],
  ['prophoto-rgb', 'prophoto'],
  ['rec2020', 'rec2020'],
  ['lab', 'lab'],
  ['oklab', 'oklab'],
  ['xyz', 'xyz-d65'],
  ['xyz-d50', 'xyz-d50'],
  ['xyz-d65', 'xyz-d65'],
  ['hsl', 'hsl'],
  ['hwb', 'hwb'],
  ['lch', 'lch'],
  ['oklch', 'oklch'],
]);
const POLAR = new Set(['hsl', 'hwb', 'lch', 'oklch']);

/**
 * The ranges CSS Color Level 4 clamps an authored component to when it
 * parses a color, by the library's space name (`rgb` for the rgb() and
 * rgba() functions) and component index. The
 * library keeps an authored value as written, so the table applies them.
 * @type {Record<string, Array<[number, number, number]>>}
 */
const PARSE_CLAMPS = {
  rgb: [
    [0, 0, 1],
    [1, 0, 1],
    [2, 0, 1],
  ],
  hsl: [
    [1, 0, 100],
    [2, 0, 100],
  ],
  hwb: [
    [1, 0, 100],
    [2, 0, 100],
  ],
  lab: [[0, 0, 100]],
  lch: [
    [0, 0, 100],
    [1, 0, Infinity],
  ],
  oklab: [[0, 0, 1]],
  oklch: [
    [0, 0, 1],
    [1, 0, Infinity],
  ],
};

/**
 * @param {string} text
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 * @param {string[]} trail
 * @returns {Color | {problem: string}}
 */
function resolveValue(text, mode, tokens, trail) {
  const value = text.trim();
  const side = callArgs(value, 'light-dark');
  if (side && side.length === 2) {
    return resolveValue(side[mode === 'dark' ? 1 : 0], mode, tokens, trail);
  }
  const ref = callArgs(value, 'var');
  if (ref && /^--[a-z0-9-]+$/.test(ref[0])) {
    if (!(ref[0] in tokens) && ref.length > 1) {
      return resolveValue(ref.slice(1).join(','), mode, tokens, trail);
    }
    return resolveToken(ref[0], mode, tokens, trail);
  }
  const mix = callArgs(value, 'color-mix');
  if (mix) return colorMix(mix, mode, tokens, trail);
  if (/\bvar\(/i.test(value)) {
    const substituted = substituteVars(value, mode, tokens, trail);
    if (typeof substituted !== 'string') return substituted;
    if (substituted === value) {
      return {problem: `"${value}" has a var() this table cannot read`};
    }
    return resolveValue(substituted, mode, tokens, trail);
  }
  if (/^[a-z-]+\(\s*from\s/i.test(value)) {
    // colorjs.io does not read CSS relative color syntax yet.
    return {
      problem: `"${value}" uses relative color syntax, which the swatch resolver does not support`,
    };
  }
  let color;
  try {
    color = new Color(value);
  } catch {
    return {problem: `"${value}" is not a color this table can resolve`};
  }
  // rgb() and rgba() clamp each channel to 0–255 as they parse; color(srgb …)
  // keeps a value outside the gamut.
  const clamps = /^rgba?\(/i.test(value)
    ? PARSE_CLAMPS.rgb
    : (PARSE_CLAMPS[color.space.id] ?? []);
  for (const [index, low, high] of clamps) {
    const component = color.coords[index];
    if (component != null && !Number.isNaN(component)) {
      color.coords[index] = Math.min(high, Math.max(low, component));
    }
  }
  return color;
}

/**
 * Text with each `var()` inside it replaced by the referenced token's value
 * in the mode, as CSS substitutes a custom property before it parses the
 * value; a fallback stands in for a token the theme does not define.
 * @param {string} text
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 * @param {string[]} trail
 * @returns {string | {problem: string}}
 */
function substituteVars(text, mode, tokens, trail) {
  let out = '';
  let at = 0;
  for (;;) {
    const start = text.toLowerCase().indexOf('var(', at);
    if (start < 0) return out + text.slice(at);
    let depth = 0;
    let end = start + 3;
    for (; end < text.length; end++) {
      if (text[end] === '(') depth++;
      else if (text[end] === ')' && --depth === 0) break;
    }
    const args = callArgs(text.slice(start, end + 1), 'var');
    if (!args || !/^--[a-z0-9-]+$/.test(args[0])) {
      return {problem: `"${text}" has a var() this table cannot read`};
    }
    const [name, ...fallback] = args;
    /** @type {string | {problem: string}} */
    let replacement;
    if (trail.includes(name)) {
      return {
        problem: `a cycle of references: ${[...trail, name].join(' → ')}`,
      };
    } else if (name in tokens) {
      replacement = substituteVars(sideFor(tokens[name], mode), mode, tokens, [
        ...trail,
        name,
      ]);
    } else if (fallback.length > 0) {
      replacement = fallback.join(',');
    } else {
      return {problem: `refers to ${name}, which is not defined`};
    }
    if (typeof replacement !== 'string') return replacement;
    out += text.slice(at, start) + replacement;
    at = end + 1;
  }
}

/** A CSS `<number>`: an optional sign, digits, a fraction, an exponent. */
const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i;

/**
 * One `color-mix()` argument: a color and an optional percentage, before or
 * after it; null when the argument is empty or its percentage is not a CSS
 * number.
 * @param {string} arg
 * @returns {{color: string, percent: number | null} | null}
 */
function mixArg(arg) {
  const text = arg.trim();
  const after = /^(.*\S)\s+(\S*)%$/s.exec(text);
  const before = after ? null : /^(\S*)%\s+(.*)$/s.exec(text);
  const [number, color] = after
    ? [after[2], after[1]]
    : before
      ? [before[1], before[2]]
      : [null, text];
  if (number === null) return text === '' ? null : {color, percent: null};
  if (!CSS_NUMBER.test(number)) return null;
  return {color: color.trim(), percent: Number(number)};
}

/**
 * `color-mix()`, as CSS Color Level 5 defines it: an optional interpolation
 * space (OKLab when it is left out) and hue method, two colors, and their
 * percentages. The percentages normalize to a sum of 100, the colors mix
 * premultiplied by their alpha in that space, and a sum under 100 scales the
 * result's alpha.
 * @param {string[]} args
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 * @param {string[]} trail
 * @returns {Color | {problem: string}}
 */
function colorMix(args, mode, tokens, trail) {
  const invalid = {problem: `"color-mix(${args.join(', ')})" is not valid CSS`};
  let rest = args;
  let space = 'oklab';
  let hue = 'shorter';
  const method =
    /^in\s+([a-z0-9-]+)(?:\s+(shorter|longer|increasing|decreasing)\s+hue)?$/i.exec(
      args[0] ?? '',
    );
  if (method) {
    const name = method[1].toLowerCase();
    const id = MIX_SPACES.get(name);
    if (!id || (method[2] && !POLAR.has(name))) return invalid;
    space = id;
    hue = method[2]?.toLowerCase() ?? 'shorter';
    rest = args.slice(1);
  }
  if (rest.length !== 2) return invalid;
  const one = mixArg(rest[0]);
  const two = mixArg(rest[1]);
  if (!one || !two) return invalid;
  const outside = (/** @type {number | null} */ p) =>
    p !== null && (p < 0 || p > 100);
  if (outside(one.percent) || outside(two.percent)) return invalid;
  let p1 = one.percent;
  let p2 = two.percent;
  if (p1 == null && p2 == null) p1 = p2 = 50;
  else if (p1 == null) p1 = 100 - /** @type {number} */ (p2);
  else if (p2 == null) p2 = 100 - p1;
  const sum = /** @type {number} */ (p1) + /** @type {number} */ (p2);
  if (sum <= 0) return invalid;
  const c1 = resolveValue(one.color, mode, tokens, trail);
  if ('problem' in c1) return c1;
  const c2 = resolveValue(two.color, mode, tokens, trail);
  if ('problem' in c2) return c2;
  const mixed = interpolate(
    c1,
    c2,
    /** @type {number} */ (p1) / sum,
    /** @type {number} */ (p2) / sum,
    space,
    hue,
  );
  if (sum < 100 && mixed.alpha != null) {
    mixed.alpha = Number(mixed.alpha) * (sum / 100);
  }
  return mixed;
}

/**
 * A component's value, or null when it is missing (`none`, or a powerless
 * hue the library leaves empty).
 * @param {unknown} value
 * @returns {number | null}
 */
function present(value) {
  return value == null || Number.isNaN(value) ? null : Number(value);
}

/**
 * Two colors interpolated in a space, as CSS Color Level 4 interpolates:
 * each converted to the space with no gamut mapping (the result is clipped
 * to sRGB only at the end), a component missing in one color taking the
 * other's, the hue adjusted by the hue method, and the other components
 * premultiplied by alpha. The library converts; this function mixes,
 * because the library's own mix maps each color into the gamut first.
 * @param {Color} c1
 * @param {Color} c2
 * @param {number} w1 the first color's weight
 * @param {number} w2 the second color's weight
 * @param {string} space the library's id for the interpolation space
 * @param {string} hueMethod
 * @returns {Color}
 */
function interpolate(c1, c2, w1, w2, space, hueMethod) {
  const into = (/** @type {Color} */ color) =>
    color.space.id === space ? color : color.to(space);
  const a = into(c1);
  const b = into(c2);
  const kinds = Object.values(a.space.coords).map(
    (/** @type {any} */ coord) => coord.type,
  );
  // An alpha missing in both colors stays missing, and nothing is
  // premultiplied; one missing alpha takes the other's.
  const alpha1 = present(a.alpha) ?? present(b.alpha);
  const alpha2 = present(b.alpha) ?? alpha1;
  const alpha =
    alpha1 === null ? null : alpha1 * w1 + /** @type {number} */ (alpha2) * w2;
  const coords = kinds.map((kind, index) => {
    let x = present(a.coords[index]);
    let y = present(b.coords[index]);
    if (x === null && y === null) return null;
    x ??= y;
    y ??= x;
    let first = /** @type {number} */ (x);
    let second = /** @type {number} */ (y);
    if (kind === 'angle') {
      first = ((first % 360) + 360) % 360;
      second = ((second % 360) + 360) % 360;
      const delta = second - first;
      if (hueMethod === 'shorter') {
        if (delta > 180) first += 360;
        else if (delta < -180) second += 360;
      } else if (hueMethod === 'longer') {
        if (delta > 0 && delta < 180) first += 360;
        else if (delta > -180 && delta <= 0) second += 360;
      } else if (hueMethod === 'increasing') {
        if (second < first) second += 360;
      } else if (first < second) {
        first += 360;
      }
      return (first * w1 + second * w2) % 360;
    }
    if (alpha === null) return first * w1 + second * w2;
    const mixed =
      first * /** @type {number} */ (alpha1) * w1 +
      second * /** @type {number} */ (alpha2) * w2;
    return alpha === 0 ? mixed : mixed / alpha;
  });
  return new Color(space, /** @type {any} */ (coords), alpha);
}

/**
 * Channels as the value a reader sees: each channel and the alpha clipped to
 * 0–1, rounded to the nearest of 256 steps (halves up), in capitals, with the
 * alpha only when it is not opaque.
 * @param {Rgba} color
 * @returns {string}
 */
export function formatColor(color) {
  const byte = (/** @type {number} */ value) =>
    Math.floor(Math.min(1, Math.max(0, value)) * 255 + 0.5);
  const hex = (/** @type {number} */ value) =>
    byte(value).toString(16).padStart(2, '0').toUpperCase();
  const rgb = `#${hex(color.r)}${hex(color.g)}${hex(color.b)}`;
  return byte(color.a) === 255 ? rgb : `${rgb}${hex(color.a)}`;
}

/**
 * The table: each color token's light and dark value, null in a mode where it
 * does not resolve, and the reason for each such mode.
 * @param {Record<string, unknown>} tokens
 * @returns {{colors: Record<string, [string | null, string | null]>, problems: Record<string, {light?: string, dark?: string}>}}
 */
export function swatchTable(tokens) {
  /** @type {Record<string, [string | null, string | null]>} */
  const colors = {};
  /** @type {Record<string, {light?: string, dark?: string}>} */
  const problems = {};
  for (const name of Object.keys(tokens)
    .filter(key => key.startsWith('--color-'))
    .sort()) {
    /** @type {[string | null, string | null]} */
    const pair = [null, null];
    for (const [side, mode] of /** @type {const} */ ([
      [0, 'light'],
      [1, 'dark'],
    ])) {
      const color = resolveColor(name, mode, tokens);
      if ('problem' in color) {
        (problems[name] ??= {})[mode] = color.problem;
      } else {
        pair[side] = formatColor(color);
      }
    }
    if (pair[0] !== null || pair[1] !== null) colors[name] = pair;
  }
  return {colors, problems};
}

/**
 * @param {ReturnType<typeof swatchTable>} table
 * @returns {string}
 */
function renderModule(table) {
  return `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by scripts/generate-swatch-colors.mjs from Core's token defaults
// and the neutral theme. Do not edit; run \`pnpm generate:swatch-colors\`.

/**
 * @file Each color token's value in light and in dark mode in the theme the
 * docsite's token pages show, which a doc's swatch tag reads.
 */

/**
 * Null in a mode where the token does not resolve to one color.
 * @type {Readonly<Record<string, readonly [light: string | null, dark: string | null]>>}
 */
export const SWATCH_COLORS = ${JSON.stringify(table.colors, null, 2)};

/**
 * Each mode in which a color token does not resolve to one color, with the
 * reason.
 * @type {Readonly<Record<string, Readonly<{light?: string, dark?: string}>>>}
 */
export const SWATCH_COLOR_PROBLEMS = ${JSON.stringify(table.problems, null, 2)};
`;
}

async function main() {
  const check = process.argv.slice(2).includes('--check');
  const table = swatchTable(await themeTokens());
  const file = path.join(ROOT, OUTPUT);
  const source = await format(renderModule(table), {
    ...(await resolveConfig(file)),
    filepath: file,
  });
  const count = Object.keys(table.colors).length;
  const unresolved = Object.keys(table.problems).length;
  if (check) {
    const committed = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (committed !== source) {
      console.error(
        `${OUTPUT} is out of date with the token defaults and the neutral theme: run \`pnpm generate:swatch-colors\`.`,
      );
      process.exitCode = 1;
      return;
    }
    console.log(
      `Swatch colors are in sync (${count} color tokens, ${unresolved} with a mode that does not resolve).`,
    );
    return;
  }
  fs.writeFileSync(file, source);
  console.log(`Wrote ${OUTPUT} (${count} color tokens).`);
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
