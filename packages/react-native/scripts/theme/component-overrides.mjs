// Copyright (c) Meta Platforms, Inc. and affiliates.

// Theme component overrides for the build-time theme generator (DECISIONS I13; proposal B §5.6 / FR10).
//
// Upstream, each ThemeDefinition carries `components`: `{<kebab target>: {<style key>: {<css property>: value,
// <pseudo>: {...}}}}`. Core lowers each entry to `.astryx-<target><[data-prop="value"]…>` rules in the theme's CSS
// layer (core src/theme/generateThemeRules.ts generateComponentRules, src/utils/parseStyleKey.ts). Here each entry is
// converted to React Native data the runtime merges as the component's last style layer
// (src/theme/componentOverrides.ts):
//
//   rule key `base`                         → when {}
//   rule key `variant:secondary+size:sm`    → when {variant: 'secondary', size: 'sm'}
//   rule key `selected` (a bare state)      → when {selected: 'true'}
//   pseudo `:active`, `[data-astryx-press…]` → when {pressed: 'true'}
//   pseudo `:disabled`                       → when {disabled: 'true'}
//   pseudo `:not(.astryx-input-group *)`     → when {inputGroup: 'false'}
//   pseudo `:hover…`                         → reported unsupported (no pointer hover on a touch screen)
//
// Each declaration goes to one slot of the rule: `root` (the component's frame), `text` (its words), `icon` (its status
// glyph tint), `track` (Switch/ProgressBar track) or `scope` (a token patch for the component's descendants: a CSS custom
// property such as Card's `--color-text-primary` that children inherit). Values:
//   `var(--token)`            → `$<token path>` (resolved at runtime against the current tokens, so media and adaptation
//                               layers flow through), e.g. `var(--radius-full)` → '$radius.full'
//   `9999px` border radius    → '$radius.full' when it equals the theme's `radius.full` (else the literal 9999)
//   px/rem lengths            → dp numbers (`1.5px` stays 1.5)
//   literal colours           → `#rrggbbaa`, or {light, dark} for `light-dark()`; listed in the report's `literals`
//   `color-mix(in srgb, currentColor N%, transparent)` → {currentColor: N/100} (the component's word colour faded)
//   font stacks               → string arrays, walked by the provider's font registry at runtime
// Anything React Native cannot draw is listed in the report's `unsupported`; nothing is dropped silently, and an
// unclassified declaration fails the run. `heading`/`text` declarations that restate exactly what `textStyle()` already
// draws from the same tokens (core's expandTypeScale output) are listed in `equivalent`.
//
// Build-time only: nothing under src/ imports this file.
import {isColor, toColor, toFamilies, toPoints, toShadow, toWeight} from './css-values.mjs';

const MODES = ['light', 'dark'];
const camel = text => text.replace(/-([a-z0-9])/g, (_, char) => char.toUpperCase());

/** Upstream kebab target → the React Native target name the runtime and components use. */
export const pascal = target => camel(target).replace(/^./, char => char.toUpperCase());

/**
 * Every React Native target the runtime accepts (src/theme/generated/componentTargets.ts is emitted from it) and the
 * library component that reads it. An upstream target outside this list is reported as unsupported.
 */
export const RN_TARGETS = {
  Badge: 'Badge',
  Banner: 'Banner',
  Button: 'Button, IconButton, ToggleButton (core renders both through Button)',
  Card: 'Card, ClickableCard, SelectableCard (core renders both through Card)',
  ComplexSelector: 'ComplexSelector (selector trigger)',
  DateInput: 'DateInput (field box)',
  Field: 'Field (root)',
  FieldStatus: 'FieldStatus',
  Heading: 'Heading',
  InputGroup: 'InputGroup (group frame: the border and fill its members share)',
  InputGroupText: 'InputGroupText (addon box and its divider)',
  MultiSelector: 'MultiSelector (selector trigger)',
  NumberInput: 'NumberInput (field box)',
  ProgressBar: 'ProgressBar',
  ProgressBarFill: 'ProgressBar (fill)',
  ProgressBarMark: 'ProgressBar (marks)',
  ProgressBarTrack: 'ProgressBar (track)',
  Section: 'Section',
  SegmentedControl: 'SegmentedControl',
  SegmentedControlItem: 'SegmentedControlItem',
  Selector: 'Selector (selector trigger)',
  Switch: 'Switch',
  Text: 'Text',
  TextArea: 'TextArea (field box)',
  TextInput: 'TextInput (field box)',
  TimeInput: 'TimeInput (field box)',
  Tokenizer: 'Tokenizer (field box)',
  TopNavHeading: 'TopNavHeading',
  TopNavItem: 'TopNavItem',
  Typeahead: 'Typeahead (field box)',
};

