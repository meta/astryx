// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lowered-scheme.mjs
 * @input A built theme's CSS, its name, and Core's token defaults
 * @output `loweredSchemeThemeCss` (a theme's scheme-dependent tokens again,
 *   for a bundler that lowers `light-dark()`), `coreStylesheetDefaults` and
 *   `SCHEME_PROBE_CONDITION`, the condition Core's probe block shares
 * @position Theme build: a page that lowers `light-dark()` and declares no
 *   color scheme gets light values instead of invalid ones
 *
 * SYNC: When modified, update scripts/build-css.mjs (the Core probe block)
 * and packages/cli/api/theme/build/lowered-scheme.test.mjs.
 */

/**
 * True only where a bundler has lowered `light-dark()`: the probe then holds
 * both of its sides, with or without the space a minifier removes.
 */
export const SCHEME_PROBE_CONDITION =
  '(style(--_astryx-scheme-probe: #010203 #040506) or style(--_astryx-scheme-probe: #010203#040506))';

const LIGHT_DARK = /light-dark\(/g;

/** @param {string} value */
const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * The argument lists of each `light-dark()` in a value.
 * @param {string} value
 * @returns {string[][]}
 */
function lightDarkArguments(value) {
  const calls = [];
  for (const match of value.matchAll(LIGHT_DARK)) {
    const args = [];
    let depth = 1;
    let start = match.index + match[0].length;
    let index = start;
    while (depth > 0 && index < value.length) {
      const char = value[index];
      if (char === '(') depth += 1;
      else if (char === ')') depth -= 1;
      else if (char === ',' && depth === 1) {
        args.push(value.slice(start, index));
        start = index + 1;
      }
      index += 1;
    }
    args.push(value.slice(start, index - 1));
    calls.push(args);
  }
  return calls;
}

/** @param {string} value */
const variesByScheme = value =>
  lightDarkArguments(value).some(
    args => args.length === 2 && normalize(args[0]) !== normalize(args[1]),
  );

/** @param {string} value */
const references = value =>
  [...value.matchAll(/var\((--[\w-]+)/g)].map(match => match[1]);

/**
 * The names whose value varies by scheme, directly or through a reference.
 * @param {Record<string, string>} values
 */
function schemeDependentNames(values) {
  const dependent = new Set(
    Object.keys(values).filter(name => variesByScheme(values[name])),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, value] of Object.entries(values)) {
      if (
        !dependent.has(name) &&
        references(value).some(r => dependent.has(r))
      ) {
        dependent.add(name);
        changed = true;
      }
    }
  }
  return dependent;
}

/**
 * The custom-property declarations in a block body, in order.
 * @param {string} body
 * @returns {[string, string][]}
 */
function declarations(body) {
  return [...body.matchAll(/(--[\w-]+)\s*:\s*([^;{}]*?)\s*(?:;|$)/g)].map(
    match => [match[1], match[2].trim()],
  );
}

/**
 * The theme's root token blocks: each `:scope` rule inside the theme's own
 * `@scope`, with the `@media` and `@supports` conditions around it.
 * @param {string} css
 * @param {string} name
 * @returns {{conditions: string[], declarations: [string, string][]}[]}
 */
function rootTokenBlocks(css, name) {
  const scopeStart = `@scope ([data-astryx-theme="${name}"])`;
  /** @type {string[]} */
  const stack = [];
  const blocks = [];
  let bufferStart = 0;
  for (const match of css.matchAll(/[{}]/g)) {
    if (match[0] === '{') {
      const prelude = css.slice(bufferStart, match.index);
      const selector = prelude.split(';').at(-1).split('}').at(-1).trim();
      stack.push(selector);
    } else {
      const selector = stack.at(-1);
      if (
        (selector === ':scope' ||
          selector === ':scope:where([data-astryx-theme])') &&
        stack.some(entry => entry.startsWith(scopeStart))
      ) {
        blocks.push({
          conditions: stack.filter(
            entry =>
              entry.startsWith('@media') || entry.startsWith('@supports'),
          ),
          declarations: declarations(css.slice(bufferStart, match.index)),
        });
      }
      stack.pop();
    }
    bufferStart = match.index + 1;
  }
  return blocks;
}

/**
 * @param {string} selector
 * @param {[string, string][]} tokens
 * @param {string[]} conditions
 */
function rule(selector, tokens, conditions) {
  const body = tokens.map(([n, v]) => `      ${n}: ${v};\n`).join('');
  let text = `    ${selector} {\n${body}    }\n`;
  for (const condition of [...conditions].reverse()) {
    text = `    ${condition} {\n${text}    }\n`;
  }
  return text;
}

/**
 * The token defaults Core's stylesheet declares on the page: every default
 * but the syntax tokens, which a Theme sets in its own region.
 * @param {{tokenDefaults?: Record<string, string>, syntaxTokenDefaults?: Record<string, string>} | null | undefined} themeModule
 * @returns {Record<string, string>}
 */
export function coreStylesheetDefaults(themeModule) {
  const syntax = themeModule?.syntaxTokenDefaults ?? {};
  return Object.fromEntries(
    Object.entries(themeModule?.tokenDefaults ?? {}).filter(
      ([name]) => !(name in syntax),
    ),
  );
}

/**
 * The theme part of the lowered-scheme fallback. Under a lowered
 * `light-dark()`, a token keeps the switch values of the element that
 * declares it, so each scheme-dependent token is declared again on the
 * body's children, where Core's probe block sets light switches when the
 * page declares no scheme. It holds the Core defaults the theme leaves alone
 * and the theme's own scheme-dependent tokens. Empty when the theme has
 * none.
 * @param {{css: string, themeName: string, coreDefaults: Record<string, string>}} input
 * @returns {string}
 */
export function loweredSchemeThemeCss({css, themeName, coreDefaults}) {
  const coreDependent = schemeDependentNames(coreDefaults);
  const coreNames = Object.keys(coreDefaults).filter(n => coreDependent.has(n));
  const blocks = rootTokenBlocks(css, themeName);
  /** @type {Record<string, string>} */
  const base = {};
  for (const block of blocks) {
    if (block.conditions.length === 0) {
      for (const [n, v] of block.declarations) base[n] = v;
    }
  }
  const dependent = schemeDependentNames({...coreDefaults, ...base});
  const declared = new Set(
    blocks.flatMap(block => block.declarations.map(([n]) => n)),
  );
  const coreLeftAlone = coreNames
    .filter(n => !declared.has(n))
    .map(n => /** @type {[string, string]} */ ([n, coreDefaults[n]]));
  const rules = [];
  if (coreLeftAlone.length > 0) {
    rules.push(rule(':where(html) > body > *', coreLeftAlone, []));
  }
  for (const block of blocks) {
    const kept = block.declarations.filter(
      ([n, v]) =>
        dependent.has(n) ||
        variesByScheme(v) ||
        references(v).some(r => dependent.has(r)) ||
        coreDependent.has(n),
    );
    if (kept.length > 0) {
      rules.push(
        rule(
          `:where(html[data-astryx-theme="${themeName}"]) > body > *`,
          kept,
          block.conditions,
        ),
      );
    }
  }
  if (rules.length === 0) return '';
  return `@layer astryx-theme {\n  @container ${SCHEME_PROBE_CONDITION} {\n${rules.join('')}  }\n}`;
}
