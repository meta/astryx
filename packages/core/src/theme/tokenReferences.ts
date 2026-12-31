// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tokenReferences.ts
 * @input A flat map of token names to raw CSS values
 * @output `resolveTokenReferences`, which follows `var(--name[, fallback])`
 *   references through the map, and the CSS parsing helpers it shares
 *   (`splitTopLevelComma`, `splitTopLevelWhitespace`, `findMatchingParen`)
 * @position Theme utility built on `declarationBoundary.ts`: tokens.ts
 *   resolves a theme's token graph on it (evaluating color functions as it
 *   goes), and themeMotion.ts resolves motion tokens written as references on
 *   it. Pure; safe on the server.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/theme/tokens.ts
 * - /packages/core/src/theme/themeMotion.ts
 * - /packages/core/src/theme/generateThemeRules.ts (padding shorthands)
 */

import {substituteVarReferences} from './declarationBoundary';

/**
 * Call `visit` for each character of a CSS value outside quoted strings,
 * along with its parenthesis nesting depth. In a quoted string, a backslash
 * escapes the next character. The scan stops when `visit` returns true.
 */
export function scanOutsideQuotes(
  input: string,
  visit: (index: number, depth: number) => boolean,
): void {
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let isEscaped = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (quote !== null) {
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (char === '(') {
      depth++;
      continue;
    }

    if (char === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }

    if (visit(i, depth)) {
      return;
    }
  }
}

/**
 * Call `visit` for each top-level character of a CSS value. A top-level
 * character is outside parentheses and outside quoted strings. In a quoted
 * string, a backslash escapes the next character. The scan stops when `visit`
 * returns true.
 */
function scanTopLevel(input: string, visit: (index: number) => boolean): void {
  scanOutsideQuotes(input, (index, depth) =>
    depth === 0 ? visit(index) : false,
  );
}

/**
 * Split the arguments of a CSS function body on the first top-level comma.
 * Handles nested functions such as rgba(), color-mix(), var(), and quoted strings.
 */
export function splitTopLevelComma(input: string): [string, string] | null {
  let split: [string, string] | null = null;
  scanTopLevel(input, i => {
    if (input[i] !== ',') {
      return false;
    }
    split = [input.slice(0, i).trim(), input.slice(i + 1).trim()];
    return true;
  });
  return split;
}

/**
 * Split a CSS value on the whitespace between its components. Whitespace
 * inside parentheses or quotes belongs to one component, so
 * `clamp(8px, 2vw, 16px)` and `var(--gap, 1px 2px)` each stay whole. An
 * empty value has no components.
 */
export function splitTopLevelWhitespace(input: string): string[] {
  const parts: string[] = [];
  let start = 0;
  scanTopLevel(input, i => {
    if (/\s/.test(input[i])) {
      if (i > start) {
        parts.push(input.slice(start, i));
      }
      start = i + 1;
    }
    return false;
  });
  if (input.length > start) {
    parts.push(input.slice(start));
  }
  return parts;
}

/** Index of the `)` matching the `(` at `openIndex`, or -1 when unbalanced. */
export function findMatchingParen(input: string, openIndex: number): number {
  if (openIndex < 0 || openIndex >= input.length || input[openIndex] !== '(') {
    return -1;
  }
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let isEscaped = false;
  for (let i = openIndex; i < input.length; i++) {
    const char = input[i];
    if (quote !== null) {
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Resolves every value in `raw` to a concrete one: each `var(--name[,
 * fallback])` is replaced by `name`'s resolved value, or by its fallback when
 * `raw` has no `name`, and is kept as written when neither exists or the
 * references form a cycle. `evaluate` then runs on each substituted value
 * (tokens.ts evaluates CSS color functions there).
 */
export function resolveTokenReferences(
  raw: Readonly<Record<string, string>>,
  evaluate: (expr: string) => string = expr => expr,
): Record<string, string> {
  // Cache only acyclic results. A cyclic result depends on the active `seen`
  // chain, so a later root would read a wrong value.
  const acyclicCache = new Map<string, string>();
  const result: Record<string, string> = {};

  const substitute = (
    expr: string,
    seen: Set<string>,
  ): {value: string; cyclic: boolean} => {
    let cyclic = false;
    const value = substituteVarReferences(expr, (name, call, nameEnd) => {
      if (seen.has(name)) {
        cyclic = true;
        return call;
      }
      if (Object.hasOwn(raw, name)) {
        const resolved = resolveRef(name, seen);
        if (resolved.cyclic) {
          cyclic = true;
        }
        return resolved.value;
      }
      const afterName = call.slice(nameEnd, -1);
      const commaIndex = afterName.indexOf(',');
      if (commaIndex !== -1) {
        const fallback = afterName.slice(commaIndex + 1).trim();
        const resolved = substitute(fallback, seen);
        if (resolved.cyclic) {
          cyclic = true;
        }
        return resolved.value;
      }
      return null;
    });
    return {value, cyclic};
  };

  const resolveRef = (
    name: string,
    seen: Set<string>,
  ): {value: string; cyclic: boolean} => {
    const cached = acyclicCache.get(name);
    if (cached !== undefined) {
      return {value: cached, cyclic: false};
    }
    const rawValue = raw[name];
    if (rawValue === undefined) {
      return {value: '', cyclic: false};
    }
    seen.add(name);
    let substituted: {value: string; cyclic: boolean};
    try {
      substituted = substitute(rawValue, seen);
    } finally {
      seen.delete(name);
    }
    const {value, cyclic} = substituted;
    const resolved = evaluate(value);
    if (!cyclic) {
      acyclicCache.set(name, resolved);
    }
    return {value: resolved, cyclic};
  };

  for (const name of Object.keys(raw)) {
    result[name] = resolveRef(name, new Set<string>()).value;
  }
  return result;
}
