// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loweredScheme.ts
 * @input A theme's component CSS and its name; Core's token defaults
 * @output `generateLoweredSchemeCSS`, the rules that declare a theme's
 *   scheme-dependent tokens again for a bundler that lowers `light-dark()`,
 *   and `SCHEME_PROBE_CONDITION`, the condition Core's stylesheet shares
 * @position Theme compilation; runtime Theme and `astryx theme build` both
 *   call it, so a lowered page with no color scheme gets light values
 */

import {syntaxTokenDefaults} from './syntax/tokens';
import {tokenDefaults} from './tokenDefaults';

/**
 * True only where a bundler has lowered `light-dark()`: Core's probe then
 * holds both of its sides, with or without the space a minifier removes.
 */
export const SCHEME_PROBE_CONDITION =
  '(style(--_astryx-scheme-probe: #010203 #040506) or style(--_astryx-scheme-probe: #010203#040506))';

const normalize = (value: string) =>
  value.trim().replace(/\s+/g, ' ').toLowerCase();

/** The argument lists of each `light-dark()` in a value. */
function lightDarkArguments(value: string): string[][] {
  const calls: string[][] = [];
  for (const match of value.matchAll(/light-dark\(/g)) {
    const args: string[] = [];
    let depth = 1;
    let start = (match.index ?? 0) + match[0].length;
    let index = start;
    while (depth > 0 && index < value.length) {
      const char = value[index];
      if (char === '(') {
        depth += 1;
      } else if (char === ')') {
        depth -= 1;
      } else if (char === ',' && depth === 1) {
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

const variesByScheme = (value: string) =>
  lightDarkArguments(value).some(
    args => args.length === 2 && normalize(args[0]) !== normalize(args[1]),
  );

const references = (value: string) =>
  [...value.matchAll(/var\((--[\w-]+)/g)].map(match => match[1]);

/** The names whose value varies by scheme, directly or through a reference. */
function schemeDependentNames(values: Record<string, string>): Set<string> {
  const dependent = new Set(
    Object.keys(values).filter(name => variesByScheme(values[name])),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, value] of Object.entries(values)) {
      if (
        !dependent.has(name) &&
        references(value).some(ref => dependent.has(ref))
      ) {
        dependent.add(name);
        changed = true;
      }
    }
  }
  return dependent;
}

type Declaration = [name: string, value: string];

function declarations(body: string): Declaration[] {
  return [...body.matchAll(/(--[\w-]+)\s*:\s*([^;{}]*?)\s*(?:;|$)/g)].map(
    match => [match[1], match[2].trim()],
  );
}

/**
 * The theme's root token blocks: each `:scope` rule inside the theme's own
 * `@scope`, with the `@media` and `@supports` conditions around it.
 */
function rootTokenBlocks(
  css: string,
  themeName: string,
): {conditions: string[]; declarations: Declaration[]}[] {
  const scopeStart = `@scope ([data-astryx-theme="${themeName}"])`;
  const stack: string[] = [];
  const blocks: {conditions: string[]; declarations: Declaration[]}[] = [];
  let bufferStart = 0;
  for (const match of css.matchAll(/[{}]/g)) {
    const index = match.index ?? 0;
    if (match[0] === '{') {
      const prelude = css.slice(bufferStart, index);
      stack.push((prelude.split(';').at(-1)?.split('}').at(-1) ?? '').trim());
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
          declarations: declarations(css.slice(bufferStart, index)),
        });
      }
      stack.pop();
    }
    bufferStart = index + 1;
  }
  return blocks;
}

function rule(
  selector: string,
  tokens: Declaration[],
  conditions: string[],
): string {
  const body = tokens.map(([n, v]) => `    ${n}: ${v};\n`).join('');
  let text = `  ${selector} {\n${body}  }\n`;
  for (const condition of [...conditions].reverse()) {
    text = `  ${condition} {\n${text}  }\n`;
  }
  return text;
}

let coreState:
  {defaults: Record<string, string>; dependent: Set<string>} | undefined;

/**
 * Core's token defaults on the page (every default but the syntax tokens)
 * and the names among them that depend on the scheme.
 */
function coreDefaults(): {
  defaults: Record<string, string>;
  dependent: Set<string>;
} {
  if (!coreState) {
    const defaults = Object.fromEntries(
      Object.entries(tokenDefaults).filter(
        ([name]) => !(name in syntaxTokenDefaults),
      ),
    );
    coreState = {defaults, dependent: schemeDependentNames(defaults)};
  }
  return coreState;
}

/**
 * Under a lowered `light-dark()`, a token keeps the switch values of the
 * element that declares it. These rules declare each scheme-dependent token
 * the theme declares, or that shadows a scheme-dependent Core default, again
 * on the body's children, where Core's stylesheet sets light switches when
 * the page declares no scheme. Empty when the theme has no such token.
 * `css` is the theme's component CSS; the rules belong in `astryx-theme`.
 */
export function generateLoweredSchemeCSS(
  css: string,
  themeName: string,
): string {
  const {defaults: core, dependent: coreDependent} = coreDefaults();
  const blocks = rootTokenBlocks(css, themeName);
  const base: Record<string, string> = {};
  for (const block of blocks) {
    if (block.conditions.length === 0) {
      for (const [n, v] of block.declarations) {
        base[n] = v;
      }
    }
  }
  const dependent = schemeDependentNames({...core, ...base});
  const rules: string[] = [];
  for (const block of blocks) {
    const kept = block.declarations.filter(
      ([n, v]) =>
        dependent.has(n) ||
        variesByScheme(v) ||
        references(v).some(ref => dependent.has(ref)) ||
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
  return rules.length > 0
    ? `@container ${SCHEME_PROBE_CONDITION} {\n${rules.join('')}}`
    : '';
}
