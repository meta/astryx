// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tokenReferences.ts
 * @input A flat map of token names to raw CSS values
 * @output `resolveTokenReferences`, which follows `var(--name[, fallback])`
 *   references through the map, and the CSS parsing helpers it shares
 *   (`splitTopLevelComma`, `splitTopLevelWhitespace`, `findMatchingParen`)
 * @position Theme utility with no imports: tokens.ts resolves a theme's token
 *   graph on it (evaluating color functions as it goes), and themeMotion.ts
 *   resolves motion tokens written as references on it. Pure; safe on the
 *   server.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/theme/tokens.ts
 * - /packages/core/src/theme/themeMotion.ts
 * - /packages/core/src/theme/generateThemeRules.ts (padding shorthands)
 */

/**
 * Call `visit` for each top-level character of a CSS value. A top-level
 * character is outside parentheses and outside quoted strings. In a quoted
 * string, a backslash escapes the next character. The scan stops when `visit`
 * returns true.
 */
function scanTopLevel(input: string, visit: (index: number) => boolean): void {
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

    if (depth === 0 && visit(i)) {
      return;
    }
  }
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

/** Index of the first standalone `var(` call outside quoted strings, or -1. */
function findVarCall(input: string, fromIndex = 0): number {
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
    if (
      i >= fromIndex &&
      input.slice(i, i + 4).toLowerCase() === 'var(' &&
      (i === 0 || !/[a-zA-Z0-9_-]/.test(input[i - 1]))
    ) {
      return i;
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
  // Only acyclic resolutions are safe to cache across callers; a cyclic result
  // depends on the active `seen` chain and would poison later lookups.
  const acyclicCache = new Map<string, string>();
  const result: Record<string, string> = {};

  const substitute = (
    expr: string,
    seen: Set<string>,
  ): {value: string; cyclic: boolean} => {
    const start = findVarCall(expr);
    if (start === -1) {
      return {value: expr, cyclic: false};
    }
    const openIndex = start + 'var'.length;
    const closeIndex = findMatchingParen(expr, openIndex);
    if (closeIndex === -1) {
      return {value: expr, cyclic: false};
    }

    const inner = expr.slice(openIndex + 1, closeIndex);
    const commaSplit = splitTopLevelComma(inner);
    const name = (commaSplit ? commaSplit[0] : inner).trim();
    const fallback = commaSplit ? commaSplit[1] : null;

    let replacement: string;
    let cyclic = false;
    if (seen.has(name)) {
      replacement = expr.slice(start, closeIndex + 1);
      cyclic = true;
    } else if (Object.hasOwn(raw, name)) {
      const resolved = resolveRef(name, seen);
      replacement = resolved.value;
      cyclic = resolved.cyclic;
    } else if (fallback !== null) {
      const resolved = substitute(fallback.trim(), seen);
      replacement = resolved.value;
      cyclic = resolved.cyclic;
    } else {
      replacement = expr.slice(start, closeIndex + 1);
    }

    const rest = substitute(expr.slice(closeIndex + 1), seen);
    return {
      value: expr.slice(0, start) + replacement + rest.value,
      cyclic: cyclic || rest.cyclic,
    };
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
    let value = rawValue;
    let cyclic = false;
    try {
      if (findVarCall(rawValue) !== -1) {
        const substituted = substitute(rawValue, seen);
        value = substituted.value;
        cyclic = substituted.cyclic;
      }
    } finally {
      seen.delete(name);
    }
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
