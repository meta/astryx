#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The vector icon table for React Native (the icons follow-up after the first release: vector glyphs instead of PNG
// masks). Reads every theme's icon SVG sources (scripts/theme/icon-sources.mjs: Neutral's pinned Lucide SVGs, each
// published theme's icon registry rendered with lucide-react, the library's addition names) and writes path data:
//   node scripts/theme/generate-icon-paths.mjs           write src/icons/generated/iconPaths.ts (+ notices)
//   node scripts/theme/generate-icon-paths.mjs --check   write nothing; fail when a file differs
//   node scripts/theme/generate-icon-paths.mjs --report  also measure the table (source bytes, Hermes bytecode) against the PNG masks
//   node scripts/theme/generate-icon-paths.mjs --glyph < icon.svg   one SVG → its glyph as JSON (the conversion's test seam)
//
// The table is data only: importing it (or the package root) evaluates no asset and no `require` — a consumer's Jest or
// plain Node loads it as is.
//
// Each glyph is the SVG's drawing elements (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`) as the
// platform's compact path form (src/Vector/internal/path.ts: `0 x y` move, `1 x y` line, `2 … ` cubic, `3 …` quadratic,
// `4` close; arcs become cubics), each shape with the paint it asks for — `stroke` (the icon colour) and/or `fill` (the
// icon colour; Lucide's `fill="none"` is no fill) — and the stroke's width, cap and join where they differ from Lucide's
// defaults (2, round, round). Coordinates are in the 24-unit viewBox and rounded to 3 decimals. The renderer (the
// `Icon` component, a later lane) turns a glyph into a `VectorScene` with the theme tint substituted for the paints.
//
// One base table (`ICON_GLYPHS`: Neutral's set, every BUILTIN_ICON_NAMES name) plus per-theme overrides
// (`THEME_ICON_GLYPHS[theme][name]`): only the glyphs whose shapes differ from the base. Deterministic: names and keys
// sorted, numbers rounded, no timestamps; `--check` fails on any drift (part of `npm run check:generated`). The licence
// notices travel beside the table (src/icons/generated/LICENSE.lucide-react, LICENSE.astryx).
// Build time only: lucide-react, react-dom and the theme packages are devDependencies of the example app; the path
// parser is the library's own TypeScript, transpiled here with the app's TypeScript.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {ICON_ADDITIONS} from './icon-additions.mjs';
import {ADDITION_NAMES, collectThemeSvgs} from './icon-sources.mjs';
import {docAppFolder} from '../docApp.mjs';
import {formatSources} from '../prettier.mjs';
import {sameGenerated} from '../same-code.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '../..');
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '../..');
// The build-time packages are the example app's devDependencies; without an example app, the package's own.
// The example app when the repository has one; otherwise this package (its own development dependencies).
const APP_ROOT = docAppFolder(REPO_ROOT) ? path.join(REPO_ROOT, docAppFolder(REPO_ROOT)) : PACKAGE_ROOT;
export const OUTPUT_DIR = path.join(PACKAGE_ROOT, 'src/icons/generated');
export const TABLE_FILE = path.join(OUTPUT_DIR, 'iconPaths.ts');
const PATH_SOURCE = path.join(PACKAGE_ROOT, 'src/Vector/internal/path.ts');
const HEADER = '// The built-in icons\' data (src/icons/registry.ts): edit it with the registry.';
const VIEW_BOX = 24;
export const DEFAULT_STROKE = {width: 2, cap: 'round', join: 'round'};
const appRequire = createRequire(path.join(APP_ROOT, 'package.json'));

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const key = name => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`);
const round = value => {
  const n = Math.round(value * 1000) / 1000;
  return Object.is(n, -0) ? 0 : n;
};

/** The library's path module (src/Vector/internal/path.ts), transpiled with the app's TypeScript and imported. */
export async function loadPathModule() {
  const ts = appRequire('typescript');
  const source = fs.readFileSync(PATH_SOURCE, 'utf8');
  const {outputText} = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022}, fileName: PATH_SOURCE});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-icon-paths-'));
  const file = path.join(dir, 'path.mjs');
  fs.writeFileSync(file, outputText);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

/** The attributes of one SVG element as an object (double- or single-quoted values; entities for `<`, `>`, `&`, quotes decoded). */
export function attributesOf(text) {
  const out = {};
  for (const match of text.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    out[match[1]] = (match[2] ?? match[3]).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  return out;
}

/** The drawing elements of an SVG, in document order: `[{tag, attributes}]` (groups' attributes inherited onto their children). */
export function drawingElements(svg) {
  const out = [];
  const stack = [];
  for (const match of svg.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, tag, attributes, selfClosing] = match;
    if (closing) {
      if (tag === 'g' || tag === 'svg') stack.pop();
      continue;
    }
    const own = attributesOf(attributes);
    if (tag === 'svg' || tag === 'g') {
      stack.push(own);
      if (selfClosing) stack.pop();
      continue;
    }
    if (['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'].includes(tag)) {
      const inherited = Object.assign({}, ...stack.map(({transform, ...rest}) => rest));
      out.push({tag, attributes: {...inherited, ...own}});
    } else if (['text', 'image', 'use', 'defs', 'clipPath', 'mask', 'linearGradient', 'radialGradient'].includes(tag)) {
      throw new Error(`an icon with <${tag}> is not a plain glyph`);
    }
  }
  return out;
}

const num = (value, fallback = 0) => {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`not a number: ${value}`);
  return n;
};
const points = text => {
  const numbers = (text ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (numbers.length % 2 || numbers.some(value => !Number.isFinite(value))) throw new Error(`points="${text}" is not a list of coordinate pairs`);
  const out = [];
  for (let i = 0; i < numbers.length; i += 2) out.push({x: numbers[i], y: numbers[i + 1]});
  return out;
};

/** One element's path data (SVG `d`) through the library's builders. */
export function elementPathData(element, pathModule) {
  const a = element.attributes;
  switch (element.tag) {
    case 'path':
      return a.d ?? '';
    case 'circle':
      return pathModule.circle(num(a.cx), num(a.cy), num(a.r));
    case 'ellipse':
      return pathModule.ellipse(num(a.cx), num(a.cy), num(a.rx), num(a.ry));
    case 'rect': {
      const rx = num(a.rx, num(a.ry, 0));
      return rx > 0 ? pathModule.roundedRect(num(a.x), num(a.y), num(a.width), num(a.height), rx) : pathModule.rect(num(a.x), num(a.y), num(a.width), num(a.height));
    }
    case 'line':
      return pathModule.line(num(a.x1), num(a.y1), num(a.x2), num(a.y2));
    case 'polyline':
      return pathModule.polyline(points(a.points));
    case 'polygon':
      return pathModule.polygon(points(a.points));
    default:
      throw new Error(`unknown element ${element.tag}`);
  }
}

/** The icon's paint and stroke style, from the element's (inherited) attributes; only what differs from Lucide's defaults is kept. */
export function shapeStyle(attributes) {
  const style = {};
  const stroke = attributes.stroke ?? 'none';
  const fill = attributes.fill ?? 'none';
  if (stroke !== 'none') style.stroke = true;
  if (fill !== 'none') style.fill = true;
  if (!style.stroke && !style.fill) throw new Error('a shape with neither stroke nor fill draws nothing');
  for (const [attribute, paint] of [['stroke', stroke], ['fill', fill]]) {
    if (paint !== 'none' && paint !== 'currentColor' && paint !== '#000000' && paint !== '#000') throw new Error(`${attribute}="${paint}": an icon's paints are the icon colour only (currentColor)`);
  }
  if (style.stroke) {
    const width = num(attributes['stroke-width'], DEFAULT_STROKE.width);
    if (width !== DEFAULT_STROKE.width) style.strokeWidth = round(width);
    const cap = attributes['stroke-linecap'] ?? DEFAULT_STROKE.cap;
    if (cap !== DEFAULT_STROKE.cap) style.cap = cap;
    const join = attributes['stroke-linejoin'] ?? DEFAULT_STROKE.join;
    if (join !== DEFAULT_STROKE.join) style.join = join;
  }
  if (attributes['fill-rule'] === 'evenodd') style.evenodd = true;
  if (attributes.opacity !== undefined || attributes['stroke-opacity'] !== undefined || attributes['fill-opacity'] !== undefined) throw new Error('an icon with opacity is not a plain glyph');
  return style;
}

