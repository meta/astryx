// Copyright (c) Meta Platforms, Inc. and affiliates.

// Static Hermes for iOS Release builds: split a Release Metro bundle into the framework part (compiled to native code
// by unit.mjs) and the app part (kept as Hermes bytecode). Platform README, "Static Hermes".
//
// Input: the plain JavaScript Metro writes for a Release build (`--dev false --minify false`, what React Native's
// react-native-xcode.sh compiles with hermesc) and its indexed source map (one section per module, prelude and polyfill,
// each starting a line). The framework part is Metro's runtime sections (every section before the first `__d(` module:
// the prelude and polyfills that define `__d`/`__r`) plus the modules whose source path matches one of the rules
// (s1.json: React, React Native's renderer/reconciler and the scheduler), and ends by setting a marker; the app part is
// every other module, in order, then the bundle's closing `__r(…)` calls, and starts by checking that marker. Both are
// scripts sharing the global scope; run one after the other they do what the whole bundle does. The marker's value is
// the framework part's key (sha256 of its JavaScript), so an app part only ever runs after its own framework part.
//
// The output is a pure function of the input bytes and the rules (deterministic); every input it cannot split safely
// throws a SplitError, and the build then keeps the whole bundle as bytecode.
import crypto from 'node:crypto';

export class SplitError extends Error {}

export const MARKER = '__astryxStaticHermesPart';

/** Rules file → RegExps (`{"include": ["<regex>", …]}`, matched against each module's source path with `/`). */
export function parseRules(json) {
  const rules = typeof json === 'string' ? JSON.parse(json) : json;
  if (!rules || !Array.isArray(rules.include) || rules.include.length === 0 || !rules.include.every(r => typeof r === 'string')) {
    throw new SplitError('rules: expected {"include": ["<regex>", …]} with at least one expression');
  }
  return rules.include.map(r => new RegExp(r));
}

const posix = source => source.split('\\').join('/');

/**
 * Splits `js` (string) with its source map (object or JSON string) by `rules` (RegExps). Returns
 * `{native, app, key, stats}`: the framework part, the app part (both ending in a newline), the key, and counts.
 */
export function splitBundle(js, map, rules) {
  if (typeof map === 'string') map = JSON.parse(map);
  if (!map || !Array.isArray(map.sections) || map.sections.length === 0) throw new SplitError('source map: expected an indexed (sectioned) map');
  if (!Array.isArray(rules) || rules.length === 0) throw new SplitError('no rules');
  const lines = js.split('\n');

  // Trailing lines: the closing requires (and a source map comment, if any).
  let end = lines.length;
  while (end > 0 && (lines[end - 1] === '' || /^\/\/# sourceMappingURL=/.test(lines[end - 1]))) end--;
  const closing = [];
  while (end > 0 && /^__r\(\d+\);$/.test(lines[end - 1])) closing.unshift(lines[--end]);
  if (closing.length === 0) throw new SplitError('bundle: no closing __r(…) lines');

  const sections = map.sections;
  let previous = -1;
  for (let k = 0; k < sections.length; k++) {
    const offset = sections[k].offset;
    if (!offset || offset.column !== 0 || !(offset.line > previous)) throw new SplitError(`source map: section ${k} does not start a new line`);
    previous = offset.line;
  }
  if (sections[0].offset.line !== 0) throw new SplitError('source map: the first section does not start the bundle');
  if (sections[sections.length - 1].offset.line >= end) throw new SplitError('source map: a section starts inside the closing requires');
  const firstModule = sections.findIndex(sec => (lines[sec.offset.line] || '').startsWith('__d('));
  if (firstModule < 1) throw new SplitError('bundle: no runtime sections before the first module');

  const native = [];
  const app = [];
  const stats = {native: {modules: 0, bytes: 0}, app: {modules: 0, bytes: 0}, runtimeSections: firstModule, nativeModules: []};
  for (let k = 0; k < sections.length; k++) {
    const from = sections[k].offset.line;
    const to = k + 1 < sections.length ? sections[k + 1].offset.line : end;
    const chunk = lines.slice(from, to);
    const isModule = chunk[0].startsWith('__d(');
    if (k >= firstModule && !isModule) throw new SplitError(`bundle: section ${k} after the first module is not a module`);
    const source = posix(((sections[k].map && sections[k].map.sources) || [])[0] || '');
    const side = k < firstModule || (source !== '' && rules.some(r => r.test(source))) ? 'native' : 'app';
    (side === 'native' ? native : app).push(...chunk);
    const bytes = chunk.reduce((n, l) => n + l.length + 1, 0);
    if (isModule) stats[side].modules++;
    stats[side].bytes += bytes;
    if (side === 'native' && isModule) stats.nativeModules.push(source.replace(/^.*\/node_modules\//, ''));
  }
  if (stats.native.modules === 0) throw new SplitError('rules matched no module');
  if (stats.app.modules === 0) throw new SplitError('rules matched every module (nothing left for the app part)');

  const nativeJs = native.join('\n') + '\n';
  const key = crypto.createHash('sha256').update(nativeJs).digest('hex');
  const marker = `globalThis.${MARKER} = ${JSON.stringify(key)};\n`;
  const guard =
    `(function () { if (globalThis.${MARKER} !== ${JSON.stringify(key)}) { var s = globalThis.__astryxStaticHermes; ` +
    `throw new Error('Static Hermes: this bundle\\'s framework part did not run: ' + (s && s.reason ? s.reason : ` +
    `'no Static Hermes record (AstryxStaticHermes.json) beside main.jsbundle: the app was repackaged without it and its framework part')); } })();`;
  return {
    native: nativeJs + marker,
    app: [guard, ...app, ...closing].join('\n') + '\n',
    key,
    stats,
  };
}
