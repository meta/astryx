// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme component overrides at runtime (DECISIONS I13; proposal B §5.6; rn-library.md section 3.3).
 *
 *   const o = useComponentOverrides('Button', {variant, size, disabled: isDisabled});
 *   style={[s.root, s.size[size], s.fill[variant], o.root, baseProps.style]}   // theme intent after the component's own
 *
 * Rules come from three layers, in order (later wins): the theme's generated `components`, the provider's
 * `nativeTheme.components`, then the provider's `components`. A rule applies when every member of its `when` equals the
 * selection (values compared as strings; a state flag as 'true'/'false'). Token references ('$color.textGreen') resolve
 * against the current tokens, so a MediaTheme side or an adaptation layer flows through; a {light, dark} literal takes
 * the current side; {currentColor} fades the resolved word colour (the rule's own, else `options.currentColor`).
 * A family or weight override is walked through the provider's font registry at the component's weight
 * (`options.fontWeight`) in the role's stack (`options.family`, default body).
 *
 * Disabled: while `selection.disabled` is true, fill and ink overrides (backgroundColor, color) are not applied, so the
 * component's disabled colours stay (core dims a disabled control with opacity over the themed colours; this library
 * draws disabled with tokens, never opacity). Shape (radius, border width and colour, padding) still applies.
 *
 * Every state a component supports is in its selection, also at rest (`pressed: false`): in development, a rule on a
 * member the selection leaves out warns once, since it never applies.
 */
import React from 'react';
import type {
  ColorValue as RNColorValue,
  TextStyle,
  ViewStyle,
} from 'react-native';
import {
  COMPONENT_OVERRIDE_TARGETS,
  type ComponentOverrideTarget,
} from './generated/componentTargets';
import type {
  ColorValue,
  DeepPartial,
  FontWeightValue,
  Tokens,
} from './generated/Tokens';
import type {
  ComponentOverrideRule,
  OverrideColor,
  ThemeComponentOverrides,
} from './componentOverrideTypes';
import {
  AstryxContext,
  deepMerge,
  useAstryxContextValue,
  type AstryxContextValue,
} from './internal/state';
import type {FontResolver} from './fonts';

export type OverrideSelection = Readonly<
  Record<string, string | number | boolean | undefined>
>;

export interface ComponentOverrideOptions {
  /** The weight the component draws its words at; a family override is resolved at it. Default `font.weight.normal`. */
  readonly fontWeight?: FontWeightValue | undefined;
  /** The family role of the component's words; a weight override is resolved in its stack. Default 'body'. */
  readonly family?: 'body' | 'heading' | 'code' | undefined;
  /** The component's word colour, for a `{currentColor}` value when no rule sets `color`. */
  readonly currentColor?: RNColorValue | undefined;
}

/** Resolved override styles for one selection; each slot is undefined when no matching rule writes it. */
export interface ComponentOverrideStyles {
  readonly root: ViewStyle | undefined;
  /** Words; `color` is a resolved token or literal `#rrggbbaa` (React Native's `color` type, narrowed). */
  readonly text:
    (Omit<TextStyle, 'color'> & {readonly color?: ColorValue}) | undefined;
  readonly icon: {readonly color?: ColorValue} | undefined;
  readonly track: {readonly backgroundColor?: ColorValue} | undefined;
  /** Token patch for the component's descendants (ComponentTokenScope). */
  readonly scope: DeepPartial<Tokens> | undefined;
}

export const NO_OVERRIDES: ComponentOverrideStyles = Object.freeze({
  root: undefined,
  text: undefined,
  icon: undefined,
  track: undefined,
  scope: undefined,
});

const SLOTS = ['root', 'text', 'icon', 'track'] as const;
const DISABLED_DROPS = new Set(['backgroundColor', 'color']);

/** A shared part's `component` name (ControlBox, SelectorControl) as an override target, when it is one. */
export function overrideTargetOf(
  component: string,
): ComponentOverrideTarget | undefined {
  return (COMPONENT_OVERRIDE_TARGETS as readonly string[]).includes(component)
    ? (component as ComponentOverrideTarget)
    : undefined;
}

