// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loweredScheme.ts
 * @input A theme's component CSS and its name
 * @output `generateLoweredSchemeCSS`, the rules that declare a theme's
 *   scheme-dependent tokens again for a bundler that lowers `light-dark()`,
 *   and `SCHEME_PROBE_CONDITION`, the condition Core's stylesheet shares
 * @position Theme compilation; runtime Theme and `astryx theme build` both
 *   call it, so a lowered page with no color scheme gets light values
 */

/**
 * True only where a bundler has lowered `light-dark()`: Core's probe then
 * holds both of its sides, with or without the space a minifier removes.
 */
export const SCHEME_PROBE_CONDITION =
  '(style(--_astryx-scheme-probe: #010203 #040506) or style(--_astryx-scheme-probe: #010203#040506))';

/**
 * Under a lowered `light-dark()`, a token keeps the switch values of the
 * element that declares it. Where the page declares no scheme, these rules
 * declare the theme's scheme-dependent root tokens (a `light-dark()`, or a
 * reference to such a token of the theme) again on the body's children,
 * where Core's stylesheet sets light switches, with the `@media` and
 * `@supports` conditions of each root rule. Core's stylesheet declares its
 * own listed defaults again. `css` is the theme's component CSS; the rules
 * belong in `astryx-theme`.
 */
export function generateLoweredSchemeCSS(
  css: string,
  themeName: string,
): string {
  const theme = `[data-astryx-theme="${themeName}"]`;
  const stack: string[] = [];
  const blocks: [conditions: string[], body: string][] = [];
  let start = 0;
  for (const {0: brace, index = 0} of css.matchAll(/[{}]/g)) {
    const text = css.slice(start, index);
    if (brace === '{') {
      stack.push(text.split(/[;}]/).pop()?.trim() ?? '');
    } else {
      if (
        /^:scope(:where\(\[data-astryx-theme\]\))?$/.test(stack.pop() ?? '') &&
        stack.some(entry => entry.startsWith(`@scope (${theme})`))
      ) {
        blocks.push([
          stack.filter(entry => /^@(media|supports)/.test(entry)),
          text,
        ]);
      }
    }
    start = index + 1;
  }
  const dependent = new Set<string>();
  const declarations = (body: string) =>
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]*?)\s*(?:;|$)/g)].filter(
      ([, , value]) =>
        value.includes('light-dark(') ||
        [...value.matchAll(/var\((--[\w-]+)/g)].some(([, ref]) =>
          dependent.has(ref),
        ),
    );
  // A reference can name a token declared later, so repeat until stable.
  for (let size = -1; size !== dependent.size;) {
    size = dependent.size;
    for (const [conditions, body] of blocks) {
      if (conditions.length === 0) {
        for (const [, name] of declarations(body)) {
          dependent.add(name);
        }
      }
    }
  }
  const rules = blocks.flatMap(([conditions, body]) => {
    const tokens = declarations(body).map(([, n, v]) => `${n}: ${v};`);
    return tokens.length > 0
      ? [
          [...conditions, `:where(html${theme}) > body > *`].reduceRight(
            (inner, prelude) => `${prelude} { ${inner} }`,
            tokens.join(' '),
          ),
        ]
      : [];
  });
  return rules.length > 0
    ? `@container ${SCHEME_PROBE_CONDITION} {\n@container not (style(--lightningcss-light) or style(--lightningcss-dark)) {\n${rules.join('\n')}\n}\n}`
    : '';
}