/** An SVG icon → its glyph: `{shapes: [{path, stroke?, fill?, strokeWidth?, cap?, join?, evenodd?}]}` in the 24-unit viewBox. */
export function glyphOf(svg, pathModule) {
  const root = attributesOf(/<svg\b([^>]*)>/.exec(svg)?.[1] ?? '');
  const viewBox = (root.viewBox ?? `0 0 ${VIEW_BOX} ${VIEW_BOX}`).trim().split(/[\s,]+/).map(Number);
  if (viewBox.length !== 4 || viewBox[2] !== VIEW_BOX || viewBox[3] !== VIEW_BOX || viewBox[0] !== 0 || viewBox[1] !== 0) throw new Error(`viewBox ${root.viewBox}: icons are drawn in 0 0 ${VIEW_BOX} ${VIEW_BOX}`);
  const shapes = [];
  for (const element of drawingElements(svg)) {
    if (element.attributes.transform) throw new Error(`<${element.tag} transform>: an icon's geometry is written out, never transformed`);
    const d = elementPathData(element, pathModule);
    if (!d.trim()) continue;
    const commands = pathModule.parsePath(d).map(round);
    if (!commands.length) continue;
    shapes.push({path: commands, ...shapeStyle(element.attributes)});
  }
  if (!shapes.length) throw new Error('an icon with no drawn shape');
  return {shapes};
}