/** The rules for `name` from every layer, theme first. */
export function overrideRules(
  name: ComponentOverrideTarget | undefined,
  layers: readonly (ThemeComponentOverrides | undefined)[],
): readonly ComponentOverrideRule[] {
  const out: ComponentOverrideRule[] = [];
  if (name === undefined) {
    return out;
  }
  for (const layer of layers) {
    const rules = layer?.[name];
    if (rules) {
      out.push(...rules);
    }
  }
  return out;
}

export function ruleMatches(
  rule: ComponentOverrideRule,
  selection: OverrideSelection,
): boolean {
  for (const [key, value] of Object.entries(rule.when)) {
    const given = selection[key];
    if (given === undefined || String(given) !== value) {
      return false;
    }
  }
  return true;
}

const warned = new Set<string>();

/** `__DEV__` warns once per component and `when` member that the component never gives, so the rule never applies. */
function warnUnknownMembers(
  name: ComponentOverrideTarget | undefined,
  rules: readonly ComponentOverrideRule[],
  selection: OverrideSelection,
): void {
  if (!__DEV__ || name === undefined) {
    return;
  }
  for (const rule of rules) {
    for (const member of Object.keys(rule.when)) {
      const key = `${name}\u0000${member}`;
      if (member in selection || warned.has(key)) {
        continue;
      }
      warned.add(key);
      const given = Object.keys(selection).join(', ');
      console.warn(
        `${name}: a theme component override has \`when: {${member}: '${rule.when[member]}'}\`, which never applies: ${name} ${given === '' ? 'rules take only `when: {}`' : `rules can match ${given}`}.`,
      );
    }
  }
}