const STATUS = '(info|success|warning|error)';
const FIELD_ROLES = [
  [new RegExp(`^--color-border-${STATUS}$`), 'root', 'borderColor', 'status'],
  [new RegExp(`^--color-icon-${STATUS}$`), 'icon', 'color', 'status'],
];

/**
 * Component-scoped CSS custom properties → the slot and property that read them. Each mapping follows the core component
 * that reads the variable (Banner's status surface, the input wrapper's status border and glyph, Switch's off track,
 * ProgressBar's track; Card's and TopNavHeading's words inherit `--color-text-*`). The fourth member names the
 * selection axis whose value must appear in the variable (a status rule sets only its own status colours).
 */
const CUSTOM_PROPERTY_ROLES = {
  Banner: [
    [new RegExp(`^--color-${STATUS}-muted$`), 'root', 'backgroundColor', 'status'],
    [new RegExp(`^--color-on-${STATUS}-muted$`), 'text', 'color', 'status'],
  ],
  ComplexSelector: FIELD_ROLES,
  DateInput: FIELD_ROLES,
  MultiSelector: FIELD_ROLES,
  NumberInput: FIELD_ROLES,
  Selector: FIELD_ROLES,
  TextArea: FIELD_ROLES,
  TextInput: FIELD_ROLES,
  TimeInput: FIELD_ROLES,
  Tokenizer: FIELD_ROLES,
  Typeahead: FIELD_ROLES,
  Switch: [[/^--color-background-gray$/, 'track', 'backgroundColor']],
  ProgressBar: [[/^--color-background-muted$/, 'track', 'backgroundColor']],
  Card: [
    [/^--color-text-primary$/, 'scope', 'color.textPrimary'],
    [/^--color-text-secondary$/, 'scope', 'color.textSecondary'],
  ],
  TopNavHeading: [[/^--color-text-primary$/, 'text', 'color']],
};

/** CSS property (camelCase, as upstream authors it) → [slot, RN style property, value kind]. */
const PROPERTIES = {
  backgroundColor: ['root', 'backgroundColor', 'color'],
  borderColor: ['root', 'borderColor', 'color'],
  borderWidth: ['root', 'borderWidth', 'length'],
  borderStyle: ['root', 'borderStyle', 'borderStyle'],
  borderRadius: ['root', 'borderRadius', 'radius'],
  padding: ['root', 'padding', 'length'],
  paddingBlock: ['root', 'paddingVertical', 'length'],
  paddingInline: ['root', 'paddingHorizontal', 'length'],
  height: ['root', 'minHeight', 'length'],
  boxShadow: ['root', 'boxShadow', 'shadow'],
  color: ['text', 'color', 'color'],
  fontFamily: ['text', 'fontFamily', 'family'],
  fontWeight: ['text', 'fontWeight', 'weight'],
  fontSize: ['text', 'fontSize', 'length'],
  lineHeight: ['text', 'lineHeight', 'leading'],
};

/** Approximations the conversion makes, by CSS property. */
const APPROXIMATIONS = {
  height: 'height → minHeight: a fixed height would clip words grown with the text-size setting (no caps)',
};

const typeOfRule = key => {
  let match = key.match(/^level:([1-6])$/);
  if (match) return `heading${match[1]}`;
  match = key.match(/^type:(body|large|label|supporting|code|display-[123])$/);
  return match ? match[1].replace('-', '') : null;
};
const roleOfType = type => (type === 'code' ? 'code' : /^(heading|display)/.test(type) ? 'heading' : 'body');

