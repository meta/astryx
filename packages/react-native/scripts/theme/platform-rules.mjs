// Copyright (c) Meta Platforms, Inc. and affiliates.

// Platform adaptation rules, written the way a theme declares them (`defineTheme({adaptations: {rules: [...]}})`): each
// rule is `{when, tokens}`, `when` naming the conditions (here `platform: 'ios' | 'android'`, the Astryx surface the
// theme runs on) and `tokens` the CSS custom properties it sets. The generator resolves them exactly as it resolves the
// rules a theme package declares (generate-rn-theme.mjs `themeRules`), after the theme's own rules.
//
// On iOS and Android Neutral's control heights are sm/md/lg 28/36/44, Button's own md height is 34.333 (103/3; other md
// controls keep 36), and its text roles (heading-1 to heading-6, large, body, label, supporting, code) use the theme's
// touch values at every width: each role's size and line height are read
// from the theme's coarse-pointer rule when the rules are built, so they always equal what Neutral uses on touch screens
// on the web. Colours, typefaces, weights, radii, spacing and the display roles stay the theme's; the web adds no rule.
//
// A theme package that declares its own rule for a platform replaces the rule listed here for that platform: these rules
// stand in until the theme carries them.

/** The platform values a `when.platform` may name: the Astryx surface (a native app on iOS or Android, or the web). */
export const ADAPTATION_PLATFORMS = ['ios', 'android', 'web'];

/** The text roles a platform rule with `text: 'touch'` sets, each by size and line height. */
export const TOUCH_TEXT_ROLES = ['heading-1', 'heading-2', 'heading-3', 'heading-4', 'heading-5', 'heading-6', 'large', 'body', 'label', 'supporting', 'code'];

/** Neutral's control heights on iOS and Android (sm/md/lg), and Button's own md height (`size.buttonMd`). */
const NEUTRAL_ELEMENTS = {
  '--size-element-sm': '28px',
  '--size-element-md': '36px',
  '--size-element-lg': '44px',
  '--size-button-md': 'calc(103px / 3)',
};

/** Neutral on iOS: the heights above and the theme's touch type. */
const NEUTRAL_IOS = {when: {platform: 'ios'}, text: 'touch', tokens: NEUTRAL_ELEMENTS};

/** Neutral on Android: the heights above and the theme's touch type. */
const NEUTRAL_ANDROID = {when: {platform: 'android'}, text: 'touch', tokens: NEUTRAL_ELEMENTS};

/** The platform rules per theme, by generated name, in emit order. Other published themes keep core's sizes and type on phones. */
export const PLATFORM_RULES = {
  neutral: [NEUTRAL_IOS, NEUTRAL_ANDROID],
};

/**
 * The theme's touch type as custom properties: every role in TOUCH_TEXT_ROLES, size and line height, as the theme's
 * coarse-pointer rules (no platform; later rules win) set it, with the `var()` references those rules define resolved to
 * their values, so the result reads the same wherever it is applied. Fails when the theme has no coarse-pointer rule or
 * that rule leaves a role out.
 */
export function touchTextTokens(themeName, rules) {
  const touch = rules.filter(rule => rule.when?.pointer === 'coarse' && rule.when?.platform === undefined);
  if (!touch.length) throw new Error(`${themeName}: a platform rule takes the theme's touch type, but the theme declares no coarse-pointer rule`);
  const defined = Object.assign({}, ...touch.map(rule => rule.tokens ?? {}));
  const resolve = value => {
    let text = String(value);
    for (let guard = 0; guard < 20 && /var\(--[\w-]+\)/.test(text); guard += 1) {
      const next = text.replace(/var\((--[\w-]+)\)/g, (whole, name) => (defined[name] !== undefined ? defined[name] : whole));
      if (next === text) break;
      text = next;
    }
    return text;
  };
  const tokens = {};
  for (const role of TOUCH_TEXT_ROLES) {
    for (const part of ['size', 'leading']) {
      const name = `--text-${role}-${part}`;
      if (defined[name] === undefined) throw new Error(`${themeName}: the theme's coarse-pointer rule sets no ${name}`);
      tokens[name] = resolve(defined[name]);
    }
  }
  return tokens;
}

/**
 * A theme's adaptation rules in apply order: the theme's own (`definition.__adaptationRules`, core's compiled form),
 * then the platform rules above for every platform the theme does not already declare a rule for. A listed rule with
 * `text: 'touch'` comes back with the theme's touch type (touchTextTokens) added to its tokens.
 */
export function themeRules(themeName, definition) {
  const own = definition?.__adaptationRules ?? [];
  const declared = new Set(own.map(rule => rule.when?.platform).filter(platform => platform !== undefined));
  const listed = (PLATFORM_RULES[themeName] ?? []).filter(rule => !declared.has(rule.when.platform));
  return [
    ...own,
    ...listed.map(({text, ...rule}) => (text === 'touch' ? {...rule, tokens: {...touchTextTokens(themeName, own), ...rule.tokens}} : rule)),
  ];
}
