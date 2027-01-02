// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Theme CSS generation utilities
 *
 * Shared logic for generating CSS rules from a resolved theme definition,
 * including source-scoped semantic role defaults and one component-leaf lowering
 * path for root, adaptation, and media-surface values plus condition-correct
 * Heading weight precedence guards.
 * Built adaptation metadata resolves against the same root component defaults
 * as defineTheme, so scale-only rules do not reset authored component styles.
 * Used by both the runtime path (Theme injects <style>) and the build
 * path (`astryx theme build` pre-compiles to CSS files).
 *
 * Every consumer-supplied declaration is checked by declarationBoundary.ts
 * before it is emitted, so a value can never end its declaration or rule
 * early. A refused declaration is dropped and reported in the supplied
 * warnings array (build receipts), or through `console.warn` (runtime).
 *
 * Extracted from defineTheme.ts to reduce cyclomatic complexity and provide
 * a clear single-responsibility module for CSS generation.
 *
 * @input DefinedTheme (resolved theme object from defineTheme), optional warnings array
 * @output CSS rule strings, split by layer (component vs prose), and warning text
 *   for each dropped declaration
 * @position packages/core/src/theme/generateThemeRules.ts
 */

import type {
  ComponentStyleMap,
  DefinedTheme,
  StyleBlock,
  StyleOverrides,
} from './defineTheme';
import {
  normalizeThemeAdaptations,
  resolveThemeAdaptationRules,
  type ResolvedThemeAdaptationRule,
} from './themeAdaptations';
import {parseStyleKey} from '../utils/parseStyleKey';
import {
  CONTAINER_RADIUS_VAR,
  LOGICAL_RADIUS_CORNERS,
  PHYSICAL_RADIUS_CORNERS,
  getDerivedVars,
  inlineSideVars,
} from './derivedVarRegistry';
import {
  STATUS_NAMES,
  deriveStatusRoleTokens,
  resolveModes,
} from './statusRoleDerivation';
import {cssVar, classPrefix, dataAttrNamespace} from '../naming';
import {
  analyzeDeclarationValue,
  substituteVarReferences,
  withoutImportantFlag,
  checkDeclarationName,
  checkDeclarationValue,
} from './declarationBoundary';
import {
  SCOPED_REFERENCE_DEFAULTS,
  assignTokenCascade,
  authoredStatusRoleEntries,
  createTokenCascade,
  effectiveAdaptationTokenValues,
  generatedScopedStatusRoleDefaults,
  reachableAdaptationMatchSets,
  stringifyTokenValue,
  tokenValuesWouldHaveCycleWithValue,
  controlEdgeRuleWrites,
  hasGeneratedControlEdge,
} from './statusRoleDefaults';
import {readerTextSizeEntries} from './dynamicType';
import {splitTopLevelWhitespace} from './tokenReferences';
import {withoutUnsetComponents} from './mergeComponents';
import {PRESS_BELIEVED_SELECTOR} from '../privateAttributes/press';
import {ROOT_SCHEME_UNNAMED, rootSchemeIs} from '../privateAttributes/scheme';
import {mediaDarkPageIs as surfaceDarkPageIs} from '../privateAttributes/mediaDarkPage';
import {darkPageSides, invertedSideIn} from './invertedSurfaceSide';

/**
 * Theme @scope selectors.
 *
 * Theme CSS is @scope'd to the theme-name data attribute that Theme writes
 * (`data-astryx-theme`).
 *
 * @example themeScopeStart('mytheme')
 *   -> '[data-astryx-theme="mytheme"]'
 */
function themeScopeStart(name: string): string {
  return `[data-${dataAttrNamespace}-theme="${name}"]`;
}

/** Scope limit matching the theme attribute (nested-theme boundary). */
const THEME_SCOPE_TO = `[data-${dataAttrNamespace}-theme]`;

/**
 * Media-surface selector, e.g. for [data-astryx-media="dark"]. A dark-page
 * surface key (`light@dark-page`) selects a surface that takes that side on a
 * dark page, under the conditions that make the page dark; its
 * `-preference` form holds the conditions a `prefers-color-scheme` block
 * must wrap.
 */
function mediaSelector(surface: MediaSurface): string {
  const [side, page] = surface.split('@') as [MediaSide, string | undefined];
  const named = `[data-${dataAttrNamespace}-media="${side}"]`;
  const alias = invertedAlias(side);
  const own = alias == null ? named : `:is(${named}, ${alias})`;
  if (page === undefined) {
    return own;
  }
  if (page.startsWith('unflipped')) {
    // The side a surface names for a light page, except where a dark page
    // takes the other side on it: there, none of this side's rules applies.
    const other: MediaSide = side === 'dark' ? 'light' : 'dark';
    const flipped = [
      ...darkPageConditions(false),
      ...(page === 'unflipped-preference' ? darkPageConditions(true) : []),
    ].map(condition => `${condition} ${mediaDarkPageIs(other)}`);
    return `${own}:where(:not(${flipped.join(', ')}))`;
  }
  // The page's conditions add no specificity, as a root color-mode block's
  // do: the copy weighs what the surface's own side selector weighs.
  return darkPageConditions(page === 'dark-page-preference')
    .map(condition => `:where(${condition}) ${mediaDarkPageIs(side)}`)
    .join(', ');
}

/**
 * The ancestors that make a theme's page dark, inside its `@scope`: a forced
 * dark root, or a system root under no forced mode while the page root names
 * dark. With `preference`, the conditions where the reader's preference
 * decides instead, which a `prefers-color-scheme: dark` block wraps.
 */
function darkPageConditions(preference: boolean): string[] {
  const system = `:scope:not([${THEME_MODE_ATTR}="light"], [${THEME_MODE_ATTR}="dark"])`;
  const forcedAround = `:is([${THEME_MODE_ATTR}="light"], [${THEME_MODE_ATTR}="dark"])`;
  const unforced = `${system}:not(${forcedAround} *)`;
  return preference
    ? [
        `${unforced}:where(${ROOT_SCHEME_UNNAMED} *)`,
        `${forcedAround} ${system}`,
      ]
    : [
        `:scope[${THEME_MODE_ATTR}="dark"]`,
        `${unforced}:where(${rootSchemeIs('dark')} *)`,
      ];
}

/**
 * The sides the theme's inverted fill takes on a light page and on a dark
 * page, read from its resolved tokens while its rules are generated. A
 * surface marked `inverted` (a tooltip's content) then takes that side through
 * the same rules as a surface that names it.
 */
let invertedSides: {light: MediaSide | null; dark: MediaSide | null} | null =
  null;

const INVERTED = `[data-${dataAttrNamespace}-media="inverted"]`;
const IN_DARK_SURFACE = `[data-${dataAttrNamespace}-media="dark"] *`;
const IN_LIGHT_SURFACE = `[data-${dataAttrNamespace}-media="light"] *`;

/** Whether the theme writes side rules for a surface marked `inverted`. */
function marksInverted(): boolean {
  return invertedSides?.light != null && invertedSides.dark != null;
}

/**
 * A surface marked `inverted` takes the side its theme's fill takes on a light
 * page, and inside a dark surface the side it takes on a dark page.
 */
function invertedAlias(side: MediaSide): string | null {
  if (!marksInverted() || invertedSides == null) {
    return null;
  }
  const {light, dark} = invertedSides;
  if (light === dark) {
    return light === side ? INVERTED : null;
  }
  return light === side
    ? `${INVERTED}:where(:not(${IN_DARK_SURFACE}))`
    : `${INVERTED}:where(${IN_DARK_SURFACE})`;
}

/**
 * On a dark page, a surface marked `inverted` takes the side the fill takes
 * there, except inside a light surface.
 */
function mediaDarkPageIs(side: MediaSide): string {
  const own = surfaceDarkPageIs(side);
  return invertedSides?.dark === side &&
    invertedSides.light != null &&
    invertedSides.light !== side
    ? `:is(${own}, ${INVERTED}:where(:not(${IN_LIGHT_SURFACE})))`
    : own;
}

/**
 * Whether a theme's `tooltip` rules color the tooltip themselves: a fill, a
 * text color, or a text or icon role.
 */
function colorsOwnTooltip(components: ComponentStyleMap | undefined): boolean {
  const rules = components?.tooltip;
  return (
    rules != null &&
    /"(background(Color)?|color|--color-(text|icon)-[\w-]+)"\s*:/.test(
      JSON.stringify(rules),
    )
  );
}

/** The side a surface key draws. */
function sideOf(surface: MediaSurface): MediaSide {
  return surface.split('@')[0] as MediaSide;
}

/** Component base-class selector, e.g. '.astryx-button'. */
function componentClassSelector(component: string, suffix: string): string {
  return `.${classPrefix}-${component}${suffix}`;
}

type MediaSide = 'dark' | 'light';

/**
 * An on-media surface: a side, or a side a surface takes on a dark page
 * (written beside the light-page side when the two differ).
 */
type MediaSurface =
  | MediaSide
  | `${MediaSide}@dark-page`
  | `${MediaSide}@dark-page-preference`
  | `${MediaSide}@unflipped`
  | `${MediaSide}@unflipped-preference`;

/** Scope a component selector to an inverted media surface when requested. */
function componentSelector(
  component: string,
  suffix: string,
  surface?: MediaSurface,
): string {
  const selector = componentClassSelector(component, suffix);
  return surface ? `:is(${mediaSelector(surface)}) :is(${selector})` : selector;
}

/**
 * Guard appended to a themed `:hover` rule so it cannot match a disabled
 * element.
 *
 * A theme authoring `':hover': {backgroundColor: …}` is describing the
 * enabled control; `:hover` on its own would paint that background on a
 * disabled one too, because browsers suppress a disabled control's events,
 * not its hover styling. `:where()` contributes no specificity, so a themed
 * hover rule still weighs exactly what it weighed before.
 *
 * Mirrors the `@astryx/no-hover-on-disabled` lint rule, which enforces the
 * same guard on the components' own StyleX styles.
 */
const HOVER_DISABLED_GUARD = ':where(:not(:disabled,[aria-disabled="true"]))';

/**
 * Append a pseudo-class to every selector in a comma-separated selector list.
 *
 * Selector helpers may emit comma-separated lists. CSS does not distribute a
 * trailing pseudo over selector lists, so `${list}:hover` would only target the
 * final selector. Rewrite each item so the pseudo applies to all of them.
 *
 * A `:hover` pseudo also picks up the disabled guard. A pseudo-ELEMENT has to
 * end the selector, so the guard is spliced in before it.
 */
function appendPseudoToSelectorList(selector: string, pseudo: string): string {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < selector.length; i++) {
    const char = selector[i];
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    } else if (char === ',' && depth === 0) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(selector.slice(start).trim());

  const guarded = guardHoverPseudo(pseudo);

  return parts.map(part => `${part}${guarded}`).join(', ');
}

/**
 * The touch press model (utils/interactionOverlay.stylex.ts, pressFeedback.ts).
 * A mouse keeps `:active`. Under a coarse primary pointer, the press
 * controller marks a press it believes. A finger then paints no press on the
 * touch or through a scroll.
 */
const COARSE_POINTER_QUERY = '(pointer: coarse)';
const ACTIVE_PSEUDO = /:active(?![-\w])/g;
/**
 * A themed `:hover` applies only where the primary input can hover. A touch
 * screen keeps `:hover` on the last element a finger tapped, so without the
 * query a theme's hover style stays behind after a tap.
 */
const HOVER_QUERY = '(hover: hover)';
const ANY_HOVER_PSEUDO = /:hover(?![-\w])/;

/**
 * The rules for one themed pseudo-class override. A themed `:active` follows
 * the press model: the `:active` rule applies only off a coarse pointer, and
 * under one the press attribute takes `:active`'s place. A key that contains
 * `:hover` applies only under the hover query.
 */
function pseudoRules(
  baseSelector: string,
  pseudo: string,
  declarations: string,
): string[] {
  const rules = pressRules(baseSelector, pseudo, declarations);
  return ANY_HOVER_PSEUDO.test(pseudo)
    ? rules.map(rule => `  @media ${HOVER_QUERY} {\n${rule}\n  }`)
    : rules;
}

function pressRules(
  baseSelector: string,
  pseudo: string,
  declarations: string,
): string[] {
  if (!new RegExp(ACTIVE_PSEUDO.source).test(pseudo)) {
    return [
      `  ${appendPseudoToSelectorList(baseSelector, pseudo)} {\n${declarations}\n  }`,
    ];
  }
  const pressed = pseudo.replace(ACTIVE_PSEUDO, PRESS_BELIEVED_SELECTOR);
  return [
    `  @media not all and ${COARSE_POINTER_QUERY} {\n  ${appendPseudoToSelectorList(baseSelector, pseudo)} {\n${declarations}\n  }\n  }`,
    `  @media ${COARSE_POINTER_QUERY} {\n  ${appendPseudoToSelectorList(baseSelector, pressed)} {\n${declarations}\n  }\n  }`,
  ];
}

/** Insert the disabled guard into a `:hover` pseudo, keeping any pseudo-element last. */
function guardHoverPseudo(pseudo: string): string {
  if (!/^:hover(?![-\w])/.test(pseudo) || pseudo.includes('[aria-disabled')) {
    return pseudo;
  }
  const pseudoElement = pseudo.indexOf('::');
  return pseudoElement === -1
    ? pseudo + HOVER_DISABLED_GUARD
    : pseudo.slice(0, pseudoElement) +
        HOVER_DISABLED_GUARD +
        pseudo.slice(pseudoElement);
}

// =============================================================================
// Types
// =============================================================================

/**
 * Structured output from generateThemeRulesSplit.
 * Separates prose element defaults from component/token overrides
 * so callers can place them in different CSS layers.
 */
export interface ThemeRulesSplit {
  /** Token overrides + component .astryx-* overrides + prop-level color rules */
  component: string[];
  /** Prose element defaults (h1-h6, p, small, code, hr) — belongs in reset layer */
  prose: string[];
}

/**
 * Output from generateThemeCSS — two CSS blocks for different layers.
 */
export interface ThemeCSSOutput {
  /**
   * Prose element defaults (p, h1-h6, small, code, hr) scoped to the theme.
   * Should be injected into @layer reset — lowest priority, any class wins.
   * Empty string if no prose rules.
   */
  prose: string;
  /**
   * Token overrides + component target/data-attribute overrides scoped to the theme.
   * Should be injected into @layer astryx-theme — above StyleX layers so
   * theme component overrides take effect. Empty string if no rules.
   */
  component: string;
}

// =============================================================================
// Internal helpers
// =============================================================================

/** Convert camelCase CSS property to kebab-case */
function toKebabCase(str: string): string {
  return str.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
}

/** Padding properties that trigger container token mapping */
const PADDING_PROPS = new Set([
  'padding',
  'paddingBlock',
  'paddingInline',
  'paddingBlockStart',
  'paddingBlockEnd',
  'paddingInlineStart',
  'paddingInlineEnd',
]);

/**
 * Physical block-axis longhands, and the logical longhand each one *is* in
 * every horizontal writing mode. Normalizing them costs no direction
 * assumption, which is why they can join the container expansion.
 *
 * `paddingLeft`/`paddingRight` are deliberately absent. They are
 * direction-relative — left is inline-start in LTR and inline-end in RTL — and
 * the expansion's tokens are consumed by logical properties, so mapping them
 * would put the padding on the opposite edge in RTL. They keep their physical
 * meaning and land on the element as `padding-left`/`padding-right`; the cost
 * is that a component's internals cannot see them.
 */