const digest = glyph => crypto.createHash('sha256').update(JSON.stringify(glyph)).digest('hex');

/** The shape as TypeScript source, one line. */
function renderShape(shape) {
  const parts = [`path: [${shape.path.join(', ')}]`];
  for (const field of ['stroke', 'fill', 'strokeWidth', 'cap', 'join', 'evenodd']) {
    if (shape[field] !== undefined) parts.push(`${field}: ${typeof shape[field] === 'string' ? `'${shape[field]}'` : shape[field]}`);
  }
  return `{${parts.join(', ')}}`;
}

function renderGlyph(glyph, indent) {
  return `{\n${indent}  shapes: [\n${glyph.shapes.map(shape => `${indent}    ${renderShape(shape)},`).join('\n')}\n${indent}  ],\n${indent}}`;
}

/** Every generated file (Map<absolute path, string | Buffer>) and the tables, from the themes' SVG sources. */
export async function computeOutputs(collected, pathModule) {
  const {themes, notices, lucideVersion, neutralLucideVersion, required} = collected;
  const glyphsByTheme = new Map();
  const problems = [];
  for (const theme of themes) {
    const glyphs = new Map();
    for (const name of [...theme.sources.keys()].sort(byCode)) {
      try {
        glyphs.set(name, glyphOf(theme.sources.get(name), pathModule));
      } catch (error) {
        problems.push(`${theme.entry.name}/${name}: ${error.message}`);
      }
    }
    for (const [name, from] of theme.inheritsFrom) glyphs.set(name, glyphsByTheme.get(from).get(name));
    glyphsByTheme.set(theme.entry.name, glyphs);
  }
  if (problems.length) throw new Error(`icon glyphs:\n  ${problems.join('\n  ')}`);
  const base = glyphsByTheme.get(themes[0].entry.name);
  const missing = required.filter(name => !base.has(name));
  if (missing.length) throw new Error(`${themes[0].entry.name}: no glyph for ${missing.join(', ')}`);
  const baseNames = [...base.keys()].sort(byCode);
  const baseDigests = new Map(baseNames.map(name => [name, digest(base.get(name))]));
  const overrides = new Map();
  const overrideUses = new Map(); // digest → {glyph, uses: [[theme, name]]}
  for (const theme of themes.slice(1)) {
    const glyphs = glyphsByTheme.get(theme.entry.name);
    const own = [...glyphs.keys()].sort(byCode).filter(name => baseDigests.get(name) !== digest(glyphs.get(name)));
    if (own.length) overrides.set(theme.entry.name, own.map(name => [name, glyphs.get(name)]));
    for (const name of own) {
      const id = digest(glyphs.get(name));
      if (!overrideUses.has(id)) overrideUses.set(id, {glyph: glyphs.get(name), uses: []});
      overrideUses.get(id).uses.push([theme.entry.name, name]);
    }
  }
  // An override glyph several themes share is written once (`<name>Glyph<n>`) and referenced.
  const shared = new Map(); // digest → constant name
  const sharedCounts = new Map();
  for (const [id, {uses}] of [...overrideUses].sort(([, a], [, b]) => byCode(a.uses[0][1], b.uses[0][1]) || byCode(a.uses[0][0], b.uses[0][0]))) {
    if (uses.length < 2) continue;
    const name = uses[0][1].replace(/[^A-Za-z0-9]/g, '_');
    const count = (sharedCounts.get(name) ?? 0) + 1;
    sharedCounts.set(name, count);
    shared.set(id, `${name}Glyph${count}`);
  }
  const sharedByTheme = [...shared].map(([id, constant]) => ({constant, glyph: overrideUses.get(id).glyph, themes: overrideUses.get(id).uses.map(([theme]) => theme)}));
  const shapeCount = baseNames.reduce((count, name) => count + base.get(name).shapes.length, 0);
  const lines = [
    HEADER,
    `// Every built-in icon (src/icons/registry.ts BUILTIN_ICON_NAMES) as path data in the 24-unit viewBox: ${themes[0].origin.replace(/^the /, 'the ')},`,
    `// parsed by src/Vector/internal/path.ts (arcs as cubics; \`0 x y\` move, \`1 x y\` line, \`2 x1 y1 x2 y2 x y\` cubic, \`3 x1 y1 x y\` quadratic, \`4\` close).`,
    `// Each shape names its paints (\`stroke\`, \`fill\`: the icon colour) and a stroke width, cap or join only where it differs from Lucide's`,
    `// (${DEFAULT_STROKE.width}, ${DEFAULT_STROKE.cap}, ${DEFAULT_STROKE.join}). THEME_ICON_GLYPHS holds, per published theme, only the glyphs whose shapes differ from this table`,
    `// (the other themes draw the same Lucide glyphs). Upstream notices: ./LICENSE.lucide-react, ./LICENSE.astryx. ${baseNames.length} glyphs, ${shapeCount} shapes.`,
    '',
    '/** One drawn shape of a glyph: the compact path, which paints take the icon colour, and the stroke style where it differs from the defaults. */',
    'export interface IconGlyphShape {',
    '  readonly path: ReadonlyArray<number>;',
    '  readonly stroke?: true;',
    '  readonly fill?: true;',
    '  readonly strokeWidth?: number;',
    "  readonly cap?: 'butt' | 'square';",
    "  readonly join?: 'miter' | 'bevel';",
    '  readonly evenodd?: true;',
    '}',
    '',
    '/** A glyph: its shapes, back to front, in the 24-unit viewBox. */',
    'export interface IconGlyph {',
    '  readonly shapes: ReadonlyArray<IconGlyphShape>;',
    '}',
    '',
    `/** The viewBox every glyph is drawn in (0 0 ${VIEW_BOX} ${VIEW_BOX}). */`,
    `export const ICON_GLYPH_VIEW_BOX = ${VIEW_BOX};`,
    `/** Lucide's stroke defaults, what a shape without \`strokeWidth\`, \`cap\` or \`join\` draws with. */`,
    `export const ICON_GLYPH_STROKE = {width: ${DEFAULT_STROKE.width}, cap: '${DEFAULT_STROKE.cap}', join: '${DEFAULT_STROKE.join}'} as const;`,
    '',
    '/**',
    ' * A table whose glyphs are built on their first read: one enumerable getter per name, replaced by the glyph it built,',
    " * so a read hands back the same glyph object every time. A screen draws a few of the table's glyphs; building all of",
    ' * them on the first icon (every path array at once) was the first glyph\'s one-time cost. A table frozen before a read',
    ' * keeps its getter, which still hands back the one glyph it built.',
    ' */',
    'function glyphTable(builders: Readonly<Record<string, () => IconGlyph>>): Readonly<Record<string, IconGlyph>> {',
    '  const table: Record<string, IconGlyph> = {};',
    '  for (const name of Object.keys(builders)) {',
    '    let built: IconGlyph | undefined;',
    '    Object.defineProperty(table, name, {',
    '      enumerable: true,',
    '      configurable: true,',
    '      get(): IconGlyph {',
    '        if (built !== undefined) {',
    '          return built;',
    '        }',
    '        built = builders[name]!();',
    '        if (Object.isExtensible(table)) {',
    '          Object.defineProperty(table, name, {value: built, enumerable: true, configurable: false, writable: false});',
    '        }',
    '        return built;',
    '      },',
    '    });',
    '  }',
    '  return table;',
    '}',
    '',
    'export const ICON_GLYPHS: Readonly<Record<string, IconGlyph>> = glyphTable({',
    ...baseNames.map(name => `  ${key(name)}: () => (${renderGlyph(base.get(name), '  ')}),`),
    '});',
    '',
    ...sharedByTheme.flatMap(({constant, glyph, themes: users}) => [`/** A glyph ${users.join(', ')} draw instead of the base table's. */`, `const ${constant}: IconGlyph = ${renderGlyph(glyph, '')};`, '']),
    '/** Per theme (ThemeDefinition `name`), the glyphs that differ from ICON_GLYPHS; a theme absent here draws the base table. */',
    'export const THEME_ICON_GLYPHS: Readonly<Record<string, Readonly<Record<string, IconGlyph>>>> = {',
    ...[...overrides.keys()].sort(byCode).flatMap(theme => [
      `  ${key(theme)}: {`,
      ...overrides.get(theme).map(([name, glyph]) => `    ${key(name)}: ${shared.get(digest(glyph)) ?? renderGlyph(glyph, '    ')},`),
      '  },',
    ]),
    '};',
    '',
  ];
  const outputs = new Map();
  outputs.set(TABLE_FILE, lines.join('\n'));
  outputs.set(ADDITION_NAMES, [
    HEADER,
    "// LIBRARY ADDITION: icon names core 0.7.17 does not define, in scripts/theme/icon-additions.mjs order. Every theme's",
    `// glyph table draws them from Lucide (lucide-react ${lucideVersion}, ISC), the icon source of core's theme registries.`,
    'export const ADDITION_ICON_NAMES = [',
    ...ICON_ADDITIONS.map(entry => `  '${entry.name}',`),
    '] as const;',
    '',
  ].join('\n'));
  outputs.set(path.join(OUTPUT_DIR, 'LICENSE.lucide-react'), notices.get('LICENSE.lucide-react'));
  outputs.set(path.join(OUTPUT_DIR, 'LICENSE.astryx'), notices.get('LICENSE.astryx'));
  // The TypeScript files are written as the repository's Prettier formats them (one batch; the notices are kept as read).
  const texts = [...outputs].filter(([, content]) => typeof content === 'string').map(([file, text]) => ({file, text}));
  formatSources(texts).forEach((text, index) => outputs.set(texts[index].file, text));
  return {outputs, baseNames, overrides, shapeCount, lucideVersion, neutralLucideVersion};
}

