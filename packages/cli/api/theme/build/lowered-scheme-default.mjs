// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The light default that lowered `light-dark()` values need on a page
 *   that declares no color scheme.
 * @input None.
 * @output `LOWERED_SCHEME_DEFAULT_CSS`, the rule a theme bundle with
 *   `light-dark()` values emits once.
 * @position Used by the standalone and family theme builds. A bundler that
 *   lowers `light-dark()` (lightningcss, in Vite and Next.js) writes each value
 *   as `var(--lightningcss-light, <light>) var(--lightningcss-dark, <dark>)`
 *   and defines the two switches only where the CSS declares `color-scheme`.
 *   With no definition, the value is two colors, which is invalid, so the
 *   color drops out. The rule defines the light switches, which is what a
 *   native `light-dark()` resolves to when the page declares no scheme. It
 *   sets no `color-scheme`, so the host's own scheme stays as it is.
 *   It sits in a sublayer of `reset`, the first layer: every rule in `reset`
 *   itself (`reset.css`), in a later layer, or in no layer wins over it, in
 *   any load order. So each `color-scheme` the page, `reset.css` or a mode pin
 *   declares keeps its own switches.
 */

export const LOWERED_SCHEME_DEFAULT_CSS = `@layer reset {
  @layer lowered-scheme-default {
    :where(:root) { --lightningcss-light: initial; --lightningcss-dark: ; }
  }
}`;