/** A heading/text declaration that restates what textStyle() draws for the rule's type from the same token. */
function isTypeRampEquivalent(target, key, property, value) {
  if (target !== 'heading' && target !== 'text') return false;
  const type = typeOfRule(key);
  if (!type) return false;
  const kebabType = type.replace(/^(heading|display)(\d)$/, '$1-$2');
  const expected = {
    fontFamily: `var(--font-family-${roleOfType(type)})`,
    fontSize: `var(--text-${kebabType}-size)`,
    lineHeight: `var(--text-${kebabType}-leading)`,
    fontWeight: `var(--text-${kebabType}-weight)`,
  }[property];
  return expected !== undefined && String(value).trim() === expected;
}

/** Rule key → `when` record (core parseStyleKey: `prop:value` parts joined by `+`; a bare part is a state). */
export function whenOf(key) {
  if (key === 'base') return {};
  const when = {};
  for (const part of key.split('+')) {
    const at = part.indexOf(':');
    if (at < 0) when[camel(part)] = 'true';
    else when[camel(part.slice(0, at))] = part.slice(at + 1);
  }
  return when;
}

/** Pseudo selector → extra `when` members, or a reason it cannot be expressed. */
function pseudoCondition(pseudo) {
  const text = pseudo.trim();
  if (/^:hover/.test(text)) return {unsupported: 'hover-only: a touch screen has no pointer hover (the press feedback stays the library\'s)', kind: 'hover'};
  if (text === ':active' || /^\[data-astryx-press(="on")?\]$/.test(text)) return {when: {pressed: 'true'}};
  if (text === ':disabled') return {when: {disabled: 'true'}};
  if (text === ':not(.astryx-input-group *)') return {when: {inputGroup: 'false'}};
  return {unsupported: `selector ${text} has no React Native state`};
}

const flatten = value => JSON.stringify(value);

/**
 * Converts one theme's `components` (resolved by defineTheme) into {components, report}.
 * `context` = {tokenPath(name) → 'color.textGreen' | undefined (the RN token a custom property converts to),
 * radiusFull: number (the theme's light `radius.full`)}.
 */