const PHYSICAL_BLOCK_PADDING_PROPS: Record<string, string> = {
  paddingTop: 'paddingBlockStart',
  paddingBottom: 'paddingBlockEnd',
};

/**
 * Every padding spelling the container expansion consumes. Kept separate from
 * PADDING_PROPS, which also routes longhands to `vars`-style derived entries —
 * those carry one value for the whole box, so a single physical edge must not
 * reach them.
 */
const CONTAINER_PADDING_PROPS = new Set([
  ...PADDING_PROPS,
  ...Object.keys(PHYSICAL_BLOCK_PADDING_PROPS),
]);

/**
 * The corner longhands of `border-radius`, each with the corner name its
 * container corner variable takes. Physical and logical corners stay apart:
 * which physical corner a logical one is depends on the direction, which only
 * the container reading them knows (as with paddingLeft above).
 */
const RADIUS_CORNER_PROPS: Record<string, string> = {
  borderTopLeftRadius: 'top-left',
  borderTopRightRadius: 'top-right',
  borderBottomRightRadius: 'bottom-right',
  borderBottomLeftRadius: 'bottom-left',
  borderStartStartRadius: 'start-start',
  borderStartEndRadius: 'start-end',
  borderEndStartRadius: 'end-start',
  borderEndEndRadius: 'end-end',
};

/**
 * The four corners of a `border-radius` value, as its longhands take them
 * (top-left first, clockwise; an elliptical corner keeps both radii,
 * `8px 4px`), or null when it is not one radius of one to four corners on
 * each side of an optional `/`.
 *
 * @example radiusCorners('0 0 6px 6px') -> ['0', '0', '6px', '6px']
 * @example radiusCorners('8px 4px / 2px') -> ['8px 2px', '4px 2px', '8px 2px', '4px 2px']
 */
export function radiusCorners(value: string): string[] | null {
  // The `/` between the horizontal and the vertical radii, outside
  // parentheses (`calc(1rem / 2)` is one length).
  let depth = 0;
  let slash = -1;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    } else if (char === '/' && depth === 0) {
      if (slash !== -1) {
        return null;
      }
      slash = i;
    }
  }
  const sides = (
    slash === -1 ? [value] : [value.slice(0, slash), value.slice(slash + 1)]
  ).map(side => {
    const parts = splitTopLevelWhitespace(side.trim());
    if (parts.length < 1 || parts.length > 4) {
      return null;
    }
    const [a, b = a, c = a, d = b] = parts;
    return [a, b, c, d];
  });
  if (sides.some(side => side == null)) {
    return null;
  }
  const [h, v] = sides as string[][];
  return h.map((x, i) => (v && v[i] !== x ? `${x} ${v[i]}` : x));
}

/**
 * The inline sides that a padding declaration gives, for a component whose
 * parts read each side on its own (`inlineSideVars`). A `paddingInline` of one value
 * gives both sides, and one of two values gives each. `paddingInlineStart`
 * and `paddingInlineEnd` give their own side. A `padding` shorthand gives
 * both sides when its left and right are the same, because then they are
 * the same in either direction. Any other declaration gives none: a
 * `paddingInline` of more than two values, and a physical left or right
 * that differs from the other side, which is the start side in one
 * direction and the end side in the other. A side reaches a length
 * calculation, where a unitless zero is a number and not a length, so a
 * zero side is written as `0px`.
 *
 * @example inlinePaddingSides('paddingInline', '8px 16px') -> {start: '8px', end: '16px'}
 * @example inlinePaddingSides('paddingInline', '0 16px') -> {start: '0px', end: '16px'}
 * @example inlinePaddingSides('paddingInlineEnd', '4px') -> {end: '4px'}
 * @example inlinePaddingSides('padding', '4px 20px') -> {start: '20px', end: '20px'}
 */
export function inlinePaddingSides(
  prop: string,
  value: string,
): {start?: string; end?: string} | null {
  const length = (side: string) =>
    /^[+-]?(0+(\.0*)?|\.0+)$/.test(side.trim()) ? '0px' : side;
  if (prop === 'paddingInlineStart') {
    return {start: length(value)};
  }
  if (prop === 'paddingInlineEnd') {
    return {end: length(value)};
  }
  if (prop === 'padding') {
    const box = splitTopLevelWhitespace(value.trim()).map(length);
    if (box.length < 1 || box.length > 4) {
      return null;
    }
    const right = box[1] ?? box[0];
    const left = box[3] ?? right;
    return left === right ? {start: left, end: left} : null;
  }
  if (prop !== 'paddingInline') {
    return null;
  }
  const parts = splitTopLevelWhitespace(value.trim()).map(length);
  if (parts.length === 1) {
    return {start: parts[0], end: parts[0]};
  }
  if (parts.length === 2) {
    return {start: parts[0], end: parts[1]};
  }
  return null;
}

/**
 * Whether a padding declaration sets a physical inline side that
 * `inlinePaddingSides` cannot read: a `paddingLeft` or `paddingRight`, or a
 * `padding` shorthand whose left and right differ. The side variables then
 * no longer match the padding, so the declaration clears what an earlier
 * one in the block gave them.
 */
export function setsPhysicalInlineSide(prop: string, value: string): boolean {
  return (
    prop === 'paddingLeft' ||
    prop === 'paddingRight' ||
    (prop === 'padding' && inlinePaddingSides(prop, value) == null)
  );
}

interface ParsedPadding {
  blockStart?: string;
  blockEnd?: string;
  inline?: string;
  inlineStart?: string;
  inlineEnd?: string;
}

/**
 * Parse CSS padding shorthand/longhand into block/inline values.
 * Supports 1-3 value shorthands, logical properties, and the physical block
 * longhands normalized by PHYSICAL_BLOCK_PADDING_PROPS.
 */
function parsePadding(props: [string, string][]): ParsedPadding {
  const result: ParsedPadding = {};

  for (const [rawProp, value] of props) {
    const prop = PHYSICAL_BLOCK_PADDING_PROPS[rawProp] ?? rawProp;
    // An empty shorthand sets nothing. It keeps the longhands before it.
    switch (prop) {
      case 'padding': {
        const parts = splitTopLevelWhitespace(value);
        if (parts.length === 0) {
          break;
        }
        if (parts.length === 1) {
          result.blockStart = parts[0];
          result.blockEnd = parts[0];
          result.inline = parts[0];
        } else if (parts.length === 2) {
          result.blockStart = parts[0];
          result.blockEnd = parts[0];
          result.inline = parts[1];
        } else if (parts.length >= 3) {
          result.blockStart = parts[0];
          result.inline = parts[1];
          result.blockEnd = parts[2];
        }
        break;
      }
      case 'paddingBlock': {
        const parts = splitTopLevelWhitespace(value);
        if (parts.length === 0) {
          break;
        }
        result.blockStart = parts[0];
        result.blockEnd = parts[1] ?? parts[0];
        break;
      }
      case 'paddingInline': {
        const parts = splitTopLevelWhitespace(value);
        if (parts.length === 0) {
          break;
        }
        if (parts.length === 1) {
          result.inline = parts[0];
        } else {
          result.inlineStart = parts[0];
          result.inlineEnd = parts[1];
        }
        break;
      }
      case 'paddingBlockStart':
        result.blockStart = value;
        break;
      case 'paddingBlockEnd':
        result.blockEnd = value;
        break;
      case 'paddingInlineStart':
        result.inlineStart = value;
        break;
      case 'paddingInlineEnd':
        result.inlineEnd = value;
        break;
    }
  }

  return result;
}

/**
 * Expand parsed padding into component-scoped public tokens.
 *
 * Emits the rebranded --astryx-<component>-padding tokens (shorthand +
 * directional overrides), e.g.:
 *   --astryx-card-padding: 20px
 *   --astryx-card-padding-inline: 20px
 *   --astryx-card-padding-block-start: 20px
 *   --astryx-card-padding-block-end: 20px
 *
 * The component reads these with an inverted fallback chain
 * (var(--astryx-*, default)). The container.stylex.ts default styles read
 * these via var() fallbacks,
 * so the theme CSS sets the value and the component picks it up through
 * CSS custom property cascade — no layer competition with StyleX output.
 */
function expandContainerPadding(
  component: string,
  parsed: ParsedPadding,
  resetInheritedSpecificity = false,
): [string, string][] {
  const prefix = cssVar(`${component}-padding`);
  const tokens: [string, string][] = [];

  // Resolve effective inline values (inlineStart/End override inline)
  const effectiveInlineStart = parsed.inlineStart ?? parsed.inline;
  const effectiveInlineEnd = parsed.inlineEnd ?? parsed.inline;
  const inlineSymmetric =
    effectiveInlineStart != null &&
    effectiveInlineEnd != null &&
    effectiveInlineStart === effectiveInlineEnd;

  // If all sides are the same, emit the shorthand token only
  const allSame =
    inlineSymmetric &&
    parsed.blockStart != null &&
    parsed.blockEnd != null &&
    effectiveInlineStart === parsed.blockStart &&
    parsed.blockStart === parsed.blockEnd;

  if (allSame) {
    tokens.push([prefix, effectiveInlineStart ?? '']);
  } else {
    // Directional tokens
    if (parsed.inlineStart != null || parsed.inlineEnd != null) {
      // Asymmetric inline — emit start and end separately
      if (effectiveInlineStart != null) {
        tokens.push([`${prefix}-inline-start`, effectiveInlineStart]);
      }
      if (effectiveInlineEnd != null) {
        tokens.push([`${prefix}-inline-end`, effectiveInlineEnd]);
      }
    } else if (parsed.inline != null) {
      tokens.push([`${prefix}-inline`, parsed.inline]);
    }
    if (parsed.blockStart != null) {
      tokens.push([`${prefix}-block-start`, parsed.blockStart]);
    }
    if (parsed.blockEnd != null) {
      tokens.push([`${prefix}-block-end`, parsed.blockEnd]);
    }
  }

  if (resetInheritedSpecificity) {
    const emitted = new Set(tokens.map(([name]) => name));
    const moreSpecific = emitted.has(prefix)
      ? [
          `${prefix}-inline`,
          `${prefix}-inline-start`,
          `${prefix}-inline-end`,
          `${prefix}-block-start`,
          `${prefix}-block-end`,
        ]
      : emitted.has(`${prefix}-inline`)
        ? [`${prefix}-inline-start`, `${prefix}-inline-end`]
        : [];
    for (const name of moreSpecific) {
      if (!emitted.has(name)) {
        // `initial` makes a custom property guaranteed-invalid so var() follows
        // its fallback, clearing a more-specific declaration from a root rule.
        tokens.push([name, 'initial']);
      }
    }
  }

  return tokens;
}

// =============================================================================
// Declaration assembly: a declaration always stays one declaration
// =============================================================================

type DiagnosticSink = (message: string) => void;

const warnToConsole: DiagnosticSink = message => {
  console.warn(`[astryx theme] ${message}`);
};

/** Build receipts collect warning text; runtime callers warn by default. */
function diagnosticSink(warnings: string[] | undefined): DiagnosticSink {
  return warnings ? message => warnings.push(message) : warnToConsole;
}

/** Shorten an authored value for a one-line message. */
function previewValue(value: string): string {
  const oneLine = JSON.stringify(value);
  return oneLine.length > 80 ? `${oneLine.slice(0, 77)}..."` : oneLine;
}

function reportDrop(
  sink: DiagnosticSink,
  property: string,
  value: string,
  location: string,
  reason: string,
): void {
  sink(
    `dropped "${property}" in ${location}: ${reason} (value: ${previewValue(value)})`,
  );
}

/**
 * True when `name: value;` stays exactly one declaration; otherwise reports
 * the drop and returns false. Both checks follow CSS syntax, so valid CSS a
 * browser keeps inside one declaration (a `data:` URI, `Gill\ Sans`, a closed
 * comment, a vendor-prefixed property) is never refused; see
 * declarationBoundary.ts for the rules.
 */
function acceptDeclaration(
  property: string,
  value: string,
  location: string,
  sink: DiagnosticSink,
): boolean {
  const reason = checkDeclarationName(property) ?? checkDeclarationValue(value);
  if (reason === null) {
    return true;
  }
  reportDrop(sink, property, value, location, reason);
  return false;
}

/**
 * Assemble `prop: value;` lines, dropping (and reporting) any entry whose
 * property or value could not stay a single declaration. Theme definitions
 * are code, but apps do assemble them from stored input (brand colors,
 * white-labeling), so the generated stylesheet must never extend beyond the
 * declarations it means to emit.
 */
function joinDeclarations(
  entries: [string, unknown][],
  location: string,
  sink: DiagnosticSink,
  mapProp: (prop: string) => string = p => p,
): string {
  const lines: string[] = [];
  for (const [rawProp, rawValue] of entries) {
    // An undefined value sets nothing, as a page token's does.
    if (rawValue === undefined) {
      continue;
    }
    // Legacy unenrolled tokens retain non-string values. Scan the same text
    // interpolation has always emitted, without changing the normalized theme.
    const value = stringifyTokenValue(rawValue);
    const prop = mapProp(rawProp);
    if (acceptDeclaration(prop, value, location, sink)) {
      lines.push(`    ${prop}: ${value};`);
    }
  }
  return lines.join('\n');
}

const SCOPED_REFERENCE_SOURCES = new Map(SCOPED_REFERENCE_DEFAULTS);

/** Colours INV17's derivation measures; a scope that sets one re-derives. */
const STATUS_MEASURED =
  /^--color-(?:info|success|warning|error|on-|background-surface|background-card)/;

function retainedAdaptationRules(
  theme: ThemeRuleSource,
): ResolvedThemeAdaptationRule[] {
  if (!('__adaptations' in theme) && !('__adaptationRules' in theme)) {
    return [];
  }
  return resolvedAdaptationRules(theme as DefinedTheme);
}

function tokenValueIsAliasOf(value: unknown, source: string): boolean {
  return (
    analyzeDeclarationValue(stringifyTokenValue(value)).singleVarReference ===
    source
  );
}

function mediaRoleRestorationValue(role: string, value: string): string {
  const source = SCOPED_REFERENCE_SOURCES.get(role);
  return source !== undefined && tokenValueIsAliasOf(value, source)
    ? value
    : 'inherit';
}

/** Scoped-alias roles whose root value the theme's color seed generated. */
function generatedScopedRoles(theme: ThemeRuleSource): ReadonlySet<string> {
  return hasGeneratedControlEdge(theme)
    ? new Set(['--color-border-control'])
    : new Set();
}