/**
 * The table's size: TypeScript source bytes, the transpiled JavaScript, and Hermes bytecode (the app's hermesc, when
 * present), beside the PNG masks it replaces (every PNG under src/themes/<theme>/icons).
 */
export function measure(tableText) {
  const ts = appRequire('typescript');
  const js = ts.transpileModule(tableText, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2015}}).outputText;
  const result = {sourceBytes: Buffer.byteLength(tableText), jsBytes: Buffer.byteLength(js), hbcBytes: null, pngBytes: 0, pngFiles: 0};
  const themesDir = path.join(PACKAGE_ROOT, 'src/themes');
  for (const theme of fs.existsSync(themesDir) ? fs.readdirSync(themesDir) : []) {
    const icons = path.join(themesDir, theme, 'icons');
    if (!fs.existsSync(icons)) continue;
    for (const file of fs.readdirSync(icons)) if (file.endsWith('.png')) {
      result.pngFiles += 1;
      result.pngBytes += fs.statSync(path.join(icons, file)).size;
    }
  }
  // The app's Hermes compiler (the `hermes-compiler` package React Native 0.88 resolves; the same release the device runs).
  const bin = process.platform === 'darwin' ? 'osx-bin' : process.platform === 'win32' ? 'win64-bin' : 'linux64-bin';
  const hermesc = [path.join(APP_ROOT, 'node_modules/hermes-compiler/hermesc', bin, process.platform === 'win32' ? 'hermesc.exe' : 'hermesc'), path.join(APP_ROOT, 'node_modules/react-native/sdks/hermesc', bin, 'hermesc')].find(file => fs.existsSync(file));
  if (hermesc) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-icon-hbc-'));
    try {
      fs.writeFileSync(path.join(dir, 'table.js'), js);
      execFileSync(hermesc, ['-emit-binary', '-O', '-out', path.join(dir, 'table.hbc'), path.join(dir, 'table.js')], {stdio: ['ignore', 'pipe', 'pipe']});
      result.hbcBytes = fs.statSync(path.join(dir, 'table.hbc')).size;
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  }
  return result;
}

