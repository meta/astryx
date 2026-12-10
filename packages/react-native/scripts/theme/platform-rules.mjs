// Copyright (c) Meta Platforms, Inc. and affiliates.

// Platform adaptation rules, written the way a theme declares them (`defineTheme({adaptations: {rules: [...]}})`): each
// rule is `{when, tokens}`, `when` naming the conditions (here `platform: 'ios' | 'android'`, the Astryx surface the
// theme runs on) and `tokens` the CSS custom properties it sets. The generator resolves them exactly as it resolves the
// rules a theme package declares (generate-rn-theme.mjs `themeRules`), after the theme's own rules.
//
// On iOS and Android, at every width, Neutral's control heights and text roles follow the platform: the default (md)
// control is the platform's regular control and lg one step larger; each text role takes the platform's default text
// style (iOS text styles at the default Dynamic Type size, Material 3's type scale). Colours, typefaces, weights, radii and
// spacing stay the theme's; the display roles (display-2 is the navigation large title) keep the theme's touch values; the
// web adds no rule (docs/architecture/proposals/neutral-mobile-sizing.md).
//
// A theme package that declares its own rule for a platform replaces the rule listed here for that platform: these rules
// stand in until the theme carries them.

/** The platform values a `when.platform` may name: the Astryx surface (a native app on iOS or Android, or the web). */
export const ADAPTATION_PLATFORMS = ['ios', 'android', 'web'];

/** Neutral on iOS: UIKit control heights (UIButton small / medium (35; UITextField 36) / a step above) and Apple's text styles. */
const NEUTRAL_IOS = {
  when: {platform: 'ios'},
  tokens: {
    '--size-element-sm': '28px',
    '--size-element-md': '36px',
    '--size-element-lg': '44px',
    '--text-heading-1-size': '1.75rem', '--text-heading-1-leading': '1.2143', // 28/34 Title 1
    '--text-heading-2-size': '1.375rem', '--text-heading-2-leading': '1.2727', // 22/28 Title 2
    '--text-heading-3-size': '1.25rem', '--text-heading-3-leading': '1.25', // 20/25 Title 3
    '--text-heading-4-size': '1.0625rem', '--text-heading-4-leading': '1.2941', // 17/22 Headline
    '--text-heading-5-size': '0.9375rem', '--text-heading-5-leading': '1.3333', // 15/20 Subheadline
    '--text-heading-6-size': '0.8125rem', '--text-heading-6-leading': '1.3846', // 13/18 Footnote
    '--text-large-size': '1.25rem', '--text-large-leading': '1.25', // 20/25 Title 3
    '--text-body-size': '1.0625rem', '--text-body-leading': '1.2941', // 17/22 Body
    '--text-label-size': '1.0625rem', '--text-label-leading': '1.2941', // 17/22 Body (button and row words)
    '--text-supporting-size': '0.9375rem', '--text-supporting-leading': '1.3333', // 15/20 Subheadline
    '--text-code-size': '1rem', '--text-code-leading': '1.3125', // 16/21 Callout
  },
};

/** Neutral on Android: Material 3 control heights (small / common / touch target) and type roles. */
const NEUTRAL_ANDROID = {
  when: {platform: 'android'},
  tokens: {
    '--size-element-sm': '32px',
    '--size-element-md': '40px',
    '--size-element-lg': '48px',
    '--text-heading-1-size': '1.75rem', '--text-heading-1-leading': '1.2857', // 28/36 Headline medium
    '--text-heading-2-size': '1.5rem', '--text-heading-2-leading': '1.3333', // 24/32 Headline small
    '--text-heading-3-size': '1.375rem', '--text-heading-3-leading': '1.2727', // 22/28 Title large
    '--text-heading-4-size': '1rem', '--text-heading-4-leading': '1.5', // 16/24 Title medium
    '--text-heading-5-size': '0.875rem', '--text-heading-5-leading': '1.4286', // 14/20 Title small
    '--text-heading-6-size': '0.75rem', '--text-heading-6-leading': '1.3333', // 12/16 Label medium
    '--text-large-size': '1.375rem', '--text-large-leading': '1.2727', // 22/28 Title large
    '--text-body-size': '1rem', '--text-body-leading': '1.5', // 16/24 Body large
    '--text-label-size': '0.875rem', '--text-label-leading': '1.4286', // 14/20 Label large (button and tab words)
    '--text-supporting-size': '0.875rem', '--text-supporting-leading': '1.4286', // 14/20 Body medium
    '--text-code-size': '1rem', '--text-code-leading': '1.5', // 16/24 Body large
  },
};

/** The platform rules per theme, by generated name, in emit order. Other published themes keep core's sizes and type on phones. */
export const PLATFORM_RULES = {
  neutral: [NEUTRAL_IOS, NEUTRAL_ANDROID],
};

/**
 * A theme's adaptation rules in apply order: the theme's own (`definition.__adaptationRules`, core's compiled form),
 * then the platform rules above for every platform the theme does not already declare a rule for.
 */
export function themeRules(themeName, definition) {
  const own = definition?.__adaptationRules ?? [];
  const declared = new Set(own.map(rule => rule.when?.platform).filter(platform => platform !== undefined));
  return [...own, ...(PLATFORM_RULES[themeName] ?? []).filter(rule => !declared.has(rule.when.platform))];
}