function generatedAdaptationStatusRoleDefaults(
  rootTokens: Record<string, string>,
  rootLocalTokens: Record<string, string> | undefined,
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
  rootAliases: ReadonlyArray<readonly [string, string]>,
  generatedRoles: ReadonlySet<string> = new Set(),
): [string, string][][] {
  const aliases = rules.map((): [string, string][] => []);
  const rootValues = createTokenCascade(
    rootTokens,
    Object.fromEntries(rootAliases),
    rootLocalTokens,
  ).values;
  const states = reachableAdaptationMatchSets(rules).map(indexes => ({
    indexes,
    values: effectiveAdaptationTokenValues(
      rootTokens,
      rootLocalTokens,
      rootAliases,
      rules,
      indexes,
      aliases,
    ),
  }));

  const controlEdgeWrites = controlEdgeRuleWrites(
    rootTokens,
    rootLocalTokens,
    rules,
    generatedRoles.has('--color-border-control'),
  );
  for (const [index, rule] of rules.entries()) {
    const authoredRule = createTokenCascade(
      rule.tokens,
      rule.localTokens,
    ).values;
    // INV17 in an adaptation: a rule that changes a colour the derivation
    // measures gets the roles derived from the root and that rule together.
    if (Object.keys(authoredRule).some(token => STATUS_MEASURED.test(token))) {
      const ruleDerived = new Map(
        deriveStatusRoleTokens(
          {...rootTokens, ...rule.tokens},
          {...rootLocalTokens, ...rule.localTokens},
        ),
      );
      for (const [role, value] of ruleDerived) {
        if (authoredRule[role] === undefined && rootValues[role] !== value) {
          aliases[index].push([role, value]);
        }
      }
    }
    // Each rule writes its own control edge (controlEdgeRuleWrites).
    const controlEdge = controlEdgeWrites.get(index);
    if (controlEdge !== undefined) {
      aliases[index].push(['--color-border-control', controlEdge]);
    }
    // Roles this rule derived count as set: they are not overwritten by an
    // alias, and roles that follow them (icon and border) alias them here.
    const ruleRoles = new Map(aliases[index]);
    const ruleSources = {...authoredRule, ...Object.fromEntries(ruleRoles)};
    for (const [role, source] of SCOPED_REFERENCE_DEFAULTS) {
      const alias = `var(${source})`;
      const rootRole = rootValues[role];
      if (
        role === '--color-border-control' ||
        ruleRoles.has(role) ||
        authoredRule[role] !== undefined ||
        (ruleSources[source] === undefined &&
          !aliases[index].some(([emitted]) => emitted === source)) ||
        rootRole !== undefined
      ) {
        continue;
      }

      const matchingStates = states.filter(({indexes}) =>
        indexes.includes(index),
      );
      const isSafe = matchingStates.every(
        ({values}) =>
          values[role] !== undefined ||
          !tokenValuesWouldHaveCycleWithValue(values, role, alias),
      );
      if (isSafe) {
        aliases[index].push([role, alias]);
        for (const {values} of matchingStates) {
          if (values[role] === undefined) {
            values[role] = alias;
          }
        }
      }
    }
  }
  return aliases;
}

function generatedMediaStatusRoleDefaults(
  tokens: Record<string, string>,
  rootTokens: Record<string, string>,
  rootLocalTokens: Record<string, string> | undefined,
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
  rootAliases: ReadonlyArray<readonly [string, string]>,
  generatedRoles: ReadonlySet<string> = new Set(),
): [string, string][] {
  const aliases: [string, string][] = [];
  const rootValues = createTokenCascade(
    rootTokens,
    Object.fromEntries(rootAliases),
    rootLocalTokens,
  ).values;
  // A media surface sits on content the compiler cannot measure, so a status
  // colour set there reaches its roles as an INV16 alias, even where the root
  // holds an INV17-derived value.
  const rootDerived = new Set(
    deriveStatusRoleTokens(rootTokens, rootLocalTokens).map(([role]) => role),
  );
  const authoredMedia = createTokenCascade(tokens).values;
  const authoredRolesByRule = rules.map(
    rule => new Map(authoredStatusRoleEntries(rule.tokens)),
  );
  const states = reachableAdaptationMatchSets(rules).map(indexes => ({
    indexes,
    values: {...authoredMedia},
  }));
  const candidateValueFor = (
    role: string,
    alias: string,
    matchingRuleIndexes: ReadonlyArray<number>,
  ): string => {
    const candidate = createTokenCascade({[role]: alias});
    for (const index of matchingRuleIndexes) {
      const authoredValue = authoredRolesByRule[index].get(role);
      if (authoredValue !== undefined) {
        assignTokenCascade(candidate, {
          [role]: mediaRoleRestorationValue(role, authoredValue),
        });
      }
    }
    return stringifyTokenValue(candidate.values[role]);
  };

  for (const [role, source] of SCOPED_REFERENCE_DEFAULTS) {
    const alias = `var(${source})`;
    const rootRole = rootValues[role];
    if (
      authoredMedia[role] !== undefined ||
      (authoredMedia[source] === undefined &&
        !aliases.some(([emitted]) => emitted === source)) ||
      (rootRole !== undefined &&
        !tokenValueIsAliasOf(rootRole, source) &&
        !rootDerived.has(role) &&
        !generatedRoles.has(role))
    ) {
      continue;
    }

    const candidateValues = states.map(({indexes, values}) => ({
      values,
      candidate: candidateValueFor(role, alias, indexes),
    }));
    const isSafe = candidateValues.every(
      ({values, candidate}) =>
        values[role] === candidate ||
        !tokenValuesWouldHaveCycleWithValue(values, role, candidate),
    );
    if (isSafe) {
      aliases.push([role, alias]);
      for (const {values, candidate} of candidateValues) {
        values[role] = candidate;
      }
    }
  }
  // Content on a fill does not depend on the surface beneath it, so a status
  // fill set here gets its INV17 content colour (theme-compilation INV17).
  const mediaFills = new Set(
    STATUS_NAMES.filter(
      status =>
        authoredMedia[`--color-${status}`] !== undefined &&
        authoredMedia[`--color-on-${status}`] === undefined,
    ).map(status => `--color-on-${status}`),
  );
  if (mediaFills.size > 0) {
    for (const [role, value] of deriveStatusRoleTokens(
      {...rootTokens, ...tokens},
      rootLocalTokens,
    )) {
      if (mediaFills.has(role) && rootValues[role] !== value) {
        aliases.push([role, value]);
      }
    }
  }
  return aliases;
}

/**
 * The scope root always has the theme attribute. The lower limit stops at the
 * next themed element, so only the root matches. `:where()` keeps the 0,1,0
 * specificity of `:scope`. Under a list of theme names, Chromium tries a bare
 * `:scope` on every element. The attribute lets other elements skip this rule.
 * Keep `:scope` first: the theme editor skips rules that start with it.
 */
const ADAPTATION_SCOPE_ROOT = `:scope:where([data-${dataAttrNamespace}-theme])`;

/** The `:scope` token block for portable and theme-local token values. */
function tokenBlock(
  source: ThemeRuleSource,
  location: string,
  sink: DiagnosticSink,
  tokenEntries: [string, string][] = Object.entries(source.tokens),
  rootSelector: string = ':scope',
): string | null {
  const declarations = [
    // Font sizes follow the reader's text size where the root Theme sets the
    // scales. Elsewhere each scale is 1.
    joinDeclarations(
      readerTextSizeEntries(tokenEntries),
      `${location}tokens`,
      sink,
    ),
    joinDeclarations(
      Object.entries(source.localTokens ?? {}),
      `${location}localTokens`,
      sink,
    ),
  ]
    .filter(block => block.length > 0)
    .join('\n');
  const hasEntries =
    tokenEntries.length > 0 || Object.keys(source.localTokens ?? {}).length > 0;
  return hasEntries ? `  ${rootSelector} {\n${declarations}\n  }` : null;
}

/** `components.button["variant:secondary"]`-style location for a rule. */
function componentLocation(
  prefix: string,
  component: string,
  key: string,
): string {
  return `${prefix}components.${component}[${JSON.stringify(key)}]`;
}

// =============================================================================
// Public API
// =============================================================================

/**
 * Generate the intermediary CSS rules for a theme.
 *
 * Returns an array of CSS rule strings — the shared format used by both
 * the runtime path (useInsertionEffect) and the build path (astryx theme build).
 */
/**
 * The parts of a theme that turn into CSS rules.
 *
 * Narrower than `DefinedTheme` on purpose: an adaptation rule is not a whole
 * theme, and it calls this with only the values that rule writes. Typing the
 * parameter as `DefinedTheme` would let a future field be read here and silently
 * lost for every conditional rule, with no type error to catch it.
 */
export interface ThemeRuleSource {
  /** Resolved portable token values. */
  tokens: Record<string, string>;
  /** Resolved theme-local token values. */
  localTokens?: Record<string, string>;
  /** Resolved component style overrides. */
  components?: ComponentStyleMap;
}

interface StatusRoleGenerationContext {
  theme: DefinedTheme;
  rules: ResolvedThemeAdaptationRule[];
  rootAliases: [string, string][];
  adaptationAliases?: [string, string][][];
}

interface StatusRoleGenerationCacheEntry {
  signature: string;
  context: StatusRoleGenerationContext;
}

const STATUS_ROLE_GENERATION_CACHE = new WeakMap<
  DefinedTheme,
  StatusRoleGenerationCacheEntry
>();

let activeStatusRoleGeneration: StatusRoleGenerationContext | undefined;

function tokenSetSignature(
  tokens: Record<string, unknown> | undefined,
): (readonly [string, string, string])[] {
  return Object.entries(tokens ?? {}).map(
    ([name, value]): readonly [string, string, string] => [
      name,
      typeof value,
      stringifyTokenValue(value),
    ],
  );
}

function statusRoleGenerationSignature(
  theme: DefinedTheme,
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
): string {
  return JSON.stringify([
    tokenSetSignature(theme.tokens),
    tokenSetSignature(theme.localTokens),
    rules.map(rule => [
      rule.query,
      rule.when,
      tokenSetSignature(rule.tokens),
      tokenSetSignature(rule.localTokens),
      rule.components,
    ]),
  ]);
}

function createStatusRoleGenerationContext(
  theme: DefinedTheme,
): StatusRoleGenerationContext {
  const rules = resolvedAdaptationRules(theme);
  const signature = statusRoleGenerationSignature(theme, rules);
  const cached = STATUS_ROLE_GENERATION_CACHE.get(theme);
  if (cached?.signature === signature) {
    return cached.context;
  }
  const context: StatusRoleGenerationContext = {
    theme,
    rules,
    rootAliases: generatedScopedStatusRoleDefaults(
      theme.tokens,
      theme.localTokens,
      rules,
    ),
  };
  STATUS_ROLE_GENERATION_CACHE.set(theme, {signature, context});
  return context;
}

function statusRoleGenerationContext(
  theme: DefinedTheme,
): StatusRoleGenerationContext {
  return activeStatusRoleGeneration?.theme === theme
    ? activeStatusRoleGeneration
    : createStatusRoleGenerationContext(theme);
}

function adaptationStatusRoleDefaults(
  context: StatusRoleGenerationContext,
): [string, string][][] {
  context.adaptationAliases ??= generatedAdaptationStatusRoleDefaults(
    context.theme.tokens,
    context.theme.localTokens,
    context.rules,
    context.rootAliases,
    generatedScopedRoles(context.theme),
  );
  return context.adaptationAliases;
}

export function generateThemeRules(
  theme: ThemeRuleSource,
  warnings?: string[],
): string[] {
  return withInvertedSides(theme, () =>
    generateThemeRulesOnce(theme, warnings),
  );
}

function generateThemeRulesOnce(
  theme: ThemeRuleSource,
  warnings?: string[],
): string[] {
  const parts: string[] = [];
  const sink = diagnosticSink(warnings);

  // Bare prose rules reference semantic variables instead of baking the root
  // value. That lets adaptation token writes take effect through CSS alone
  // without duplicating prose selectors inside every media query.
  const val = (key: string): string => `var(${key})`;

  // 1. Token block — CSS custom properties on :scope. Source-derived status
  // aliases live here once; conditional rules only emit authored writes.
  const context =
    activeStatusRoleGeneration?.theme === theme
      ? activeStatusRoleGeneration
      : undefined;
  const rules = context?.rules ?? retainedAdaptationRules(theme);
  const rootAliases =
    context?.rootAliases ??
    generatedScopedStatusRoleDefaults(theme.tokens, theme.localTokens, rules);
  const tokenRules = tokenBlock(theme, '', sink, [
    ...Object.entries(theme.tokens),
    ...rootAliases,
  ]);
  if (tokenRules !== null) {
    parts.push(tokenRules);
  }

  // 1b. Base font — apply the theme's declared body font to the scope root.
  // Components styled with `font-family: inherit` (SideNav items, Buttons)
  // otherwise resolve against the browser default serif, since nothing else
  // sets a page font. `font-family` inherits, so one rule on :scope covers
  // the tree. Only emitted when the theme declares a body font; a bare theme
  // still contributes no font rule of its own.
  if (theme.tokens['--font-family-body']) {
    parts.push(`  :scope {\n    font-family: var(--font-family-body);\n  }`);
  }

  // 2. Component overrides: stable .astryx-* target classes combined with
  // reflected data-* selectors for visual props and runtime states. A rule
  // source passed in directly can still hold undefined. Read it as every
  // layer does: an undefined value is not set.
  const components = withoutUnsetComponents(theme.components);
  const rootDarkPageSides = darkPageSides(
    resolveModes({...theme.localTokens, ...theme.tokens}),
  );
  if (components) {
    generateComponentRules(components, parts, {
      sink,
      darkPageSides: rootDarkPageSides,
    });
  }

  // 3. Prose HTML element rules (h1-h6, p, small, code, hr)
  generateProseRules(val, parts);

  // 4. Prop-level color overrides (for text/heading/link specificity)
  generateColorOverrides(components || {}, parts);

  // 5. Text `size`-prop font-size overrides (so an explicit size beats a
  //    themed type's font-size across the astryx-base → astryx-theme layers)
  generateSizeOverrides(components || {}, parts, {
    rules: {darkPageSides: rootDarkPageSides},
  });

  // 6. Heading `weight`-prop overrides. These are emitted after authored type
  //    rules in the same layer so an explicit prop remains an override even
  //    when a custom visual type declares its own default weight.
  generateHeadingWeightOverrides(components || {}, parts);

  // (on-media rules are generated separately — see generateOnMediaCSS)

  return parts;
}

/** Named Heading/Text weight props and their theme-owned token values. */
const HEADING_WEIGHT_TOKEN_MAP: Record<string, string> = {
  normal: 'var(--font-weight-normal)',
  medium: 'var(--font-weight-medium)',
  semibold: 'var(--font-weight-semibold)',
  bold: 'var(--font-weight-bold)',
};

interface HeadingWeightOverrideOptions {
  /** Scope selectors to one on-media surface. */
  surface?: MediaSurface;
  /** Effective root components used as the surface fallback. */
  inheritedComponents?: Record<string, unknown>;
  /** Emit all standard choices even when this component map has no Heading. */
  forceAll?: boolean;
  /** Emit only choices whose rule explicitly writes fontWeight. */
  authoredOnly?: boolean;
}

/**
 * Re-emit Heading's explicit weight choices in the theme layer.
 *
 * Component and type overrides live above the StyleX base layer, so the
 * component's ordinary weight class cannot win there by itself. Emitting the
 * reflected weight classes after authored component rules makes the public
 * `weight` prop a dependable override of a type or level default.
 */
function generateHeadingWeightOverrides(
  components: Record<string, unknown>,
  parts: string[],
  {
    surface,
    inheritedComponents,
    forceAll = false,
    authoredOnly = false,
  }: HeadingWeightOverrideOptions = {},
): void {
  const headingRules = components.heading;
  const headingRuleMap =
    headingRules &&
    typeof headingRules === 'object' &&
    !Array.isArray(headingRules)
      ? (headingRules as Record<string, unknown>)
      : undefined;
  if (!headingRuleMap && !forceAll) {
    return;
  }
  const inheritedHeadingRules = inheritedComponents?.heading;
  const inheritedHeadingRuleMap =
    inheritedHeadingRules && typeof inheritedHeadingRules === 'object'
      ? (inheritedHeadingRules as Record<string, unknown>)
      : undefined;

  for (const [weightName, weightValue] of Object.entries(
    HEADING_WEIGHT_TOKEN_MAP,
  )) {
    const styleKey = `weight:${weightName}`;
    const authoredWeight = headingRuleMap
      ? getAuthoredHeadingWeight(headingRuleMap, styleKey)
      : undefined;
    if (authoredOnly && authoredWeight === undefined) {
      continue;
    }
    const inheritedWeight = inheritedHeadingRuleMap
      ? getAuthoredHeadingWeight(inheritedHeadingRuleMap, styleKey)
      : undefined;
    const effectiveWeight = authoredWeight ?? inheritedWeight ?? weightValue;
    const suffix = parseStyleKey(styleKey);
    const selector = componentSelector('heading', suffix, surface);
    parts.push(`  ${selector} { font-weight: ${effectiveWeight}; }`);
  }
}