function tokenAt(tokens: Tokens, ref: string): unknown {
  let node: unknown = tokens;
  for (const part of ref.slice(1).split('.')) {
    if (typeof node !== 'object' || node === null) {
      return undefined;
    }
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

const hex2 = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, '0');

/** `#rrggbb[aa]` at `alpha` × its own alpha. */
export function fadeColor(color: string, alpha: number): ColorValue {
  const hex = color.replace('#', '');
  const own = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
  return `#${hex.slice(0, 6)}${hex2(own * alpha * 255)}`;
}

interface ResolveContext {
  readonly tokens: Tokens;
  readonly mode: 'light' | 'dark';
}

function resolveValue(
  value: unknown,
  context: ResolveContext,
  currentColor: RNColorValue | undefined,
): unknown {
  if (typeof value === 'string' && value.startsWith('$')) {
    const resolved = tokenAt(context.tokens, value);
    if (resolved === undefined) {
      throw new Error(`component override: ${value} is not a token`);
    }
    return resolved;
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    if ('light' in value && 'dark' in value) {
      return (value as {light: unknown; dark: unknown})[context.mode];
    }
    if ('currentColor' in value) {
      return typeof currentColor === 'string'
        ? fadeColor(
            currentColor,
            (value as {currentColor: number}).currentColor,
          )
        : undefined;
    }
  }
  return value;
}

/** Applies the matching rules, in order, to one selection. */
export function resolveOverrides(
  rules: readonly ComponentOverrideRule[],
  selection: OverrideSelection,
  context: ResolveContext & {readonly fonts: FontResolver},
  options: ComponentOverrideOptions = {},
): ComponentOverrideStyles {
  const raw: Record<(typeof SLOTS)[number], Record<string, unknown>> = {
    root: {},
    text: {},
    icon: {},
    track: {},
  };
  const scope: Record<string, OverrideColor> = {};
  let matched = false;
  for (const rule of rules) {
    if (!ruleMatches(rule, selection)) {
      continue;
    }
    matched = true;
    for (const slot of SLOTS) {
      if (rule[slot]) {
        Object.assign(raw[slot], rule[slot]);
      }
    }
    if (rule.scope) {
      Object.assign(scope, rule.scope);
    }
  }
  if (!matched) {
    return NO_OVERRIDES;
  }
  const disabled = selection.disabled === true || selection.disabled === 'true';
  const words =
    raw.text.color !== undefined
      ? resolveValue(raw.text.color, context, undefined)
      : options.currentColor;
  const out: Record<string, Record<string, unknown> | undefined> = {};
  for (const slot of SLOTS) {
    const entries = Object.entries(raw[slot]).filter(
      ([property]) => !(disabled && DISABLED_DROPS.has(property)),
    );
    const style: Record<string, unknown> = {};
    for (const [property, value] of entries) {
      if (property === 'fontFamily' || property === 'fontWeight') {
        continue;
      }
      const resolved = resolveValue(
        value,
        context,
        words as RNColorValue | undefined,
      );
      if (resolved !== undefined) {
        style[property] = resolved;
      }
    }
    if (
      slot === 'text' &&
      (raw.text.fontFamily !== undefined || raw.text.fontWeight !== undefined)
    ) {
      const role = options.family ?? 'body';
      const stack = (
        raw.text.fontFamily !== undefined
          ? resolveValue(raw.text.fontFamily, context, undefined)
          : context.tokens.font.family[role]
      ) as readonly string[];
      const weight = (
        raw.text.fontWeight !== undefined
          ? resolveValue(raw.text.fontWeight, context, undefined)
          : (options.fontWeight ?? context.tokens.font.weight.normal)
      ) as FontWeightValue;
      const face = context.fonts.resolve(stack, weight);
      style.fontWeight = face.fontWeight;
      if (face.fontFamily !== undefined) {
        style.fontFamily = face.fontFamily;
      }
    }
    out[slot] = Object.keys(style).length ? style : undefined;
  }
  let patch: DeepPartial<Tokens> | undefined;
  for (const [path, value] of Object.entries(scope)) {
    const resolved = resolveValue(
      value,
      context,
      words as RNColorValue | undefined,
    );
    if (resolved === undefined) {
      continue;
    }
    const [group, key] = path.split('.') as [keyof Tokens, string];
    const next: Record<string, Record<string, unknown>> = {
      ...(patch as Record<string, Record<string, unknown>> | undefined),
    };
    next[group] = {...next[group], [key]: resolved};
    patch = next as DeepPartial<Tokens>;
  }
  return {
    root: out.root as ViewStyle | undefined,
    text: out.text as ComponentOverrideStyles['text'],
    icon: out.icon,
    track: out.track,
    scope: patch,
  };
}

/** A themed frame style without its padding (an icon-only square keeps its own: core grows the square instead). */
export function withoutPadding(style: ViewStyle): ViewStyle {
  const dropped = new Set(['padding', 'paddingHorizontal', 'paddingVertical']);
  return Object.fromEntries(
    Object.entries(style).filter(([property]) => !dropped.has(property)),
  ) as ViewStyle;
}

function layersOf(
  value: AstryxContextValue,
): readonly (ThemeComponentOverrides | undefined)[] {
  return [
    value.inputs.theme.components,
    value.inputs.nativeTheme?.components,
    value.inputs.components,
  ];
}

/** A resolver for components that draw several parts with different selections (ProgressBar's marks). */
export function useComponentOverrideResolver(
  name: ComponentOverrideTarget | undefined,
  options?: ComponentOverrideOptions,
): (selection: OverrideSelection) => ComponentOverrideStyles {
  const value = useAstryxContextValue();
  const {tokens, mode, fonts} = value.astryx;
  const rules = React.useMemo(
    () => overrideRules(name, layersOf(value)),
    [name, value],
  );
  const fontWeight = options?.fontWeight;
  const family = options?.family;
  const currentColor = options?.currentColor;
  return React.useCallback(
    (selection: OverrideSelection) => {
      if (rules.length === 0) {
        return NO_OVERRIDES;
      }
      warnUnknownMembers(name, rules, selection);
      return resolveOverrides(
        rules,
        selection,
        {tokens, mode, fonts},
        {fontWeight, family, currentColor},
      );
    },
    [name, rules, tokens, mode, fonts, fontWeight, family, currentColor],
  );
}

/**
 * The theme's override styles for `name` under `selection`; merge each slot after the component's own styles (theme
 * intent wins) and before the caller's `style`. Returns NO_OVERRIDES when nothing matches (or `name` is undefined: a shared
 * part drawn for a component no theme targets).
 */
export function useComponentOverrides(
  name: ComponentOverrideTarget | undefined,
  selection: OverrideSelection = {},
  options?: ComponentOverrideOptions,
): ComponentOverrideStyles {
  const resolve = useComponentOverrideResolver(name, options);
  const key = JSON.stringify(selection);
  return React.useMemo(
    () => resolve(selection), // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the selection's values, not the object identity
    [resolve, key],
  );
}

/**
 * useComponentOverrides for a press control whose animated style cannot be a function of the press state: `pressed` is
 * true while a finger is down and the control is not `isInactive`. A press re-renders the control only when a rule reads
 * `pressed`.
 */
export function usePressableOverrides(
  name: ComponentOverrideTarget,
  selection: OverrideSelection,
  options: ComponentOverrideOptions,
  isInactive: boolean,
): {
  readonly styles: ComponentOverrideStyles;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
} {
  const value = useAstryxContextValue();
  const readsPressed = React.useMemo(
    () =>
      overrideRules(name, layersOf(value)).some(rule => 'pressed' in rule.when),
    [name, value],
  );
  const [isDown, setDown] = React.useState(false);
  const styles = useComponentOverrides(
    name,
    {...selection, pressed: isDown && !isInactive},
    options,
  );
  const onPressIn = React.useCallback(
    () => setDown(readsPressed),
    [readsPressed],
  );
  const onPressOut = React.useCallback(() => setDown(false), []);
  return {styles, onPressIn, onPressOut};
}

/** Patched values per parent Astryx value and patch: the same object for the same side, as the provider's own value is. */
const scopedCache = new WeakMap<
  AstryxContextValue['astryx'],
  Map<string, AstryxContextValue['astryx']>
>();

function scopedAstryx(
  parent: AstryxContextValue,
  tokens: DeepPartial<Tokens>,
  key: string,
): AstryxContextValue['astryx'] {
  let byPatch = scopedCache.get(parent.astryx);
  if (byPatch === undefined) {
    scopedCache.set(parent.astryx, (byPatch = new Map()));
  }
  const known = byPatch.get(key);
  if (known !== undefined) {
    return known;
  }
  const merged = deepMerge(parent.astryx.tokens, tokens);
  const increase =
    parent.astryx.isIncreaseContrast &&
    parent.inputs.theme.increasedContrast === undefined;
  const astryx = {
    ...parent.astryx,
    tokens: merged,
    border: () =>
      increase ? merged.color.borderEmphasized : merged.color.border,
  };
  byPatch.set(key, astryx);
  return astryx;
}

/**
 * Applies a component's `scope` token patch to its descendants (a CSS custom property the children inherit, such as a
 * Card variant's `--color-text-primary`). Renders no view; with no patch it renders its children unchanged.
 */
export function ComponentTokenScope({
  tokens,
  children,
}: {
  tokens: DeepPartial<Tokens> | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const parent = useAstryxContextValue();
  const key = tokens === undefined ? '' : JSON.stringify(tokens);
  const value = React.useMemo<AstryxContextValue>(
    () => {
      if (tokens === undefined) {
        return parent;
      }
      return {
        inputs: parent.inputs,
        astryx: scopedAstryx(parent, tokens, key),
        stem: parent.stem,
      };
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the patch's values
    [parent, key],
  );
  if (tokens === undefined) {
    return <>{children}</>;
  }
  return (
    <AstryxContext.Provider value={value}>{children}</AstryxContext.Provider>
  );
}
