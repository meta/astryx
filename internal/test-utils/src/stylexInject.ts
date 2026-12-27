// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file stylexInject.ts
 * @input Each CSS rule the StyleX babel plugin injects at runtime in tests
 * @output The `inject` that vitest.config.mts names as the plugin's
 *   `runtimeInjection`: StyleX's own, plus every rule StyleX's dev runtime
 *   drops because it keys the rule by an at-rule's prelude alone, inserted
 *   into a sheet of its own; and every jsdom sheet gets its rules without
 *   StyleX's `:not(#\#)` specificity padding
 * @position Test setup only; production CSS comes from the build
 *   (`processStylexRules`), which keeps every rule
 *
 * StyleX 0.19.2's dev runtime keys each rule it has inserted
 * (`getSeenRuleKey` in `lib/es/inject.mjs`, which it does not export; copied
 * below as `seenRuleKey`) and inserts a rule only once per key. A conditional
 * rule (`@media`, `@supports` or `@container`, with any number of
 * conditions) is keyed by its prelude plus the key of the rule inside it. Any
 * other at-rule, such as `@starting-style`, is keyed by its prelude alone.
 *
 * jsdom then gets only the first rule written under such a key, and a test
 * that reads a later one reads nothing. This module inserts each of those
 * later rules itself, once, after StyleX's own sheet. The one exception is the
 * group last-member rule, which the test setup keeps out of jsdom
 * (jsdomRefusedRules.ts).
 *
 * Remove this module once StyleX keys every rule by its own selector.
 *
 * SYNC: When modified, update this header, /vitest.config.mts and
 * /internal/test-utils/src/README.md
 */

import inject from '@stylexjs/stylex/lib/stylex-inject';
import {GROUP_LAST_MEMBER} from './jsdomRefusedRules';

type InjectArgs = Parameters<typeof inject>[0];

// StyleX's runtime pads a rule's selector with `:not(#\#)` for each priority
// level, so that in a browser a later level wins by specificity. jsdom's
// cascade ignores specificity (rules apply in sheet order; see
// `getCascadedPropertyValue` in jsdom's style-rules.js), so in jsdom the
// padding changes no computed style, only matching cost: every
// getComputedStyle, which each role-and-name query calls, matches it against
// every element. The padding is dropped before a rule reaches a jsdom sheet.
// It still decides which rule an element with the id `#` matches; no test
// renders one.
const PADDING = ':not(#\\#)';
const UNPADDED = Symbol.for('astryx.stylexUnpaddedInsertRule');
if (typeof CSSStyleSheet !== 'undefined') {
  const proto = CSSStyleSheet.prototype as CSSStyleSheet &
    Record<symbol, boolean | undefined>;
  if (proto[UNPADDED] !== true) {
    const insertRule = proto.insertRule;
    proto.insertRule = function (rule: string, index?: number): number {
      return insertRule.call(
        this,
        rule.includes(PADDING) ? rule.replaceAll(PADDING, '') : rule,
        index,
      );
    };
    proto[UNPADDED] = true;
  }
}

// StyleX 0.19.2's `getSeenRuleKey`, as written in `lib/es/inject.mjs`.
const SELECTOR = /\s*([,])\s*/g;
const CONDITIONAL = /^@(media|supports|container)\b[^{]*\{/;
function seenRuleKey(cssText: string): string | null {
  if (CONDITIONAL.test(cssText)) {
    const index = cssText.indexOf('{');
    const query = cssText.substring(0, index).trim();
    const next = seenRuleKey(cssText.substring(index + 1).trim());
    const inner =
      next != null && next !== '' ? next.replace(SELECTOR, '$1') : '';
    return `${query} { ${inner}`;
  }
  const selector = cssText.split('{')[0].trim();
  return selector !== '' ? selector.replace(SELECTOR, '$1') : null;
}

/** Whether StyleX keys `cssText` by an at-rule's prelude, not a selector. */
function keyedByPrelude(cssText: string): boolean {
  let rest = cssText;
  while (CONDITIONAL.test(rest)) {
    rest = rest.slice(rest.indexOf('{') + 1).trim();
  }
  return rest.startsWith('@');
}

// The keys StyleX has inserted a rule under, every rule under such a key that
// is in the page (the first, which StyleX inserted, and this module's), and
// this module's sheet. They live on globalThis: `vi.resetModules()` loads this
// module again, but StyleX's injector keeps its keys, so a record kept in
// module state would insert restored rules again and lose a later rule
// imported first after a reset.
interface InjectRecord {
  readonly keys: Set<string>;
  readonly present: Set<string>;
  sheet: CSSStyleSheet | null;
}
const RECORD = Symbol.for('astryx.stylexTestInject');
const record: InjectRecord = ((
  globalThis as unknown as Record<symbol, InjectRecord | undefined>
)[RECORD] ??= {keys: new Set(), present: new Set(), sheet: null});
const {keys, present} = record;

function ownSheet(): CSSStyleSheet | null {
  if (typeof document === 'undefined') {
    return null;
  }
  if (record.sheet == null || !(record.sheet.ownerNode?.isConnected ?? false)) {
    const style = document.createElement('style');
    style.setAttribute('data-stylex-test-inject', '');
    document.head.append(style);
    record.sheet = style.sheet;
  }
  return record.sheet;
}

export default function stylexTestInject(args: InjectArgs): string {
  const text = inject(args);
  if (text === '' || !keyedByPrelude(text)) {
    return text;
  }
  const key = seenRuleKey(text);
  if (key == null) {
    return text;
  }
  if (!keys.has(key)) {
    // The first rule under this key: StyleX inserted it.
    keys.add(key);
    present.add(text);
    return text;
  }
  if (present.has(text) || text.includes(GROUP_LAST_MEMBER)) {
    return text;
  }
  present.add(text);
  const target = ownSheet();
  target?.insertRule(text, target.cssRules.length);
  return text;
}