/**
 * The `fontWeight` a heading rule authors for `styleKey`, or undefined when
 * it has none. A value that cannot stay one declaration is treated as not
 * authored, so the override falls back to the inherited or token weight
 * instead of interpolating it; the drop itself is reported where that same
 * rule's declarations are emitted, so it is not reported twice here.
 */
function getAuthoredHeadingWeight(
  headingRuleMap: Record<string, unknown>,
  styleKey: string,
): string | undefined {
  const rule = headingRuleMap[styleKey];
  if (rule == null || typeof rule !== 'object' || Array.isArray(rule)) {
    return undefined;
  }
  const fontWeight = (rule as Record<string, unknown>).fontWeight;
  return typeof fontWeight === 'string' &&
    checkDeclarationValue(fontWeight) === null
    ? fontWeight
    : undefined;
}

/** Options shared by root, adaptation, and media-surface component lowering. */
interface ComponentRuleOptions {
  resetInheritedPaddingSpecificity?: boolean;
  surface?: MediaSurface;
  /** Receives dropped declarations; defaults to `console.warn`. */
  sink?: DiagnosticSink;
  /** Location prefix for diagnostics, e.g. `onDark.` or `adaptations[0].`. */
  location?: string;
  /**
   * The sides a media surface takes on a dark page beyond its light-page
   * side, whose color-mode blocks follow that side there.
   */
  darkPageSides?: ReadonlySet<MediaSide>;
}

/**
 * The declarations that a base block's inline padding gives the root target
 * of its component's `inlineSideVars`, such as TabList's root for a tab. A
 * color-mode block of the base block gives them too.
 */
function rootSideDeclarations(
  component: string,
  props: [string, string][],
): {target: string; declarations: [string, string][]} | null {
  const root = inlineSideVars[component]?.root;
  if (!root) {
    return null;
  }
  const [startVar, endVar] = root.vars;
  const sides = new Map<string, string>();
  for (const [prop, value] of props) {
    if (setsPhysicalInlineSide(prop, value)) {
      sides.clear();
      continue;
    }
    const side = inlinePaddingSides(prop, value);
    if (side?.start !== undefined) {
      sides.set(startVar, side.start);
    }
    if (side?.end !== undefined) {
      sides.set(endVar, side.end);
    }
  }
  return sides.size > 0
    ? {target: root.target, declarations: [...sides]}
    : null;
}

/**
 * Generate component override rules using stable `.astryx-*` target classes
 * and reflected `data-*` selectors for prop/state keys. Handles derived var
 * expansion and container padding mapping for every theme layer.
 */
function generateComponentRules(
  components: Record<string, Record<string, StyleOverrides>>,
  parts: string[],
  {
    resetInheritedPaddingSpecificity = false,
    surface,
    sink = warnToConsole,
    location: locationPrefix = '',
    darkPageSides = new Set<MediaSide>(),
  }: ComponentRuleOptions = {},
): void {
  // `field-box` shares its element with each input's own target. Its rules come
  // first, so an input's own rule wins at the same weight.
  const {'field-box': fieldBox, ...targets} = components;
  const ordered = fieldBox ? {'field-box': fieldBox, ...targets} : components;
  for (const [component, rules] of Object.entries(ordered)) {
    for (const [key, styles] of Object.entries(rules)) {
      /**
       * Emit a style block on a selector: its declarations, then its
       * pseudo-class overrides, each rule passed through `wrap`; then, for a
       * style key, its color-mode blocks.
       */
      const emit = (
        block: StyleOverrides,
        selector: string,
        location: string,
        wrap: (rule: string) => string,
        withModes: boolean,
        rootSelector?: string,
      ): void => {
        const props: [string, string][] = [];
        const nested: [string, StyleBlock][] = [];
        for (const [prop, value] of Object.entries(block)) {
          const isObject = value !== null && typeof value === 'object';
          // A pseudo-class override or a color-mode block nests. Anything
          // else is a declaration as written, so the boundary check reports
          // one that cannot be a declaration, such as a misspelled block key.
          if (
            isObject &&
            (prop.startsWith(':') ||
              (withModes && (prop === '@light' || prop === '@dark')))
          ) {
            nested.push([prop, value]);
            continue;
          }
          const text =
            typeof value === 'object' && value !== null
              ? JSON.stringify(value)
              : `${value}`;
          if (acceptDeclaration(toKebabCase(prop), text, location, sink)) {
            props.push([prop, text]);
          }
        }
        const finalProps = expandComponentDeclarations(
          component,
          props,
          resetInheritedPaddingSpecificity,
        );
        if (finalProps.length > 0) {
          const declarations = joinDeclarations(
            finalProps,
            location,
            sink,
            toKebabCase,
          );
          parts.push(wrap(`  ${selector} {\n${declarations}\n  }`));
        }
        // The base block's inline padding, and that of its color-mode blocks,
        // also reaches the root target whose edge math reads it.
        const root =
          rootSelector !== undefined && key === 'base'
            ? rootSideDeclarations(component, props)
            : null;
        if (root && rootSelector !== undefined) {
          const declarations = joinDeclarations(
            root.declarations,
            location,
            sink,
            toKebabCase,
          );
          parts.push(wrap(`  ${rootSelector} {\n${declarations}\n  }`));
        }
        for (const [pseudo, pseudoStyles] of nested) {
          // A pseudo-class block expands like its resting rule. A hovered
          // row's fill then reaches pinned cells through --table-row-overlay.
          // A pseudo-element block (`::before`) is another box. A derived
          // variable set there never reaches the element that reads it, so
          // the compiler writes the block as authored. This includes the CSS2
          // one-colon forms (`:before`, `:after`, `:first-line`,
          // `:first-letter`).
          const pseudoClass =
            pseudo.startsWith(':') &&
            !pseudo.includes('::') &&
            !/:(before|after|first-line|first-letter)(?![-\w])/i.test(pseudo);
          // The boundary check reads the authored declarations first, as it
          // does for the resting rule. So the author sees one warning for a
          // rejected declaration, under the name the theme wrote.
          const pseudoLocation = `${location}[${JSON.stringify(pseudo)}]`;
          const accepted: [string, string][] = [];
          if (pseudoClass) {
            for (const [prop, value] of Object.entries(pseudoStyles)) {
              if (value === undefined) {
                continue;
              }
              const text = stringifyTokenValue(value);
              if (
                acceptDeclaration(toKebabCase(prop), text, pseudoLocation, sink)
              ) {
                accepted.push([prop, text]);
              }
            }
          }
          const pseudoEntries = pseudoClass
            ? expandComponentDeclarations(
                component,
                accepted,
                resetInheritedPaddingSpecificity,
              )
            : Object.entries(pseudoStyles);
          if (pseudo.startsWith(':') && pseudoEntries.length > 0) {
            const declarations = joinDeclarations(
              pseudoEntries,
              pseudoLocation,
              sink,
              toKebabCase,
            );
            for (const rule of pseudoRules(selector, pseudo, declarations)) {
              parts.push(wrap(rule));
            }
          }
        }
        if (!withModes) {
          return;
        }
        // Color-mode blocks follow the rules they refine at the same weight,
        // so in their mode they win over the style key's own values, and in
        // the other mode they write nothing. Dark comes before light, as the
        // onDark and onLight surface overrides do.
        for (const name of ['dark', 'light'] as const) {
          const modeStyles = nested.find(([key]) => key === `@${name}`)?.[1];
          if (!modeStyles) {
            continue;
          }
          // `at` builds the mode's selector from a resting one, so the root
          // target's rule takes the same mode condition as the component's.
          const modeEmit = (
            at: (resting: string) => string,
            modeWrap: (rule: string) => string,
          ) =>
            emit(
              modeStyles,
              at(selector),
              `${location}[${JSON.stringify(`@${name}`)}]`,
              modeWrap,
              false,
              rootSelector === undefined ? undefined : at(rootSelector),
            );
          if (surface) {
            // A media surface fixes the mode: only its own block applies.
            if (sideOf(surface) === name) {
              modeEmit(resting => resting, wrap);
            }
            continue;
          }
          // The theme root decides outside media surfaces. Inside them, the
          // nearest surface decides, by ancestor conditions at the root's
          // weight (no scope proximity).
          const inside = (resting: string, ancestor: string) =>
            `:is(${resting}):where(${ancestor} *)`;
          // A surface marked `inverted` that no side rule matches is no
          // surface here: the root's block reaches inside it.
          const surfaces = marksInverted()
            ? `[data-${dataAttrNamespace}-media]`
            : `[data-${dataAttrNamespace}-media]:not([data-${dataAttrNamespace}-media="inverted"])`;
          const outsideSurfaces = `:where(:not(:scope ${surfaces} *))`;
          modeEmit(
            resting =>
              `${inside(resting, `:scope[${THEME_MODE_ATTR}="${name}"]`)}${outsideSurfaces}`,
            wrap,
          );
          // A system root under no forced mode draws in the page's scheme.
          // The root Theme names it on <html> when the page draws in one;
          // while none is named, the reader's preference decides. Under a
          // forced mode a system root follows the reader's preference.
          const system = `:scope:not([${THEME_MODE_ATTR}="light"], [${THEME_MODE_ATTR}="dark"])`;
          const forcedAround = `:is([${THEME_MODE_ATTR}="light"], [${THEME_MODE_ATTR}="dark"])`;
          const preference = (rule: string) =>
            wrap(`  @media (prefers-color-scheme: ${name}) {\n${rule}\n  }`);
          const unforcedSystem = (resting: string) =>
            `${inside(resting, `${system}:not(${forcedAround} *)`)}${outsideSurfaces}`;
          modeEmit(
            resting =>
              `${unforcedSystem(resting)}:where(${rootSchemeIs(name)} *)`,
            wrap,
          );
          modeEmit(
            resting =>
              `${unforcedSystem(resting)}:where(${ROOT_SCHEME_UNNAMED} *)`,
            preference,
          );
          modeEmit(
            resting =>
              `${inside(resting, `${forcedAround} ${system}`)}${outsideSurfaces}`,
            preference,
          );
          const nearest = (resting: string) =>
            `:is(${resting}):where(${nearestSurfaceIs(name).join(', ')})`;
          // A surface that takes another side on a dark page draws
          // that side's block inside it there, and not this one, before any
          // script names its side in `data-astryx-media`. A surface nested
          // in it keeps its own side, as on the nearest-surface chain.
          const onDarkPage = (side: MediaSide, preference: boolean) =>
            darkPageConditions(preference).flatMap(condition =>
              darkPageNearestIs(`${condition} ${mediaDarkPageIs(side)}`, side),
            );
          const byPreference = (rule: string) =>
            wrap(`  @media (prefers-color-scheme: dark) {\n${rule}\n  }`);
          const others = [...darkPageSides].filter(side => side !== name);
          if (others.length === 0) {
            modeEmit(nearest, wrap);
          } else {
            const plain = others.flatMap(side => onDarkPage(side, false));
            const preferred = others.flatMap(side => onDarkPage(side, true));
            modeEmit(
              resting => `${nearest(resting)}:where(:not(${plain.join(', ')}))`,
              rule =>
                wrap(
                  `  @media not all and (prefers-color-scheme: dark) {\n${rule}\n  }`,
                ),
            );
            modeEmit(
              resting =>
                `${nearest(resting)}:where(:not(${[...plain, ...preferred].join(', ')}))`,
              byPreference,
            );
          }
          if (darkPageSides.has(name)) {
            modeEmit(
              resting =>
                `:is(${resting}):where(${onDarkPage(name, false).join(', ')})`,
              wrap,
            );
            modeEmit(
              resting =>
                `:is(${resting}):where(${onDarkPage(name, true).join(', ')})`,
              byPreference,
            );
          }
        }
      };
      const rootTarget = inlineSideVars[component]?.root?.target;
      emit(
        styles,
        componentSelector(component, parseStyleKey(key), surface),
        componentLocation(locationPrefix, component, key),
        rule => rule,
        true,
        rootTarget === undefined
          ? undefined
          : componentSelector(rootTarget, '', surface),
      );
    }
  }
}

/** Theme's own color-mode attribute (`<Theme mode>` and `<html data-theme>`). */
const THEME_MODE_ATTR = 'data-theme';

/**
 * How many media surfaces of alternating modes, one inside another, a
 * color-mode block tells apart. CSS has no selector for an element's nearest
 * ancestor with an attribute: `@scope (A) to (B)` finds it, but a scoped rule
 * beats an unscoped or farther-scoped one of equal specificity by scope
 * proximity, so on a surface the block would override the theme root's
 * equal-weight rules (an explicit Heading weight) that win over it at the
 * root. The nearest surface is read from ancestor chains instead, one
 * condition per depth. Core nests a surface in a surface (a toast or a
 * lightbox over a MediaTheme) well within this; deeper, the block writes
 * nothing.
 */
const NEAREST_SURFACE_DEPTH = 5;

/**
 * Ancestor conditions (for `:where()`) that hold where the element's
 * nearest media surface in the theme is of `mode`. The surfaces around an
 * element, outermost first, form R runs of one mode; the nearest surface is
 * the last run's. Condition k is a chain of k surfaces alternating in mode
 * and ending in `mode` around the element, with no such chain one longer
 * ending in the other mode. When the last run is `mode`, the longest chain
 * ending in `mode` is R long and the longest ending in the other mode R - 1,
 * so condition R - 1 or R holds; when it is not, no condition holds. With
 * conditions 1 to NEAREST_SURFACE_DEPTH - 1, that reads R up to
 * NEAREST_SURFACE_DEPTH.
 */
/**
 * Selectors for elements whose nearest surface draws `side`, where `outer`
 * is a surface that draws `side` (a flipped surface on a dark page): inside
 * it and no nearer surface of the other side, or inside a nested surface of
 * `side` that follows one of the other side, down to the same depth as
 * nearestSurfaceIs.
 */
function darkPageNearestIs(outer: string, side: MediaSide): string[] {
  const other: MediaSide = side === 'dark' ? 'light' : 'dark';
  const pair = `${mediaSelector(other)} ${mediaSelector(side)}`;
  return Array.from(
    {length: Math.floor((NEAREST_SURFACE_DEPTH - 1) / 2)},
    (_, depth) => {
      const chain = [outer, ...Array.from({length: depth}, () => pair)].join(
        ' ',
      );
      return `${chain} *:not(${chain} ${mediaSelector(other)} *)`;
    },
  );
}

function nearestSurfaceIs(mode: MediaSide): string[] {
  const other: MediaSide = mode === 'dark' ? 'light' : 'dark';
  const chain = (length: number, last: MediaSide) =>
    Array.from({length}, (_, i) =>
      mediaSelector(
        (length - 1 - i) % 2 === 0 ? last : last === mode ? other : mode,
      ),
    ).join(' ');
  return Array.from(
    {length: NEAREST_SURFACE_DEPTH - 1},
    (_, i) =>
      `:scope ${chain(i + 1, mode)} *:not(:scope ${chain(i + 2, other)} *)`,
  );
}

/**
 * A component block's declarations with Core's derived variables added,
 * padding written to the container layout tokens, and the declarations a
 * derived entry replaces dropped.
 */