export async function main(argv = process.argv.slice(2)) {
  // `--glyph`: one SVG on stdin → its glyph as JSON on stdout (exit 1 with the reason on stderr); the conversion's test seam.
  if (argv.includes('--glyph')) {
    const svg = fs.readFileSync(0, 'utf8');
    const pathModule = await loadPathModule();
    process.stdout.write(`${JSON.stringify(glyphOf(svg, pathModule))}\n`);
    return 0;
  }
  const check = argv.includes('--check');
  // The icon sources (the Neutral catalog under experiments/) belong to this repository's workspace, not to the package:
  // a checkout of the package alone keeps the generated icon files as shipped.
  if (check && !fs.existsSync(path.join(REPO_ROOT, 'experiments/neutral-catalog/icon-resources.json'))) {
    console.log('icon-paths: skipped (no icon sources in this checkout; the generated icon files are kept as shipped)');
    return 0;
  }
  const report = argv.includes('--report');
  const collected = await collectThemeSvgs();
  const pathModule = await loadPathModule();
  const {outputs, baseNames, overrides, shapeCount} = await computeOutputs(collected, pathModule);
  const stale = [];
  for (const [file, content] of outputs) {
    const current = fs.existsSync(file) ? fs.readFileSync(file) : null;
    const next = Buffer.isBuffer(content) ? content : Buffer.from(content);
    // The same bytes, or for TypeScript the same code laid out differently by a later formatting pass.
    if (current && sameGenerated(file, current, content)) continue;
    stale.push(path.relative(PACKAGE_ROOT, file));
    if (!check) {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, next);
    }
  }
  const summary = `${baseNames.length} glyphs, ${shapeCount} shapes; overrides: ${[...overrides].map(([theme, list]) => `${theme} ${list.length}`).join(', ') || 'none'}`;
  if (check) {
    if (stale.length) {
      console.error(`icon-paths: out of date: ${stale.join(', ')} (run npm run generate)`);
      return 1;
    }
    console.log(`icon-paths: current (${summary})`);
  } else {
    console.log(`icon-paths: ${stale.length ? `wrote ${stale.join(', ')}` : 'current'} (${summary})`);
  }
  if (report) {
    const m = measure(outputs.get(TABLE_FILE));
    const kib = bytes => `${(bytes / 1024).toFixed(1)} KiB`;
    console.log(`icon-paths: table ${kib(m.sourceBytes)} TypeScript, ${kib(m.jsBytes)} JavaScript, ${m.hbcBytes === null ? 'Hermes bytecode not measured (no hermesc here)' : `${kib(m.hbcBytes)} Hermes bytecode`}; PNG masks it replaces: ${m.pngFiles} files, ${kib(m.pngBytes)}${m.hbcBytes ? ` (${(m.pngBytes / m.hbcBytes).toFixed(1)}× the bytecode)` : ''}`);
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(code => {
    process.exitCode = code;
  }, error => {
    console.error(`icon-paths: ${error.message}`);
    process.exitCode = 1;
  });
}