export function convertComponentOverrides(components, context) {
  const out = {};
  const report = {unsupported: [], literals: [], equivalent: [], approximations: []};
  // `kind` (round T1, read by the doc site's About): `hover` (a pointer-hover rule), `computed` (a calc()/color-mix()/
  // var() expression), `unmapped` (no React Native target, part, property or state for it).
  const unsupported = (target, rule, property, value, reason, kind = 'unmapped') => report.unsupported.push({target, rule, property, value: String(value), reason, kind});

  /** A CSS value of `kind` → the RN value, or {error}. Records literal colours. */
  const convertValue = (kind, raw, target, rule, property) => {
    const text = String(raw).trim();
    const ref = text.match(/^var\((--[\w-]+)\)$/);
    if (ref) {
      const tokenPath = context.tokenPath(ref[1]);
      // A family token names a stack: the runtime walks the stack the reference resolves to.
      return tokenPath ? {value: `$${tokenPath}`} : {error: `${ref[1]} is not a React Native token`};
    }
    if (kind === 'color') {
      if (text === 'transparent') return {value: 'transparent'};
      const mix = text.match(/^color-mix\(in srgb,\s*currentColor\s+(\d+(?:\.\d+)?)%,\s*transparent\)$/);
      if (mix) return {value: {currentColor: Number(mix[1]) / 100}};
      if (/var\(|calc\(|color-mix\(/.test(text)) return {error: 'a computed colour React Native cannot express', computed: true};
      const sides = MODES.map(mode => (isColor(text, mode) ? toColor(text, mode) : null));
      if (sides.includes(null)) return {error: 'not a colour'};
      const value = sides[0] === sides[1] ? sides[0] : {dark: sides[1], light: sides[0]};
      report.literals.push({target, rule, property, value});
      return {value};
    }
    if (/var\(|calc\(|light-dark\(/.test(text)) return {error: 'a computed value React Native cannot express', computed: true};
    try {
      if (kind === 'length') return {value: toPoints(text)};
      if (kind === 'radius') {
        const points = toPoints(text);
        // The CSS pill idiom (`9999px`) is the theme's `radius.full` only where that token is the same pill; a theme
        // whose radius.full is 0 (Y2K) keeps the literal pill it asked for.
        return {value: points > 0 && points === context.radiusFull ? '$radius.full' : points};
      }
      if (kind === 'borderStyle') return ['solid', 'dashed', 'dotted'].includes(text) ? {value: text} : {error: `border style ${text}`};
      if (kind === 'shadow') {
        const shadow = toShadow(text, 'light');
        if (flatten(shadow) !== flatten(toShadow(text, 'dark'))) return {error: 'a mode-dependent shadow'};
        return {value: shadow};
      }
      if (kind === 'family') return {value: toFamilies(text)};
      if (kind === 'weight') return {value: toWeight(text)};
      if (kind === 'leading') return {error: 'a unitless line height outside the type ramp'};
    } catch (error) {
      return {error: error.message};
    }
    return {error: `no converter for ${kind}`};
  };

  for (const [target, rules] of Object.entries(components ?? {})) {
    const rnTarget = pascal(target);
    const known = Object.hasOwn(RN_TARGETS, rnTarget);
    const converted = [];
    for (const [key, styles] of Object.entries(rules)) {
      const base = whenOf(key);
      const groups = [{when: base, declarations: [], pseudo: null}];
      for (const [property, value] of Object.entries(styles)) {
        if (property.startsWith(':') || property.startsWith('[')) {
          const condition = pseudoCondition(property);
          if (condition.unsupported) {
            for (const [inner, innerValue] of Object.entries(value)) unsupported(target, key, `${property} ${inner}`, innerValue, condition.unsupported, condition.kind);
            continue;
          }
          groups.push({when: {...base, ...condition.when}, declarations: Object.entries(value), pseudo: property});
        } else groups[0].declarations.push([property, value]);
      }
      for (const group of groups) {
        const rule = {when: group.when};
        const label = group.pseudo ? `${key} ${group.pseudo}` : key;
        for (const [property, value] of group.declarations) {
          if (!known) {
            unsupported(target, label, property, value, 'no React Native component draws this target');
            continue;
          }
          if (isTypeRampEquivalent(target, key, property, value)) {
            report.equivalent.push({target, rule: label, property, value: String(value)});
            continue;
          }
          let slot;
          let rnProperty;
          let kind;
          if (property.startsWith('--')) {
            const role = (CUSTOM_PROPERTY_ROLES[rnTarget] ?? []).find(([pattern]) => pattern.test(property));
            if (!role) {
              unsupported(target, label, property, value, 'no React Native part of this component reads this custom property');
              continue;
            }
            const [pattern, roleSlot, roleProperty, axis] = role;
            if (axis !== undefined && property.match(pattern)[1] !== group.when[axis]) {
              unsupported(target, label, property, value, `not read under this selection (the component reads the ${axis} it is drawn with)`);
              continue;
            }
            [slot, rnProperty, kind] = [roleSlot, roleProperty, 'color'];
          } else if (PROPERTIES[property]) {
            [slot, rnProperty, kind] = PROPERTIES[property];
          } else {
            unsupported(target, label, property, value, 'no React Native style property');
            continue;
          }
          const result = convertValue(kind, value, target, label, property);
          if (result.error) {
            unsupported(target, label, property, value, result.error, result.computed ? 'computed' : 'unmapped');
            continue;
          }
          if (APPROXIMATIONS[property]) report.approximations.push({target, rule: label, property, value: String(value), note: APPROXIMATIONS[property]});
          rule[slot] ??= {};
          rule[slot][rnProperty] = result.value;
        }
        if (Object.keys(rule).length > 1) converted.push(rule);
      }
    }
    if (!converted.length) continue;
    // CSS specificity: a rule with more selector parts wins regardless of order; equal ones keep source order.
    const ordered = converted.map((rule, index) => ({rule, index})).sort((a, b) => Object.keys(a.rule.when).length - Object.keys(b.rule.when).length || a.index - b.index);
    out[rnTarget] = ordered.map(entry => entry.rule);
  }
  return {components: out, report};
}

/** Counts per theme for tests and the report: {rules, declarations, targets}. */
export function countOverrides(components) {
  let rules = 0;
  let declarations = 0;
  for (const list of Object.values(components)) {
    for (const rule of list) {
      rules += 1;
      for (const [slot, value] of Object.entries(rule)) if (slot !== 'when') declarations += Object.keys(value).length;
    }
  }
  return {targets: Object.keys(components).sort(), rules, declarations};
}