function expandComponentDeclarations(
  component: string,
  props: [string, string][],
  resetInheritedPaddingSpecificity: boolean,
): [string, string][] {
  // Derived var expansion: for each CSS property, check if the
  // component has derived var entries and emit additional declarations.
  // Entries are processed in order (priority).
  // - `vars`: emit internal CSS custom property declarations
  // - `expand: 'container'`: expand padding to container layout tokens
  // - `replaces: true`: emit only the var, dropping the source property
  // - `under`: write the property as the fallback of a component's variable
  let finalProps = props;
  const derivedProps: [string, string][] = [];
  let containerExpanded = false;
  const replacedProps = new Set<string>();

  // A radius of each corner, written to the container's corner variables
  // for a `corners` entry. A later
  // radius in the block replaces what an earlier one gave a corner, as the
  // cascade does on the element.
  const cornerProps = new Map<string, string>();
  const writesRadiusCorners = getDerivedVars(component, 'borderRadius').some(
    entry => entry.corners,
  );

  // Each inline side of a padding, written to the start and end variables
  // of the component's `inlineSideVars`. A later declaration in the block
  // replaces what an earlier one gave a side, as the cascade does on the
  // element.
  const sideProps = new Map<string, string>();
  const sideVars = inlineSideVars[component]?.vars;
  const sideVarPairs = sideVars ? [sideVars] : [];

  for (const [prop, value] of props) {
    if (writesRadiusCorners) {
      if (prop === 'borderRadius') {
        // The shorthand sets every corner: each physical one, and no
        // logical one (the container reads a logical corner first), here or
        // from a rule it overrides. `initial` leaves a variable without a
        // value, so the reader falls back to the physical corner.
        const corners = radiusCorners(value);
        for (const name of Object.values(RADIUS_CORNER_PROPS)) {
          cornerProps.delete(`${CONTAINER_RADIUS_VAR}-${name}`);
        }
        if (corners) {
          PHYSICAL_RADIUS_CORNERS.forEach((name, i) => {
            cornerProps.set(`${CONTAINER_RADIUS_VAR}-${name}`, corners[i]);
          });
          for (const name of LOGICAL_RADIUS_CORNERS) {
            cornerProps.set(`${CONTAINER_RADIUS_VAR}-${name}`, 'initial');
          }
        }
      } else if (prop in RADIUS_CORNER_PROPS) {
        const name = `${CONTAINER_RADIUS_VAR}-${RADIUS_CORNER_PROPS[prop]}`;
        cornerProps.delete(name);
        cornerProps.set(name, value);
      }
    }
    if (sideVarPairs.length > 0 && setsPhysicalInlineSide(prop, value)) {
      for (const pair of sideVarPairs) {
        for (const sideVar of pair) {
          sideProps.delete(sideVar);
        }
      }
    }
    const sides =
      sideVarPairs.length > 0 ? inlinePaddingSides(prop, value) : null;
    if (sides) {
      for (const [startVar, endVar] of sideVarPairs) {
        if (sides.start !== undefined) {
          sideProps.delete(startVar);
          sideProps.set(startVar, sides.start);
        }
        if (sides.end !== undefined) {
          sideProps.delete(endVar);
          sideProps.set(endVar, sides.end);
        }
      }
    }
    const derived = getDerivedVars(component, prop);
    // Padding longhands (paddingBlock, paddingInline, etc.) also
    // match the 'padding' derived entry for container expansion.
    const paddingDerived =
      PADDING_PROPS.has(prop) && prop !== 'padding'
        ? getDerivedVars(component, 'padding')
        : [];
    for (const entry of [...derived, ...paddingDerived]) {
      if (entry.expand === 'container' && PADDING_PROPS.has(prop)) {
        containerExpanded = true;
      }
      if (entry.replaces) {
        replacedProps.add(prop);
      }
      // A side variable takes its side above, never the value as written.
      for (const varName of entry.vars ?? []) {
        if (!sideVars?.includes(varName)) {
          derivedProps.push([varName, value]);
        }
      }
    }
    // A physical block longhand reaches the container expansion only. It
    // names one edge, so it must not feed a `vars` entry above, which
    // carries the padding for the whole box.
    if (
      prop in PHYSICAL_BLOCK_PADDING_PROPS &&
      getDerivedVars(component, 'padding').some(e => e.expand === 'container')
    ) {
      containerExpanded = true;
    }
  }

  // Container padding expansion: replace padding props with
  // component-scoped container tokens for layout integration.
  if (containerExpanded) {
    const paddingProps = props.filter(([p]) => CONTAINER_PADDING_PROPS.has(p));
    const nonPaddingProps = props.filter(
      ([p]) => !CONTAINER_PADDING_PROPS.has(p),
    );
    const parsed = parsePadding(paddingProps);
    const containerTokens = expandContainerPadding(
      component,
      parsed,
      resetInheritedPaddingSpecificity,
    );
    finalProps = [...nonPaddingProps, ...containerTokens];
  }

  // Drop properties whose derived entry set `replaces` — their value is
  // carried by the emitted var and must not land on the class element.
  if (replacedProps.size > 0) {
    finalProps = finalProps.filter(([p]) => !replacedProps.has(p));
  }

  finalProps = finalProps.map(([prop, value]) => {
    const under = getDerivedVars(component, prop).find(e => e.under)?.under;
    return [prop, under ? `var(${under}, ${value})` : value];
  });

  derivedProps.push(...cornerProps, ...sideProps);
  if (derivedProps.length > 0) {
    finalProps = [...finalProps, ...derivedProps];
  }
  return finalProps;
}

/**
 * Generate prose HTML element default rules (h1-h6, p, small, code, hr).
 * Wrapped in :where() for zero specificity — these are defaults that
 * any class-based style (StyleX, .astryx-* overrides) should beat.
 * The caller places these in the reset layer (not astryx-theme) so they
 * sit below all component styles in the cascade.
 */
function generateProseRules(
  val: (key: string) => string,
  parts: string[],
): void {
  parts.push(`  :where(h1, h2, h3, h4, h5, h6) {
    font-family: var(--font-family-heading);
    color: var(--color-text-primary);
  }`);

  for (let level = 1; level <= 6; level++) {
    parts.push(`  :where(h${level}) {
    font-size: ${val(`--text-heading-${level}-size`)};
    font-weight: ${val(`--text-heading-${level}-weight`)};
    line-height: ${val(`--text-heading-${level}-leading`)};
  }`);
  }

  parts.push(`  :where(p) {
    font-family: var(--font-family-body);
    font-size: ${val('--text-body-size')};
    font-weight: ${val('--text-body-weight')};
    line-height: ${val('--text-body-leading')};
    color: var(--color-text-primary);
  }`);

  parts.push(`  :where(small) {
    font-size: ${val('--text-supporting-size')};
    font-weight: ${val('--text-supporting-weight')};
    line-height: ${val('--text-supporting-leading')};
    color: var(--color-text-secondary);
  }`);

  parts.push(`  :where(code, pre) {
    font-family: var(--font-family-code);
    font-size: ${val('--text-code-size')};
    line-height: ${val('--text-code-leading')};
  }`);

  parts.push(`  :where(hr) {
    border: none;
    border-top: 1px solid var(--color-border);
  }`);
}

/**
 * The Link color props whose color Core tints on hover.
 * <!-- SYNC: packages/core/src/Link/Link.tsx (linkColorStyles) -->
 */
const LINK_HOVER_TINTED = new Set(['primary', 'secondary', 'accent']);

/**
 * Generate prop-level color override rules for text/heading/link components.
 * These ensure color prop classes override theme token changes.
 */
function generateColorOverrides(
  components: Record<string, unknown>,
  parts: string[],
  surface?: MediaSurface,
): void {
  const TEXT_COLOR_MAP: Record<string, string> = {
    primary: 'var(--color-text-primary)',
    secondary: 'var(--color-text-secondary)',
    disabled: 'var(--color-text-disabled)',
    placeholder: 'var(--color-text-secondary)',
    accent: 'var(--color-text-accent)',
    // A label that follows its owner's color, such as a Link's, keeps doing
    // so when a theme styles the target's base color.
    inherit: 'inherit',
  };

  const touchesText = 'text' in components;
  const touchesHeading = 'heading' in components;
  const touchesLink = 'link' in components;

  if (touchesText || touchesHeading || touchesLink) {
    for (const [colorName, colorValue] of Object.entries(TEXT_COLOR_MAP)) {
      if (touchesText) {
        parts.push(
          `  ${componentSelector('text', parseStyleKey(`color:${colorName}`), surface)} { color: ${colorValue}; }`,
        );
      }
      if (touchesHeading) {
        parts.push(
          `  ${componentSelector('heading', parseStyleKey(`color:${colorName}`), surface)} { color: ${colorValue}; }`,
        );
      }
      if (touchesLink) {
        const pin = componentSelector(
          'link',
          parseStyleKey(`color:${colorName}`),
          surface,
        );
        parts.push(`  ${pin} { color: ${colorValue}; }`);
        // On hover Core mixes the hover tint into these colors, so the pin
        // holds that tint of the prop's color there too, at no added weight:
        // a theme's own hover color for the color key wins over it.
        if (LINK_HOVER_TINTED.has(colorName)) {
          parts.push(
            `  @media (hover: hover) {\n    ${pin}:where(:hover)${HOVER_DISABLED_GUARD} { color: color-mix(in srgb, ${colorValue}, var(--color-tint-hover) 15%); }\n  }`,
          );
        }
      }
    }
  }
}

/**
 * Map a Text `size` prop value to its raw font-size token.
 * Mirrors `sizeStyles` in `Text/text.stylex.ts` (note `xsm` → `--font-size-xs`).
 * <!-- SYNC: packages/core/src/Text/text.stylex.ts (sizeStyles) -->
 */
const TEXT_SIZE_TOKEN_MAP: Record<string, string> = {
  '4xs': 'var(--font-size-4xs)',
  '3xs': 'var(--font-size-3xs)',
  '2xs': 'var(--font-size-2xs)',
  xsm: 'var(--font-size-xs)',
  sm: 'var(--font-size-sm)',
  base: 'var(--font-size-base)',
  lg: 'var(--font-size-lg)',
  xl: 'var(--font-size-xl)',
  '2xl': 'var(--font-size-2xl)',
  '3xl': 'var(--font-size-3xl)',
  '4xl': 'var(--font-size-4xl)',
};

/**
 * The font sizes of a theme's own Text rule for a `size`: its `fontSize`, and
 * the `fontSize` of its `@light` and `@dark` blocks. It is null when the rule
 * sets none that can stay one declaration. Only the font size is taken. A
 * `font` shorthand or another declaration would reset the type's line height,
 * family and weight, which `size` keeps. A refused value counts as not
 * authored, so the inherited rule or Core's token applies; the refusal is
 * reported where the rule itself is emitted.
 */
function authoredSizeFont(
  components: Record<string, unknown> | undefined,
  sizeName: string,
): Record<string, unknown> | null {
  const text = components?.text as Record<string, unknown> | undefined;
  const rule = text?.[`size:${sizeName}`];
  const sizeOf = (block: unknown): string | undefined => {
    if (block == null || typeof block !== 'object' || Array.isArray(block)) {
      return undefined;
    }
    const value = (block as Record<string, unknown>).fontSize;
    if (value == null) {
      return undefined;
    }
    const written = stringifyTokenValue(value);
    return checkDeclarationValue(written) === null ? written : undefined;
  };
  if (rule == null || typeof rule !== 'object' || Array.isArray(rule)) {
    return null;
  }
  const font: Record<string, unknown> = {};
  const size = sizeOf(rule);
  if (size !== undefined) {
    font.fontSize = size;
  }
  for (const mode of ['@light', '@dark']) {
    const modeSize = sizeOf((rule as Record<string, unknown>)[mode]);
    if (modeSize !== undefined) {
      font[mode] = {fontSize: modeSize};
    }
  }
  return Object.keys(font).length > 0 ? font : null;
}

/** A sink for a re-emitted declaration: its first emission already reported it. */
const SILENT_SINK: DiagnosticSink = () => {};

/**
 * Generate `size`-prop font-size overrides for the Text component.
 *
 * The `size` prop is documented as a font-size override that wins over the
 * size implied by `type`. Its StyleX class lives in `@layer astryx-base`, but a
 * theme's per-type font-size rule (`.astryx-text.<type>`) lives in the higher
 * `@layer astryx-theme`, so the layer cascade let the theme silently shadow
 * `size` for any `type` the theme styled. Re-emitting the size classes here —
 * same layer as the type rules, same `.astryx-text.<x>` specificity, later in
 * source — restores `size` as a real override.
 *
 * A size the theme styles keeps the theme's font size. Core's token rule comes
 * first, and the size rule's font sizes follow it, after the type rules. So
 * they win in any authored order, and a value the browser drops falls back to
 * the token. At the theme root, a size whose rule sets a font size only in a
 * color mode keeps Core's token as its base. On a media surface, what the
 * surface's own rule leaves unset comes from the root theme's size rule
 * (`inherited`), then Core's token. Adaptations do not call this per block;
 * `generateAdaptationCSS` writes one root guard and replays each rule's own
 * sizes after every block.
 *
 * Only `font-size` is overridden; line-height and other type properties are
 * intentionally preserved, matching the prop's documented contract.
 *
 * Gated on the theme touching `text` (which includes the auto-generated
 * type-scale rules) — with no theme type rule to beat, the base-layer StyleX
 * class already wins and no override is needed. `forceAll` drops the gate, for
 * the guard after adaptation blocks that restyle a type. `authoredOnly` emits
 * only the font sizes `components` itself sets, with no token and nothing
 * inherited, so a conditional block replays just its own writes.
 */
function generateSizeOverrides(
  components: Record<string, unknown>,
  parts: string[],
  {
    surface,
    inherited,
    rules = {},
    forceAll = false,
    authoredOnly = false,
  }: {
    surface?: MediaSurface;
    inherited?: Record<string, unknown>;
    rules?: ComponentRuleOptions;
    forceAll?: boolean;
    authoredOnly?: boolean;
  } = {},
): void {
  if (!forceAll && !('text' in components)) {
    return;
  }
  for (const [sizeName, sizeValue] of Object.entries(TEXT_SIZE_TOKEN_MAP)) {
    const suffix = parseStyleKey(`size:${sizeName}`);
    if (!authoredOnly) {
      parts.push(
        `  ${componentSelector('text', suffix, surface)} { font-size: ${sizeValue}; }`,
      );
    }
    const own = authoredSizeFont(components, sizeName);
    if (authoredOnly) {
      if (own) {
        generateComponentRules(
          {text: {[`size:${sizeName}`]: own as StyleOverrides}},
          parts,
          {...rules, surface, sink: SILENT_SINK},
        );
      }
      continue;
    }
    const root = authoredSizeFont(inherited, sizeName);
    if (!(own ?? root)) {
      continue;
    }
    // What this layer's rule leaves unset comes from the root theme's size
    // rule, then the token above. A base font size of this layer's own covers
    // both modes, as its rule does in the cascade, so the root's mode sizes
    // fill in only without it.
    const ownBase = own?.fontSize;
    const block: Record<string, unknown> = {};
    const base = ownBase ?? root?.fontSize;
    if (base !== undefined) {
      block.fontSize = base;
    }
    for (const mode of ['@light', '@dark']) {
      const modeSize =
        own?.[mode] ?? (ownBase === undefined ? root?.[mode] : undefined);
      if (modeSize !== undefined) {
        block[mode] = modeSize;
      }
    }
    generateComponentRules(
      {text: {[`size:${sizeName}`]: block as StyleOverrides}},
      parts,
      {
        ...rules,
        surface,
        sink: SILENT_SINK,
      },
    );
  }
}

/**
 * Generate theme rules split into component and prose groups.
 *
 * Prose element rules (h1-h6, p, small, code, hr) style bare HTML elements
 * as themed defaults — conceptually the same tier as the CSS reset. They
 * belong in the reset layer so any class-based style wins.
 *
 * Component rules (tokens, stable .astryx-* targets plus data-* selectors) are
 * that need to beat StyleX — they stay in astryx-theme (above StyleX layers).
 */
export function generateThemeRulesSplit(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeRulesSplit {
  return withInvertedSides(theme, () =>
    generateThemeRulesSplitOnce(theme, warnings),
  );
}

function generateThemeRulesSplitOnce(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeRulesSplit {
  const allRules = generateThemeRules(theme, warnings);

  const prose: string[] = [];
  const component: string[] = [];

  for (const rule of allRules) {
    if (rule.trimStart().startsWith(':where(')) {
      prose.push(rule);
    } else {
      component.push(rule);
    }
  }

  return {component, prose};
}

/**
 * A theme's adaptation rules as concrete writes, for a runtime or a built
 * theme. Internal; Theme.tsx reads it too.
 */
export function resolvedAdaptationRules(
  theme: DefinedTheme,
): ResolvedThemeAdaptationRule[] {
  // Retained metadata is part of the built-theme contract. Validate it even
  // when a concrete rule cache is present so a stale or malformed breakpoint
  // map cannot bypass the same checks live themes receive.
  const normalized =
    theme.__adaptations === undefined
      ? undefined
      : normalizeThemeAdaptations(theme.name, theme.__adaptations, undefined);
  if (Array.isArray(theme.__adaptationRules)) {
    return theme.__adaptationRules;
  }
  if (normalized === undefined) {
    return [];
  }
  return (
    resolveThemeAdaptationRules(
      theme.name,
      normalized,
      theme.__axes ?? {},
      theme.tokens,
      theme.localTokens,
      theme.components,
    ) ?? []
  );
}

/**
 * Root tokens that a media surface re-declares, so that they resolve under the
 * surface's own color scheme.
 *
 * A bundler that lowers `light-dark()` for older browsers writes each value as
 * `var()` switches. A custom property resolves its `var()` references on the
 * element that declares it. So the theme root fixes such a token in the page's
 * scheme, and a surface that does not re-declare it inherits that value. A
 * token depends on the scheme when its value holds `light-dark()` or refers to
 * a token in `values` that does. A token outside `values`, such as a Core
 * default, resolves on the page root, where a surface re-declaration cannot
 * change it.
 */
function schemeDependentEntries(
  values: Record<string, string>,
  candidates: Iterable<string>,
  exclude: ReadonlySet<string>,
): [string, string][] {
  const dependsOnScheme = schemeDependence(values);
  const entries: [string, string][] = [];
  for (const name of candidates) {
    if (!exclude.has(name) && dependsOnScheme(name)) {
      entries.push([name, values[name]]);
    }
  }
  return entries;
}

/** Whether a token in `values` depends on the color scheme. */
function schemeDependence(
  values: Record<string, string>,
): (name: string) => boolean {
  const known = new Map<string, boolean>();
  const dependsOnScheme = (name: string, visiting: Set<string>): boolean => {
    const result = known.get(name);
    if (result !== undefined) {
      return result;
    }
    const value = values[name];
    if (typeof value !== 'string' || visiting.has(name)) {
      return false;
    }
    visiting.add(name);
    const analysis = analyzeDeclarationValue(value);
    const isDependent =
      analysis.functions.includes('light-dark') ||
      analysis.references.some(reference =>
        dependsOnScheme(reference, visiting),
      );
    visiting.delete(name);
    known.set(name, isDependent);
    return isDependent;
  };
  return (name: string) => dependsOnScheme(name, new Set());
}

const ROOT_ALIAS_PREFIX = '--_theme-root-';

/**
 * A custom property name written back as CSS. The scanner decodes escapes, so
 * a name such as `--brand\.muted` reads as `--brand.muted`; each character
 * that is not a name character is escaped again.
 */
function serializeCustomPropertyName(name: string): string {
  let written = '';
  for (const character of name) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 0) {
      written += '\uFFFD';
    } else if (code < 0x20 || code === 0x7f) {
      written += `\\${code.toString(16)} `;
    } else if (code >= 0x80 || /[A-Za-z0-9_-]/.test(character)) {
      written += character;
    } else {
      written += `\\${character}`;
    }
  }
  return written;
}

/** The root alias of a token, as CSS. */
function rootAliasName(reference: string): string {
  return serializeCustomPropertyName(
    `${ROOT_ALIAS_PREFIX}${reference.slice(2)}`,
  );
}

/**
 * The call `var(<name>, <fallback>)` written as `var(--_theme-root-<name>,
 * <fallback>)`, with the name written back as CSS. `nameEnd` is where
 * the name as written ends in `call`, in any spelling the scanner reads.
 */
function rootAliasCall(
  reference: string,
  call: string,
  nameEnd: number,
  aliases: Set<string>,
): string {
  aliases.add(reference);
  return `var(${rootAliasName(reference)}${call.slice(nameEnd)}`;
}

/**
 * The value with each reference to a token the surface does not hold pointed
 * at the token's root alias, with the same fallback. References in a fallback
 * are pointed the same way. Each token it writes an alias for is added to
 * `aliases`, so the theme root declares every alias a surface reads. A later
 * reference that drops the re-declaration can leave an alias that no surface
 * reads.
 */
function withRootAliasesFor(
  value: string,
  held: ReadonlySet<string>,
  aliases: Set<string>,
): string {
  return substituteVarReferences(value, (reference, call, nameEnd) => {
    if (held.has(reference) || reference.startsWith(ROOT_ALIAS_PREFIX)) {
      return null;
    }
    return withRootAliasesFor(
      rootAliasCall(reference, call, nameEnd, aliases),
      held,
      aliases,
    );
  });
}

/**
 * A block's re-declarations. Each reference to a token the surface does not
 * hold with its own value points at the token's root alias. The root resolves
 * the alias, so the surface reads the value other descendants of the root
 * read. The surface holds its own tokens and each re-declaration that is not
 * `inherit`. `carried` are re-declarations that apply under the block but
 * that it does not restate. The block restates each carried one that refers
 * to a token it does not hold.
 */
function withRootAliases(
  entries: [string, string][],
  carried: ReadonlyArray<[string, string]>,
  ownNames: ReadonlySet<string>,
  aliases: Set<string>,
): [string, string][] {
  const restatedNames = new Set(entries.map(([name]) => name));
  const held = new Set(ownNames);
  for (const [name, value] of carried) {
    if (!restatedNames.has(name) && value !== 'inherit') {
      held.add(name);
    }
  }
  for (const [name, value] of entries) {
    if (value === 'inherit') {
      held.delete(name);
    } else {
      held.add(name);
    }
  }
  const aliased = entries.map(([name, value]): [string, string] => [
    name,
    value === 'inherit' ? value : withRootAliasesFor(value, held, aliases),
  ]);
  for (const [name, value] of carried) {
    if (restatedNames.has(name) || value === 'inherit') {
      continue;
    }
    const restated = withRootAliasesFor(value, held, aliases);
    if (restated !== value) {
      aliased.push([name, restated]);
    }
  }
  return aliased;
}

/**
 * The theme root's declarations of the private aliases that the media-surface
 * blocks refer to. Each alias resolves on the theme root. There the token it
 * names takes its value from the root or an ancestor. So a surface reads the
 * value every other descendant of the root reads.
 */
function rootAliasEntries(references: ReadonlySet<string>): [string, string][] {
  return [...references]
    .sort()
    .map(reference => [
      rootAliasName(reference),
      `var(${serializeCustomPropertyName(reference)})`,
    ]);
}

/**
 * The value a re-declared root token takes on a media surface, or `null` when
 * the surface must not re-declare it. Without lowering, the root resolves a
 * reference and the surface inherits the result, so the surface's own value
 * never applies. So a reference to a token the surface declares itself takes
 * the theme's value of that token when the value depends on the scheme. It
 * takes the token's root alias when the value ignores the scheme. When the
 * theme does not declare the referenced token, its value comes from an
 * ancestor this theme cannot see, so the token is not re-declared. Any other
 * reference stays as it is. `withRootAliases` then points it at the root
 * alias when the surface does not hold the token.
 */
function withRootValuesForSurfaceTokens(
  value: string,
  surfaceNames: ReadonlySet<string>,
  declaredValues: Record<string, string>,
  aliases: Set<string>,
  resolving: ReadonlySet<string> = new Set(),
): string | null {
  let isUnknown = false;
  const dependsOnScheme = schemeDependence(declaredValues);
  const result = substituteVarReferences(value, (reference, call, nameEnd) => {
    if (resolving.has(reference) || reference.startsWith(ROOT_ALIAS_PREFIX)) {
      return null;
    }
    const declared = declaredValues[reference];
    // A token the surface does not hold keeps its reference here.
    // `withRootAliases` points it at the root alias later.
    if (!surfaceNames.has(reference)) {
      return null;
    }
    // The surface sets this token, but the theme's value ignores the scheme.
    // The root alias reads it on the theme root, so a value set there still
    // reaches the surface.
    if (typeof declared === 'string' && !dependsOnScheme(reference)) {
      return rootAliasCall(reference, call, nameEnd, aliases);
    }
    // The flag ranks the declaration; it is not part of the value the
    // reference reads.
    const replaced =
      typeof declared !== 'string'
        ? null
        : withRootValuesForSurfaceTokens(
            withoutImportantFlag(declared),
            surfaceNames,
            declaredValues,
            aliases,
            new Set([...resolving, reference]),
          );
    if (replaced === null) {
      isUnknown = true;
    }
    return replaced;
  });
  return isUnknown ? null : result;
}

/** Each entry's surface value; an entry the surface must not re-declare is dropped. */
function surfaceValues(
  entries: [string, string][],
  surfaceNames: ReadonlySet<string>,
  declaredValues: Record<string, string>,
  aliases: Set<string>,
): [string, string][] {
  return entries.flatMap(([name, value]): [string, string][] => {
    const surfaceValue = withRootValuesForSurfaceTokens(
      value,
      surfaceNames,
      declaredValues,
      aliases,
    );
    return surfaceValue === null ? [] : [[name, surfaceValue]];
  });
}

/**
 * Drops re-declarations that would close a `var()` cycle with the surface's
 * own declarations. A custom property in a cycle is invalid, so such a token
 * keeps its inherited value instead.
 */
function withoutDeclarationCycles(
  replayed: [string, string][],
  own: [string, string][],
): [string, string][] {
  let kept = replayed;
  for (;;) {
    const declared = Object.fromEntries([...kept, ...own]);
    const next = kept.filter(
      ([name, value]) =>
        !tokenValuesWouldHaveCycleWithValue(declared, name, value),
    );
    if (next.length === kept.length) {
      return kept;
    }
    kept = next;
  }
}

/**
 * Per surface, the tokens one adaptation rule's block restates and the names
 * the surface keeps as its own under that rule.
 */
type RuleSurfaceReplays = Map<
  'dark' | 'light',
  {restated: Map<string, string>; excluded: Set<string>}
>;

/**
 * Blocks for a later rule that matches together with an earlier one. Each
 * rule's surface block restates values that the root resolves under that rule
 * alone. When both rules match, the root resolves a reference with the values
 * of both, so the later rule's restatement can be wrong. There the surface
 * inherits the token instead, which is the value the root resolves. The block
 * applies only where both queries match, and follows the later rule's block.
 */
function overlappingRuleBlocks(
  laterIndex: number,
  rules: ReadonlyArray<{query: string}>,
  scopeSelector: string,
  context: {
    rootValues: Record<string, string>;
    ruleRootValues: ReadonlyArray<Record<string, string>>;
    ruleSurfaceReplays: ReadonlyArray<RuleSurfaceReplays>;
    surfaceReplays: ReadonlyMap<'dark' | 'light', [string, string][]>;
    sink: DiagnosticSink;
    /** Each rule's own values per side (the surface's tokens and roles). */
    ruleOwnBySide: ReadonlyArray<
      ReadonlyMap<MediaSide, ReadonlyMap<string, string>>
    >;
    /** The tokens whose root aliases the surfaces read, added to as written. */
    aliases: Set<string>;
    /** The dark-page copies of a query's restatements. */
    darkPageRestatements: (
      restatedBySide: ReadonlyMap<MediaSide, [string, string][]>,
      ownBySide: ReadonlyMap<MediaSide, ReadonlyMap<string, string>>,
      shownBySide: ReadonlyMap<MediaSide, ReadonlyMap<string, string>>,
      location: string,
    ) => string[];
  },
): string[] {
  const {
    rootValues,
    ruleRootValues,
    ruleSurfaceReplays,
    surfaceReplays,
    sink,
    ruleOwnBySide,
    aliases,
    darkPageRestatements,
  } = context;
  const later = ruleSurfaceReplays[laterIndex];
  const blocks: string[] = [];
  for (let earlierIndex = 0; earlierIndex < laterIndex; earlierIndex++) {
    const earlier = ruleSurfaceReplays[earlierIndex];
    const declared = {
      ...rootValues,
      ...ruleRootValues[earlierIndex],
      ...ruleRootValues[laterIndex],
    };
    const parts: string[] = [];
    const overlapBySide = new Map<MediaSide, [string, string][]>();
    const shownBySide = new Map<MediaSide, ReadonlyMap<string, string>>();
    for (const surface of ['dark', 'light'] as const) {
      const laterReplays = later.get(surface);
      const earlierReplays = earlier.get(surface);
      if (!laterReplays || !earlierReplays) {
        continue;
      }
      const excluded = new Set([
        ...laterReplays.excluded,
        ...earlierReplays.excluded,
      ]);
      // The surface's re-declarations where both queries match, later wins.
      const shownUnderBoth = new Map([
        ...(surfaceReplays.get(surface) ?? []),
        ...earlierReplays.restated,
        ...laterReplays.restated,
      ]);
      shownBySide.set(surface, shownUnderBoth);
      const held = new Set([
        ...excluded,
        ...[...shownUnderBoth]
          .filter(([, value]) => value !== 'inherit')
          .map(([name]) => name),
      ]);
      const inherited: [string, string][] = [];
      for (const name of new Set([
        ...laterReplays.restated.keys(),
        ...earlierReplays.restated.keys(),
      ])) {
        const shown =
          laterReplays.restated.get(name) ?? earlierReplays.restated.get(name);
        if (excluded.has(name) || shown === undefined || shown === 'inherit') {
          continue;
        }
        const value = declared[name];
        const resolvedValue =
          typeof value === 'string'
            ? withRootValuesForSurfaceTokens(
                value,
                excluded,
                declared,
                new Set(),
              )
            : null;
        // A comparison only: an alias it would write is not emitted.
        const resolved =
          resolvedValue === null
            ? null
            : withRootAliasesFor(resolvedValue, held, new Set());
        if (resolved !== shown) {
          inherited.push([name, 'inherit']);
        }
      }
      // A value that refers to a token the surface now inherits is restated
      // with that token's root alias.
      const overlapEntries =
        inherited.length > 0
          ? withRootAliases(
              inherited,
              [...shownUnderBoth].filter(
                ([name]) => !inherited.some(([n]) => n === name),
              ),
              excluded,
              aliases,
            )
          : [];
      if (overlapEntries.length > 0) {
        const declarations = joinDeclarations(
          overlapEntries,
          `adaptations[${laterIndex}].on${surface}.tokens.`,
          sink,
        );
        parts.push(`  ${mediaSelector(surface)} {\n${declarations}\n  }`);
        overlapBySide.set(surface, overlapEntries);
      }
    }
    parts.push(
      ...darkPageRestatements(
        overlapBySide,
        ruleOwnBySide[laterIndex] ?? new Map(),
        shownBySide,
        `adaptations[${laterIndex}]`,
      ),
    );
    if (parts.length > 0) {
      blocks.push(
        `@media ${rules[earlierIndex].query} {\n${generateAdaptationMediaBlock(
          rules[laterIndex].query,
          parts,
          scopeSelector,
        )}\n}`,
      );
    }
  }
  return blocks;
}

/**
 * Generate CSS for on-media token and component overrides.
 *
 * Emitted in an unbounded @scope (no `to` limit) so the rules can reach
 * [data-astryx-media] elements. Parent theme component overrides flow through
 * to media contexts — only tokens change. Themes can further customize
 * via onDark.components / onLight.components.
 */
export function generateOnMediaCSS(
  theme: DefinedTheme,
  warnings?: string[],
): string {
  return withInvertedSides(theme, () =>
    generateOnMediaCSSOnce(theme, warnings),
  );
}

function generateOnMediaCSSOnce(
  theme: DefinedTheme,
  warnings?: string[],
): string {
  const parts: string[] = [];
  const scopeSelector = themeScopeStart(theme.name);
  const sink = diagnosticSink(warnings);
  const context = statusRoleGenerationContext(theme);
  const {rules, rootAliases} = context;
  const mediaStatusRoleDefaults = new Map<
    'dark' | 'light',
    [string, string][]
  >();
  // The values the theme root declares.
  const rootValues: Record<string, string> = {
    ...theme.tokens,
    ...Object.fromEntries(rootAliases),
    ...theme.localTokens,
  };
  const surfaceOwnNames = new Map<'dark' | 'light', Set<string>>();
  const surfaceReplays = new Map<'dark' | 'light', [string, string][]>();
  // The root aliases the surface blocks write, so the theme root declares
  // exactly those.
  const aliases = new Set<string>();

  // One surface's token and component rules, into `out`.
  // A dark-page copy repeats rules already checked, so it reports nothing.
  const quiet: DiagnosticSink = () => {};
  /**
   * One side's own token entries and its re-declarations of the root's
   * scheme-dependent values. The generator works each side out once, and
   * every surface of that side writes the same entries.
   */
  const sideTokens = new Map<
    MediaSide,
    {own: [string, string][]; replayed: [string, string][]}
  >();
  const tokensOf = (
    side: MediaSide,
  ): {own: [string, string][]; replayed: [string, string][]} | null => {
    const known = sideTokens.get(side);
    if (known) {
      return known;
    }
    const onMedia = side === 'dark' ? theme.__onDark : theme.__onLight;
    if (!onMedia) {
      return null;
    }
    // Token overrides. MediaTheme writes on a descendant surface, so a source
    // alias must be local unless an authored root/adaptation role owns it.
    const statusRoleDefaults = generatedMediaStatusRoleDefaults(
      onMedia.tokens,
      theme.tokens,
      theme.localTokens,
      rules,
      rootAliases,
      generatedScopedRoles(theme),
    );
    mediaStatusRoleDefaults.set(side, statusRoleDefaults);
    const ownNames = new Set([
      ...Object.keys(onMedia.tokens),
      ...statusRoleDefaults.map(([role]) => role),
    ]);
    surfaceOwnNames.set(side, ownNames);
    const own: [string, string][] = [
      ...Object.entries(onMedia.tokens),
      ...statusRoleDefaults,
    ];
    const replayed = withRootAliases(
      withoutDeclarationCycles(
        surfaceValues(
          schemeDependentEntries(rootValues, Object.keys(rootValues), ownNames),
          ownNames,
          rootValues,
          aliases,
        ),
        own,
      ),
      [],
      ownNames,
      aliases,
    );
    surfaceReplays.set(side, replayed);
    const result = {own, replayed};
    sideTokens.set(side, result);
    return result;
  };

  // One rule for both sides holds each base re-declaration that both sides
  // write with the same value. With both sides defined, every surface also
  // matches a side rule, so it still gets that value. Font sizes stay in the
  // side rules: there the reader's text size reads them together. The
  // restatements under adaptation queries stay in each side rule.
  const darkTokens = tokensOf('dark');
  const lightTokens = tokensOf('light');
  const lightReplayed = new Map(lightTokens?.replayed ?? []);
  const shared =
    darkTokens && lightTokens
      ? darkTokens.replayed.filter(
          ([name, value]) =>
            lightReplayed.get(name) === value &&
            !/^--(?:font-size-|text-.*-size$)/.test(name),
        )
      : [];
  const sharedNames = new Set(shared.map(([name]) => name));
  if (shared.length > 0) {
    parts.push(
      `  ${mediaSelector('dark')}, ${mediaSelector('light')} {\n${joinDeclarations(
        shared,
        'onDark.tokens',
        quiet,
      )}\n  }`,
    );
  }

  const emitSurface = (surface: MediaSurface, out: string[]): void => {
    const surfaceSink =
      surface.includes('@') && !surface.endsWith('@unflipped') ? quiet : sink;
    const side = sideOf(surface);
    const onMedia = side === 'dark' ? theme.__onDark : theme.__onLight;
    const tokens = tokensOf(side);
    if (!onMedia || !tokens) {
      return;
    }
    const location = side === 'dark' ? 'onDark.' : 'onLight.';

    const tokenEntries = [
      ...tokens.replayed.filter(([name]) => !sharedNames.has(name)),
      ...tokens.own,
    ];
    if (tokenEntries.length > 0) {
      // The surface re-declares font sizes the way a theme's root does, so they
      // keep following the reader's text size there (see dynamicType.ts).
      const declarations = joinDeclarations(
        readerTextSizeEntries(tokenEntries),
        `${location}tokens`,
        surfaceSink,
      );
      out.push(`  ${mediaSelector(surface)} {\n${declarations}\n  }`);
    }

    // Component overrides use the same lowering as root and adaptations so a
    // surface writes the same derived leaf and can win by source order.
    if (onMedia.components) {
      generateComponentRules(onMedia.components, out, {
        resetInheritedPaddingSpecificity: true,
        surface,
        sink: surfaceSink,
        location,
      });
      generateColorOverrides(onMedia.components, out, surface);
      generateSizeOverrides(onMedia.components, out, {
        surface,
        inherited: theme.components,
        rules: {resetInheritedPaddingSpecificity: true, location},
      });

      // Apply the effective explicit Heading weight after media-specific type
      // rules. A surface-authored target wins, followed by the inherited main
      // target and then the built-in token fallback.
      generateHeadingWeightOverrides(onMedia.components, out, {
        surface,
        inheritedComponents: theme.components,
      });
    }
  };
  // A surface that takes another side on a dark page (a toast's card, whose
  // fill flips with the page) carries that side as a second attribute, so
  // its first paint is right before any script measures it. Its rules come
  // after both sides' own and only for a theme whose surfaces flip.
  const flipped = darkPageSides(
    resolveModes({...theme.localTokens, ...theme.tokens}),
  );
  /** Every token this side writes, the other side's copy writes again. */
  const coveredBy = (side: MediaSide, other: MediaSide): boolean => {
    const own = side === 'dark' ? theme.__onDark : theme.__onLight;
    const its = other === 'dark' ? theme.__onDark : theme.__onLight;
    if (!own) {
      return true;
    }
    if (!its || own.components) {
      return false;
    }
    return Object.keys(own.tokens).every(token => token in its.tokens);
  };
  for (const side of ['dark', 'light'] as const) {
    const other: MediaSide = side === 'dark' ? 'light' : 'dark';
    if (!flipped.has(other) || coveredBy(side, other)) {
      emitSurface(side, parts);
      continue;
    }
    // Where a dark page flips the surface to the other side, this side's
    // rules leave it out, so what only this side sets (a fill it gives a
    // button) never reaches it there and the theme root's rules apply.
    const byScheme: string[] = [];
    emitSurface(`${side}@unflipped`, byScheme);
    if (byScheme.length > 0) {
      parts.push(
        `  @media not all and (prefers-color-scheme: dark) {\n${byScheme.join('\n\n')}\n  }`,
      );
    }
    const byPreference: string[] = [];
    emitSurface(`${side}@unflipped-preference`, byPreference);
    if (byPreference.length > 0) {
      parts.push(
        `  @media (prefers-color-scheme: dark) {\n${byPreference.join('\n\n')}\n  }`,
      );
    }
  }
  for (const side of flipped) {
    emitSurface(`${side}@dark-page`, parts);
    const byPreference: string[] = [];
    emitSurface(`${side}@dark-page-preference`, byPreference);
    if (byPreference.length > 0) {
      parts.push(
        `  @media (prefers-color-scheme: dark) {\n${byPreference.join('\n\n')}\n  }`,
      );
    }
  }

  /**
   * The dark-page copies of one query's restatements. A side's restatement
   * also reaches a surface that a dark page flips to the other side. The copy
   * writes the flipped side's restatements. A token only the other side
   * restates takes the value this side shows under the same queries. That is
   * its own value, else its re-declaration there, else `inherit`.
   */
  const darkPageRestatements = (
    restatedBySide: ReadonlyMap<MediaSide, [string, string][]>,
    ownBySide: ReadonlyMap<MediaSide, ReadonlyMap<string, string>>,
    shownBySide: ReadonlyMap<MediaSide, ReadonlyMap<string, string>>,
    location: string,
  ): string[] => {
    const copies: string[] = [];
    for (const side of flipped) {
      const other: MediaSide = side === 'dark' ? 'light' : 'dark';
      const restated = restatedBySide.get(side) ?? [];
      const restatedNames = new Set(restated.map(([name]) => name));
      const own = ownBySide.get(side) ?? new Map<string, string>();
      const shown =
        shownBySide.get(side) ?? new Map(surfaceReplays.get(side) ?? []);
      const kept = (restatedBySide.get(other) ?? []).flatMap(
        ([name]): [string, string][] =>
          restatedNames.has(name)
            ? []
            : [[name, own.get(name) ?? shown.get(name) ?? 'inherit']],
      );
      const entries = [...restated, ...kept];
      if (entries.length === 0) {
        continue;
      }
      const declarations = joinDeclarations(
        entries,
        `${location}.on${side}.tokens.`,
        quiet,
      );
      copies.push(
        `  ${mediaSelector(`${side}@dark-page`)} {\n${declarations}\n  }`,
        `  @media (prefers-color-scheme: dark) {\n  ${mediaSelector(`${side}@dark-page-preference`)} {\n${declarations}\n  }\n  }`,
      );
    }
    return copies;
  };

  const adaptationMediaRoleBlocks: string[] = [];
  const adaptationAliases = adaptationStatusRoleDefaults(context);
  // Per rule: the values it writes on the theme root. Per surface: the tokens
  // its block restates and the names it keeps as its own.
  const ruleRootValues: Record<string, string>[] = [];
  const ruleSurfaceReplays: RuleSurfaceReplays[] = [];
  const ruleOwnBySide: Map<MediaSide, Map<string, string>>[] = [];
  for (const [index, rule] of rules.entries()) {
    const authoredRoles = authoredStatusRoleEntries(rule.tokens);
    // The values this rule writes on the theme root under its query.
    const ruleValues: Record<string, string> = {
      ...rule.tokens,
      ...Object.fromEntries(adaptationAliases[index] ?? []),
      ...rule.localTokens,
    };
    ruleRootValues.push(ruleValues);
    const surfaceReplaysOfRule: RuleSurfaceReplays = new Map();
    ruleSurfaceReplays.push(surfaceReplaysOfRule);
    const roleParts: string[] = [];
    const restatedBySide = new Map<MediaSide, [string, string][]>();
    const ownBySide = new Map<MediaSide, Map<string, string>>();
    ruleOwnBySide.push(ownBySide);
    for (const surface of ['dark', 'light'] as const) {
      const onMedia = surface === 'dark' ? theme.__onDark : theme.__onLight;
      if (!onMedia) {
        continue;
      }
      const generatedRoles = new Set(
        (mediaStatusRoleDefaults.get(surface) ?? []).map(([role]) => role),
      );
      const restorationEntries: [string, string][] = authoredRoles
        .filter(([role]) => generatedRoles.has(role))
        .map(([role, value]) => [role, mediaRoleRestorationValue(role, value)]);
      const ownSurfaceEntries = [
        ...Object.entries(onMedia.tokens),
        ...(mediaStatusRoleDefaults.get(surface) ?? []),
        ...restorationEntries,
      ];
      const excluded = new Set([
        ...(surfaceOwnNames.get(surface) ?? []),
        ...restorationEntries.map(([role]) => role),
      ]);
      // Under this query the root declares the rule's values over the base
      // values. The surface restates each re-declaration whose value changes:
      // a token that becomes scheme-dependent, or a base replay that refers to
      // a token the rule sets. A base replay that no longer applies inherits.
      const ruleDeclared = {...rootValues, ...ruleValues};
      const baseReplayValues = new Map(surfaceReplays.get(surface) ?? []);
      const candidateNames = new Set([
        ...schemeDependentEntries(
          ruleDeclared,
          Object.keys(ruleDeclared),
          excluded,
        ).map(([name]) => name),
        ...baseReplayValues.keys(),
      ]);
      const ruleReplays = [...candidateNames].flatMap(
        (name): [string, string][] => {
          if (excluded.has(name)) {
            return [];
          }
          const ruleValue =
            withRootValuesForSurfaceTokens(
              ruleDeclared[name],
              excluded,
              ruleDeclared,
              aliases,
            ) ?? (baseReplayValues.has(name) ? 'inherit' : null);
          return ruleValue === null || baseReplayValues.get(name) === ruleValue
            ? []
            : [[name, ruleValue]];
        },
      );
      const restatedNames = new Set(ruleReplays.map(([name]) => name));
      // Under this query the surface also holds the base replays this rule
      // does not restate.
      const baseReplays = (surfaceReplays.get(surface) ?? []).filter(
        ([name]) => !restatedNames.has(name),
      );
      const schemeEntries = withRootAliases(
        withoutDeclarationCycles(ruleReplays, [
          ...baseReplays,
          ...ownSurfaceEntries,
        ]),
        baseReplays,
        excluded,
        aliases,
      );
      surfaceReplaysOfRule.set(surface, {
        restated: new Map(schemeEntries),
        excluded,
      });
      restatedBySide.set(surface, schemeEntries);
      ownBySide.set(surface, new Map(ownSurfaceEntries));
      if (schemeEntries.length > 0) {
        const declarations = joinDeclarations(
          schemeEntries,
          `adaptations[${index}].on${surface}.tokens.`,
          sink,
        );
        roleParts.push(`  ${mediaSelector(surface)} {\n${declarations}\n  }`);
      }
      if (restorationEntries.length === 0) {
        continue;
      }
      const declarations = joinDeclarations(
        restorationEntries,
        `adaptations[${index}].on${surface}.statusRoles.`,
        sink,
      );
      roleParts.push(`  ${mediaSelector(surface)} {\n${declarations}\n  }`);
      if (flipped.has(surface)) {
        roleParts.push(
          `  ${mediaSelector(`${surface}@dark-page`)} {\n${declarations}\n  }`,
          `  @media (prefers-color-scheme: dark) {\n  ${mediaSelector(`${surface}@dark-page-preference`)} {\n${declarations}\n  }\n  }`,
        );
      }
    }
    roleParts.push(
      ...darkPageRestatements(
        restatedBySide,
        ownBySide,
        new Map(
          [...surfaceReplays].map(([side, replays]) => [
            side,
            new Map(replays),
          ]),
        ),
        `adaptations[${index}]`,
      ),
    );
    if (roleParts.length > 0) {
      adaptationMediaRoleBlocks.push(
        generateAdaptationMediaBlock(rule.query, roleParts, scopeSelector),
      );
    }
    adaptationMediaRoleBlocks.push(
      ...overlappingRuleBlocks(index, rules, scopeSelector, {
        rootValues,
        ruleRootValues,
        ruleSurfaceReplays,
        surfaceReplays,
        sink,
        ruleOwnBySide,
        aliases,
        darkPageRestatements,
      }),
    );
  }

  const aliasEntries = rootAliasEntries(aliases);
  if (aliasEntries.length > 0) {
    const declarations = joinDeclarations(
      aliasEntries,
      'onMedia.rootAliases.',
      sink,
    );
    parts.unshift(`  :scope {\n${declarations}\n  }`);
  }

  // A surface that restyles a type writes a size override after it, which
  // carries the root theme's size where the surface sets none. An
  // adaptation's own size font size is a later write than the root's, and
  // only the surface's own size outranks it. So, after the surfaces and in
  // rule order, each rule writes its own size font sizes again. It writes
  // them on the keys the surface used, for each size the surface leaves
  // unset. The replay includes color-mode sizes; a surface fixes the mode,
  // so only its own mode's size applies there.
  const adaptationSurfaceSizeBlocks: string[] = [];
  for (const rule of rules) {
    const sizeParts: string[] = [];
    for (const side of ['dark', 'light'] as const) {
      const onMedia = side === 'dark' ? theme.__onDark : theme.__onLight;
      if (!hasTextComponentRules(onMedia?.components)) {
        continue;
      }
      const sizes: Record<string, unknown> = {};
      for (const sizeName of Object.keys(TEXT_SIZE_TOKEN_MAP)) {
        const own = authoredSizeFont(rule.components, sizeName);
        // A surface writes only its base and its own mode's block.
        const surfaceFont = authoredSizeFont(onMedia?.components, sizeName);
        const surfaceWrites =
          surfaceFont?.fontSize !== undefined ||
          surfaceFont?.[`@${side}`] !== undefined;
        if (own !== null && !surfaceWrites) {
          sizes[`size:${sizeName}`] = own;
        }
      }
      if (Object.keys(sizes).length === 0) {
        continue;
      }
      for (const {surface, media} of surfaceKeys(side, flipped)) {
        const surfaceParts: string[] = [];
        generateSizeOverrides({text: sizes}, surfaceParts, {
          surface,
          authoredOnly: true,
          rules: {resetInheritedPaddingSpecificity: true},
        });
        sizeParts.push(
          media === undefined
            ? surfaceParts.join('\n\n')
            : `  @media ${media} {\n${surfaceParts.join('\n\n')}\n  }`,
        );
      }
    }
    if (sizeParts.length > 0) {
      adaptationSurfaceSizeBlocks.push(
        generateAdaptationMediaBlock(rule.query, sizeParts, scopeSelector),
      );
    }
  }

  if (
    parts.length === 0 &&
    adaptationMediaRoleBlocks.length === 0 &&
    adaptationSurfaceSizeBlocks.length === 0
  ) {
    return '';
  }

  const blocks: string[] = [];
  if (parts.length > 0) {
    const inner = parts.join('\n\n');
    blocks.push(
      `@scope (${scopeSelector}) to (${THEME_SCOPE_TO}) {\n${inner}\n}`,
    );
  }
  blocks.push(...adaptationMediaRoleBlocks, ...adaptationSurfaceSizeBlocks);
  return blocks.join('\n\n');
}

/**
 * The surface keys, and the media query each one's rules sit in, that the
 * side's own component rules use: the side itself, or its two unflipped forms
 * where a dark page flips the other side, and its two dark-page forms where a
 * dark page flips this side. A side with component rules is never covered by
 * the other side's copy, so this is the order `generateOnMediaCSS` emits them.
 */
function surfaceKeys(
  side: MediaSide,
  flipped: ReadonlySet<MediaSide>,
): {surface: MediaSurface; media?: string}[] {
  const other: MediaSide = side === 'dark' ? 'light' : 'dark';
  const keys: {surface: MediaSurface; media?: string}[] = flipped.has(other)
    ? [
        {
          surface: `${side}@unflipped`,
          media: 'not all and (prefers-color-scheme: dark)',
        },
        {
          surface: `${side}@unflipped-preference`,
          media: '(prefers-color-scheme: dark)',
        },
      ]
    : [{surface: side}];
  if (flipped.has(side)) {
    keys.push(
      {surface: `${side}@dark-page`},
      {
        surface: `${side}@dark-page-preference`,
        media: '(prefers-color-scheme: dark)',
      },
    );
  }
  return keys;
}

/** Generate only the declarations one adaptation rule writes. */
function generateAdaptationRuleRules(
  rule: ThemeRuleSource,
  location: string,
  sink: DiagnosticSink,
  statusRoleDefaults: [string, string][],
  themeDarkPageSides: ReadonlySet<MediaSide>,
): string[] {
  const parts: string[] = [];
  const tokens = tokenBlock(
    rule,
    location,
    sink,
    [...Object.entries(rule.tokens), ...statusRoleDefaults],
    ADAPTATION_SCOPE_ROOT,
  );
  if (tokens !== null) {
    parts.push(tokens);
  }

  if (rule.components) {
    // An adaptation's color-mode blocks follow a flipped surface's
    // dark-page side as the root blocks do.
    generateComponentRules(rule.components, parts, {
      resetInheritedPaddingSpecificity: true,
      sink,
      location,
      darkPageSides: themeDarkPageSides,
    });
    generateColorOverrides(rule.components, parts);
  }
  return parts;
}

function hasTextComponentRules(
  components: Record<string, unknown> | undefined,
): boolean {
  const textRules = components?.text;
  return (
    textRules !== null &&
    typeof textRules === 'object' &&
    !Array.isArray(textRules)
  );
}

function hasHeadingComponentRules(
  components: Record<string, unknown> | undefined,
): boolean {
  const headingRules = components?.heading;
  return (
    headingRules !== null &&
    typeof headingRules === 'object' &&
    !Array.isArray(headingRules)
  );
}

function generateAdaptationMediaBlock(
  query: string,
  parts: string[],
  scopeSelector: string,
): string {
  return `@media ${query} {\n  @scope (${scopeSelector}) to (${THEME_SCOPE_TO}) {\n${parts
    .map(indentRule)
    .join('\n\n')}\n  }\n}`;
}

/**
 * Generate CSS for a theme's ordered adaptation rules.
 *
 * Each authored rule stays a separate media block in declaration order. Blocks
 * are never merged, reordered, or value-diffed: a later rule that deliberately
 * writes a root value must remain present so it can override an earlier matching
 * rule. Bare prose follows semantic variables, so token writes need no duplicate
 * prose selectors here.
 */
export function generateAdaptationCSS(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeCSSOutput {
  return withInvertedSides(theme, () =>
    generateAdaptationCSSOnce(theme, warnings),
  );
}

function generateAdaptationCSSOnce(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeCSSOutput {
  const sink = diagnosticSink(warnings);
  // Built themes can reach this compiler without passing through defineTheme.
  // Resolve retained metadata so width points remain observable through
  // AppShell and inheritance even when a rule emits no CSS.
  const context = statusRoleGenerationContext(theme);
  const {rules} = context;
  if (rules.length === 0) {
    return {prose: '', component: ''};
  }

  const scopeSelector = themeScopeStart(theme.name);
  const blocks: string[] = [];
  const adaptsHeading = rules.some(rule =>
    hasHeadingComponentRules(rule.components),
  );

  const statusRoleDefaults = adaptationStatusRoleDefaults(context);
  const themeDarkPageSides = darkPageSides(
    resolveModes({...theme.localTokens, ...theme.tokens}),
  );

  // Emit ordinary rule writes first, without inherited Heading weight
  // fallbacks. Carrying an earlier weight into a later block makes that value
  // active whenever the later condition matches, even if the earlier condition
  // does not. Pairwise merging cannot repair that: multiple mutually exclusive
  // earlier rules can each overlap one broad later rule.
  for (const [index, rule] of rules.entries()) {
    const parts = generateAdaptationRuleRules(
      rule,
      `adaptations[${index}].`,
      sink,
      statusRoleDefaults[index],
      themeDarkPageSides,
    );
    if (parts.length === 0) {
      continue;
    }
    blocks.push(generateAdaptationMediaBlock(rule.query, parts, scopeSelector));
  }

  // Replay explicit role writes after every generated source alias. This keeps
  // an authored role authoritative when its condition overlaps a later rule
  // that changes only the role's source, while the alias still works when the
  // authored-role condition is inactive.
  for (const [index, rule] of rules.entries()) {
    const roleEntries = authoredStatusRoleEntries(rule.tokens);
    if (roleEntries.length === 0) {
      continue;
    }
    const roleRule = tokenBlock(
      {tokens: {}},
      `adaptations[${index}].statusRoles.`,
      sink,
      roleEntries,
      ADAPTATION_SCOPE_ROOT,
    );
    if (roleRule !== null) {
      blocks.push(
        generateAdaptationMediaBlock(rule.query, [roleRule], scopeSelector),
      );
    }
  }

  if (rules.some(rule => hasTextComponentRules(rule.components))) {
    // The Text size override follows the Heading weight model. One
    // unconditional root guard after every block keeps a size over any type
    // an adaptation restyles. Each rule's own size writes follow it in rule
    // order, so a later block that only restyles a type cannot replace an
    // earlier rule's size, and the last matching size write wins.
    const sizeRules = {
      resetInheritedPaddingSpecificity: true,
      darkPageSides: themeDarkPageSides,
    };
    const rootSizeParts: string[] = [];
    generateSizeOverrides(theme.components ?? {}, rootSizeParts, {
      forceAll: true,
      rules: sizeRules,
    });
    blocks.push(
      `@scope (${scopeSelector}) to (${THEME_SCOPE_TO}) {\n${rootSizeParts.join(
        '\n\n',
      )}\n}`,
    );
    for (const rule of rules) {
      const authoredSizeParts: string[] = [];
      generateSizeOverrides(rule.components ?? {}, authoredSizeParts, {
        authoredOnly: true,
        rules: sizeRules,
      });
      if (authoredSizeParts.length > 0) {
        blocks.push(
          generateAdaptationMediaBlock(
            rule.query,
            authoredSizeParts,
            scopeSelector,
          ),
        );
      }
    }
  }

  if (adaptsHeading) {
    // Put one unconditional effective-root guard after every ordinary
    // adaptation block. It restores the public weight prop above every
    // conditional type/level default without attributing any prior rule's
    // value to a condition that did not author it.
    const rootWeightParts: string[] = [];
    generateHeadingWeightOverrides(theme.components ?? {}, rootWeightParts, {
      forceAll: true,
    });
    blocks.push(
      `@scope (${scopeSelector}) to (${THEME_SCOPE_TO}) {\n${rootWeightParts.join(
        '\n\n',
      )}\n}`,
    );

    // Reapply only explicitly authored conditional weight writes, preserving
    // authored rule order so co-matching writes retain last-write-wins.
    for (const rule of rules) {
      const authoredWeightParts: string[] = [];
      generateHeadingWeightOverrides(
        rule.components ?? {},
        authoredWeightParts,
        {authoredOnly: true},
      );
      if (authoredWeightParts.length > 0) {
        blocks.push(
          generateAdaptationMediaBlock(
            rule.query,
            authoredWeightParts,
            scopeSelector,
          ),
        );
      }
    }
  }

  return {prose: '', component: blocks.join('\n\n')};
}

/** Indent the rule start without rewriting newlines inside authored values. */
function indentRule(rule: string): string {
  return `  ${rule}`;
}

/**
 * Generate layered CSS for a theme — runtime path.
 *
 * Returns two CSS blocks for injection into different layers:
 * - `prose`: @scope'd element defaults → inject into @layer reset
 * - `component`: @scope'd token + .astryx-* overrides → inject into @layer astryx-theme
 *
 * This separation ensures prose defaults (what bare HTML looks like in a theme)
 * sit at reset-layer priority where any class-based style wins, while component
 * overrides sit above StyleX so themes can restyle components intentionally.
 *
 * Data-token defaults are owned by the public StyleX `dataVars` group. This
 * generator emits only a theme's explicitly authored token overrides.
 */
export function generateThemeCSS(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeCSSOutput {
  return withInvertedSides(theme, () => generateThemeCSSOnce(theme, warnings));
}

/**
 * Runs `generate` with the sides the theme's inverted fill takes, so every
 * entry point (runtime CSS and `astryx theme build`) writes the same rules.
 */
function withInvertedSides<R>(
  theme: Pick<ThemeRuleSource, 'tokens' | 'localTokens' | 'components'>,
  generate: () => R,
): R {
  const previousSides = invertedSides;
  const resolved = resolveModes({...theme.localTokens, ...theme.tokens});
  // A theme that colors the tooltip itself keeps its colors, so no surface is
  // marked from the inverted fill.
  invertedSides = colorsOwnTooltip(theme.components)
    ? null
    : {
        light: invertedSideIn(resolved.light, '--color-background-inverted'),
        dark: invertedSideIn(resolved.dark, '--color-background-inverted'),
      };
  try {
    return generate();
  } finally {
    invertedSides = previousSides;
  }
}

function generateThemeCSSOnce(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeCSSOutput {
  if (activeStatusRoleGeneration?.theme === theme) {
    return generateThemeCSSWithContext(theme, warnings);
  }
  const previous = activeStatusRoleGeneration;
  activeStatusRoleGeneration = createStatusRoleGenerationContext(theme);
  try {
    return generateThemeCSSWithContext(theme, warnings);
  } finally {
    activeStatusRoleGeneration = previous;
  }
}

function generateThemeCSSWithContext(
  theme: DefinedTheme,
  warnings?: string[],
): ThemeCSSOutput {
  const {component, prose} = generateThemeRulesSplit(theme, warnings);
  const scopeSelector = themeScopeStart(theme.name);
  const scopeTo = THEME_SCOPE_TO;

  let proseCss = '';
  if (prose.length > 0) {
    const proseInner = prose.join('\n\n');
    proseCss = `@scope (${scopeSelector}) to (${scopeTo}) {\n${proseInner}\n}`;
  }

  // Component rules: bounded scope (stops at nested themes) +
  // on-media rules in unbounded scope (can reach [data-astryx-media] elements)
  let componentCss = '';
  if (component.length > 0) {
    const componentInner = component.join('\n\n');
    componentCss = `@scope (${scopeSelector}) to (${scopeTo}) {\n${componentInner}\n}`;
  }

  // Adaptations follow the root theme in authored order. Media-surface rules
  // follow adaptations so onDark/onLight keep their specified precedence.
  const adaptationCss = generateAdaptationCSS(theme, warnings);
  if (adaptationCss.component) {
    componentCss = componentCss
      ? `${componentCss}\n\n${adaptationCss.component}`
      : adaptationCss.component;
  }

  const onMediaCss = generateOnMediaCSS(theme, warnings);
  if (onMediaCss) {
    componentCss = componentCss
      ? `${componentCss}\n\n${onMediaCss}`
      : onMediaCss;
  }

  return {prose: proseCss, component: componentCss};
}
