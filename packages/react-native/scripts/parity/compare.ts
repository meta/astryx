// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity comparison (docs/parity/web-parity.md). An entry (scripts/parity/map/*.ts) names one part of one
 * component in one variant/size/state: the core stylex namespaces that draw it on the web (merged in order, with the
 * condition the state selects) and the React Native style leaves that draw it (merged in order). Both sides are expanded
 * to physical-free longhands (padding/border per logical side, radius per corner, height = height|minHeight) and the
 * resting visual properties are compared token against token. A difference is `deliberate` only when the entry names a
 * reason from DELIBERATE; anything else is a `mismatch`, which `parity:check` fails on.
 */
import {PENDING_DRIFT} from './pending';
import {coreNamespace, type CoreScalar} from './coreStyles';
import type {RnScalar, RnStyleIndex} from './rnStyles';

/** One core reference: `File#const.namespace`, optionally with its own condition (else the entry's `state`). */
export type CoreRef =
  | string
  | {readonly ref: string; readonly state?: string; readonly pseudo?: string};

export interface ParityEntry {
  /** Catalog component (doc grouping), e.g. `TextInput`. */
  readonly component: string;
  /** The drawn part, e.g. `control box`. */
  readonly part: string;
  /** Variant, size or state, e.g. `rest`, `focus`, `variant=primary`. */
  readonly variant: string;
  readonly core: readonly CoreRef[];
  /** `Folder/File.styles.ts#useHook.leaf`; merged in order, later wins. */
  readonly rn: readonly string[];
  /** The core condition every core reference reads (`':focus-within'`); a property without it keeps its default. */
  readonly state?: string;
  /** Compare only these properties or groups (default: the resting visual set). */
  readonly only?: readonly string[];
  /** Never compare these (not drawn by this part on either platform, e.g. a layout-only height). */
  readonly skip?: readonly string[];
  /** Property or group → DELIBERATE key: a reviewed, platform-motivated divergence. */
  readonly deliberate?: Readonly<Record<string, DeliberateKey>>;
  /**
   * Property or group → why two spellings draw the same value (a core `calc()` React Native computes with the same
   * tokens, e.g. a concentric radius). Counted as `match`; the doc prints the note. Only for computed values.
   */
  readonly equivalent?: Readonly<Record<string, string>>;
  /** Property or group → the React Native value before this audit fixed it (the report's "fixed" list). */
  readonly fixed?: Readonly<Record<string, string>>;
}

/** Every reviewed divergence, with the platform reason. Entries cite these keys; the doc prints the table. */
export const DELIBERATE = {
  B1: 'Phone type base (DECISIONS B1): body text is the coarse-pointer 16 px adaptation, as the web shows on the same phone; role sizes are the adapted ramp.',
  touchHeight:
    'Touch target: React Native grows the control to the platform floor (MIN_TOUCH_TARGET, 44 iOS / 48 Android) or a text-scaled minHeight instead of a fixed CSS height; block padding is replaced by centring inside that height.',
  arrowRow:
    'Arrow-tall row: core leaves the row to its month arrows; React Native sets the arrow size (size.elementMd, text-scaled) as the row minimum, so a month without arrows (the second of two) lines up, and the arrows reach the touch floor by their own hit slop (inside a clipping parent, the date popover keeps that slop as room above the row).',
  noHover:
    'No hover on touch: core’s `:hover` fills, rings and shadows have no React Native state.',
  noOpacityDisabled:
    'Disabled is token-drawn, never opacity (rn-library.md section 6; proposal B §2.2): React Native composites a translucent parent per child on Android (no offscreen alpha by default), so an opaque box with children over it shows seams, and Increase Contrast needs real disabled colours. Core dims the resting look with opacity 0.5; React Native draws `backgroundMuted` fills, `textDisabled`/`iconDisabled` ink and keeps the resting border.',
  rowPressFill:
    'iOS row press fill: a pressed row/card draws the platform press feedback (useRowPressFeedback) instead of core’s hover/active overlay.',
  nativeSwitch:
    'Native switch shape: Switch is the platform UISwitch/Material switch (native-first, rn-library.md section 6); its track and thumb geometry are the platform’s, coloured by tokens.',
  thumbScale:
    'Drawn switch thumb sized by transform: its box is the on-state size in both states, and off is that box scaled to core’s off size about its centre (Switch.styles `switchThumbRest`), so a toggle changes no layout and the slide runs on the native driver; the drawn off thumb is core’s size.',
  y2kSquareSwitch:
    'Y2K square switch: the theme’s square switch override (I13) replaces the platform shape only under Y2K.',
  focusRingKeyboard:
    'Focus ring on non-touch focus only (round-1 library fix, I11): a keyboard, screen-reader or autofocus focus draws the theme ring; a tap does not, as iOS and Android draw no focus outline after a touch.',
  hitSlop:
    'Touch target by hitSlop: the visible part keeps core’s size; the touch area is padded to the platform floor around it.',
  nativeText:
    'Native text input metrics: React Native’s TextInput sets its own line box; core’s explicit line-height on the input element is not applied on iOS single-line inputs (UITextField puts the extra leading above the glyphs, so the value sat low; input controls audit D1) nor where it clips descenders.',
  pinnedSlot:
    'Pinned sheet slot outside the scroll view: BottomSheet lays its footer out below the scrolling body (a library addition), so rows never pass beneath it and it paints no surface over the sheet’s own (the system sheet’s material on iOS); core’s sticky footer paints `backgroundSurface` to cover rows scrolling under it.',
  sheetChrome:
    'Platform sheet chrome: overlays open as native-feeling sheets/modals; the surface radius, padding and shadow follow the sheet, not core’s centred popover.',
  colorMix:
    'Computed colour: core mixes colours with `color-mix()`, which React Native cannot express from tokens; the nearest token is drawn.',
  structural:
    'Structural: React Native draws this treatment on a different element (one border around a group instead of one per member, an inner view instead of a pseudo-element), so the property sits on another part listed in the same table.',
  opaqueViewer:
    'Opaque media viewer (upstream-gaps G63): core’s translucent `color.overlay` backdrop relies on a 2px blur of the page behind, which React Native cannot draw, so the page read through at full sharpness; the Lightbox draws an opaque `color.onLight` (black) backdrop, as a phone’s photo viewer does.',
  noBlur:
    'No backdrop blur: React Native core has no blur view and the library takes no native dependency (FR13), so core’s `backdrop-filter` blur is not drawn; the scrim colour is.',
  contrastReview:
    'Contrast review (earlier review, round 5; not platform-motivated, kept for the owner to decide): core’s `neutral` avatar fallback measures about 1.1–1.2 : 1 against light surfaces, so the library draws a `backgroundGray` fill, `textGray` initials and a `borderEmphasized` ring that pass the review’s contrast tests.',
  skeletonEdge:
    'Skeleton edge (earlier review, round 5; not platform-motivated, kept for the owner to decide): under Neutral light `color.skeleton` equals `backgroundBody` and `backgroundMuted`, so a borderless skeleton vanishes on those surfaces; a `size.borderWidth` edge in `color.borderEmphasized` keeps its shape. Core draws no edge.',
  systemMenu:
    'System menu appearance (Apple HIG binding): on iOS the drawn menu imitates UIMenu (rounded panel, 17/15/13 pt system type, 44 pt rows, leading checkmarks, trailing icons, inset section separators, grows from the trigger) and on Android Material 3’s menu (4 dp corners, level-2 shadow, 48 dp rows, label-large type, leading icons); the web keeps core’s look. Content ink (primary, secondary, disabled) stays core’s tokens; destructive ink is core’s token stepped to 4.5:1 where it falls short (textContrast). Values in src/platform/drawnMenu.ts.',
  systemSheet:
    'System sheet appearance: the drawn BottomSheet imitates the iOS sheet on every platform — top corners `radius.page` (the theme’s largest finite radius, near iOS 26’s sheet and Material 3’s 28 dp), no border, and UIKit’s 36 × 5 pt grabber (`space.s9`) 5 pt below the top edge; on iOS with the platform package the container is UIKit’s own sheet (upstream-gaps G44). Fill and shadow stay core’s tokens. Values in BottomSheet.styles.ts.',
  systemSearchField:
    'System search field appearance (gap wave 3, SearchField library addition): core’s search input is TextInput `type="search"`, drawn in the field box (body fill, hairline border, element radius); the in-content SearchField imitates the platforms’ search bars instead — UISearchTextField’s filled capsule on iOS 26 and Material 3’s search bar on Android — a `backgroundMuted` fill, `radius.full` and no border. Values in SearchField.styles.ts.',
  nonTextContrast:
    'Non-text contrast (WCAG 2.2 SC 1.4.11): a status indicator draws its variant colour where it reaches 3:1 against the page and the surface, else the same hue at a lightness that does (theme/contrast `indicatorFill`; light themes’ amber warning is about 1.3–1.8 : 1 on white), and an icon’s ink is re-chosen to read on that fill (`indicatorInkFor`). The tokens are unchanged; core draws the token colour.',
  textContrast:
    'Text contrast (WCAG 2.2 SC 1.4.3): destructive words reach 4.5:1 and a destructive fill keeps its `onError` words at 4.5:1. Where a theme’s token falls short, React Native draws the same hue at a stepped lightness (theme/contrast destructiveTextFor / destructiveFillFor); the token is kept where it passes. A segmented control’s unselected words take the secondary text only where it keeps 4.5:1 on the track (over the page and a surface), else the primary (theme/contrast segmentedTextFor). The parity theme’s probe tokens fall short, so the derived colour differs from core’s token here.',
  platformScroll:
    'Platform scrolling: native scroll views draw their own indicators and edge effects; core’s scrollbar styling and scroll shadows are web-only.',
} as const;
export type DeliberateKey = keyof typeof DELIBERATE;

export type Status = 'match' | 'deliberate' | 'pending' | 'mismatch';
export interface ParityRow {
  readonly entry: ParityEntry;
  readonly property: string;
  readonly core: string;
  readonly rn: string;
  readonly status: Status;
  readonly reason?: DeliberateKey;
  /** Set when the difference is owed drift (pending.ts): the rule's id. */
  readonly pending?: string;
  readonly fixedFrom?: string;
  /** Set when the match is a reviewed equivalence of a computed value (the entry's `equivalent` note). */
  readonly equivalence?: string;
}

const SIDES = ['Top', 'Bottom', 'Start', 'End'] as const;
const CORNERS = ['TopStart', 'TopEnd', 'BottomStart', 'BottomEnd'] as const;

/** Groups a deliberate/skip/only key may name, and the doc's collapsed row names. */
export const GROUPS: Readonly<Record<string, readonly string[]>> = {
  padding: SIDES.map(side => `padding${side}`),
  paddingBlock: ['paddingTop', 'paddingBottom'],
  paddingInline: ['paddingStart', 'paddingEnd'],
  borderWidth: SIDES.map(side => `border${side}Width`),
  borderColor: SIDES.map(side => `border${side}Color`),
  borderRadius: CORNERS.map(corner => `border${corner}Radius`),
  gap: ['rowGap', 'columnGap'],
  font: ['fontSize', 'lineHeight', 'fontWeight'],
  outline: ['outlineColor', 'outlineWidth', 'outlineOffset'],
};

/** The resting visual set: background, border colour/width, radius, padding, gap, ink, type, elevation, height, opacity. */
export const VISUAL_PROPERTIES: readonly string[] = [
  'backgroundColor',
  'color',
  'opacity',
  'boxShadow',
  'height',
  ...GROUPS.font!,
  ...GROUPS.gap!,
  ...GROUPS.padding!,
  ...GROUPS.borderWidth!,
  ...GROUPS.borderColor!,
  ...GROUPS.borderRadius!,
];

const expandKeys = (keys: readonly string[] | undefined): Set<string> =>
  new Set((keys ?? []).flatMap(key => GROUPS[key] ?? [key]));

type Flat = Map<string, string | number>;

/** CSS 1–4 value shorthand → [top, end, bottom, start]. */
function boxValues(
  value: string | number,
): [string | number, string | number, string | number, string | number] {
  if (typeof value === 'number') {
    return [value, value, value, value];
  }
  // Split on spaces outside parentheses, so `calc(a - b)` stays one value.
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of value.trim()) {
    if (ch === '(') {
      depth += 1;
    }
    if (ch === ')') {
      depth -= 1;
    }
    if (/\s/.test(ch) && depth === 0) {
      if (current) {
        parts.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) {
    parts.push(current);
  }
  const [a, b = a, c = a, d = b] = parts as [string, string?, string?, string?];
  return [a, b, c, d];
}

/** A core literal in React Native terms: `8px` → 8, `{$space.s2}` → `$space.s2`, shadows without units. */
export function normalizeCore(value: CoreScalar): string | number | null {
  if (value === null) {
    return null;
  }
  if (typeof value === 'number') {
    return value;
  }
  let text = value.trim();
  // A themeable hook with a default (`var(--astryx-x-padding, {$space.s4})`) draws its fallback unless a theme sets it.
  for (
    let fallback = text.match(/^var\(--[\w-]+,\s*(.+)\)$/);
    fallback;
    fallback = text.match(/^var\(--[\w-]+,\s*(.+)\)$/)
  ) {
    text = fallback[1]!.trim();
  }
  const px = text.match(/^(-?\d+(?:\.\d+)?)(?:px)?$/);
  if (px) {
    return Number(px[1]);
  }
  // rem at the 16 px root (core's sizes and spacing are rem; React Native draws dp at text scale 1).
  const rem = text.match(/^(-?\d+(?:\.\d+)?)rem$/);
  if (rem) {
    return Number(rem[1]) * 16;
  }
  const token = text.match(/^\{(\$[\w.]+)\}$/);
  if (token) {
    return token[1]!;
  }
  if (
    /^(inset\s+)?-?\d/.test(text) ||
    /\binset\b/.test(text) ||
    /^\{\$shadow\./.test(text)
  ) {
    // A shadow list: units dropped; a no-op layer (`0 0 transparent`, an unset ring hook's fallback) draws nothing.
    const layers = text
      .replace(/(-?\d+(?:\.\d+)?)px/g, '$1')
      .replace(/\s+/g, ' ')
      .split(/,\s*(?![^{]*\})/)
      .map(layer => layer.trim())
      .filter(layer => !/^(inset )?(0 )+transparent$/.test(layer));
    if (layers.length === 0) {
      return 'none';
    }
    const only =
      layers.length === 1 ? layers[0]!.match(/^\{(\$shadow\.\w+)\}$/) : null;
    return only ? only[1]! : layers.join(', ');
  }
  return text;
}

function setCore(flat: Flat, property: string, raw: string | number) {
  const sides = (
    prefix: string,
    suffix: string,
    value: string | number,
    which: readonly string[],
  ) => {
    for (const side of which) {
      flat.set(`${prefix}${side}${suffix}`, value);
    }
  };
  const box = (prefix: string, suffix: string) => {
    const [top, end, bottom, start] = boxValues(raw).map(part =>
      typeof part === 'string' ? (normalizeCore(part) ?? part) : part,
    );
    flat.set(`${prefix}Top${suffix}`, top!);
    flat.set(`${prefix}End${suffix}`, end!);
    flat.set(`${prefix}Bottom${suffix}`, bottom!);
    flat.set(`${prefix}Start${suffix}`, start!);
  };
  let m: RegExpMatchArray | null;
  if (property === 'padding') {
    return box('padding', '');
  }
  // The logical pairs take one value for both sides or two (`start end`), as CSS does.
  const pair = (first: string, second: string) => {
    const [a, b] = boxValues(raw).map(part =>
      typeof part === 'string' ? (normalizeCore(part) ?? part) : part,
    );
    flat.set(`padding${first}`, a!);
    flat.set(`padding${second}`, b!);
  };
  if (property === 'paddingBlock') {
    return pair('Top', 'Bottom');
  }
  if (property === 'paddingInline') {
    return pair('Start', 'End');
  }
  if (
    (m = property.match(
      /^padding(Top|Bottom|BlockStart|BlockEnd|InlineStart|InlineEnd|Left|Right)$/,
    ))
  ) {
    return flat.set(`padding${SIDE_ALIAS[m[1]!]}`, raw);
  }
  if (property === 'borderWidth' || property === 'borderColor') {
    return box('border', property.slice(6));
  }
  if ((m = property.match(/^border(Block|Inline)(Width|Color)$/))) {
    return sides(
      'border',
      m[2]!,
      raw,
      m[1] === 'Block' ? ['Top', 'Bottom'] : ['Start', 'End'],
    );
  }
  if (
    (m = property.match(
      /^border(Top|Bottom|BlockStart|BlockEnd|InlineStart|InlineEnd|Left|Right)(Width|Color)$/,
    ))
  ) {
    return flat.set(`border${SIDE_ALIAS[m[1]!]}${m[2]}`, raw);
  }
  if (property === 'borderRadius') {
    for (const corner of CORNERS) {
      flat.set(`border${corner}Radius`, raw);
    }
    return;
  }
  if (
    (m = property.match(
      /^border(StartStart|StartEnd|EndStart|EndEnd|TopLeft|TopRight|BottomLeft|BottomRight)Radius$/,
    ))
  ) {
    return flat.set(`border${CORNER_ALIAS[m[1]!]}Radius`, raw);
  }
  if (property === 'gap') {
    const [row, column = row] =
      typeof raw === 'string'
        ? raw
            .trim()
            .split(/\s+/)
            .map(part => normalizeCore(part) ?? part)
        : [raw];
    flat.set('rowGap', row!);
    flat.set('columnGap', column!);
    return;
  }
  if (['height', 'minHeight', 'blockSize', 'minBlockSize'].includes(property)) {
    return flat.set('height', raw);
  }
  if (property === 'outline' && raw === 'none') {
    return flat.set('outlineWidth', 0);
  }
  flat.set(property, raw);
}

const SIDE_ALIAS: Record<string, string> = {
  Top: 'Top',
  Bottom: 'Bottom',
  BlockStart: 'Top',
  BlockEnd: 'Bottom',
  InlineStart: 'Start',
  InlineEnd: 'End',
  Left: 'Start',
  Right: 'End',
  Start: 'Start',
  End: 'End',
};
const CORNER_ALIAS: Record<string, string> = {
  StartStart: 'TopStart',
  StartEnd: 'TopEnd',
  EndStart: 'BottomStart',
  EndEnd: 'BottomEnd',
  TopLeft: 'TopStart',
  TopRight: 'TopEnd',
  BottomLeft: 'BottomStart',
  BottomRight: 'BottomEnd',
};

// General before specific, so a longhand beats its shorthand in either source order (RN and stylex both resolve it so).
const specificity = (property: string) =>
  /^(padding|border|margin)(Horizontal|Vertical|Block|Inline)?$|^border(Width|Color|Radius)$|^gap$/.test(
    property,
  )
    ? 0
    : 1;

const refParts = (item: CoreRef) =>
  typeof item === 'string'
    ? {ref: item, state: undefined, pseudo: undefined}
    : {pseudo: undefined, state: undefined, ...item};
const pick = (
  value: {default: CoreScalar; states: Readonly<Record<string, CoreScalar>>},
  condition: string | undefined,
) =>
  condition !== undefined && condition in value.states
    ? value.states[condition]!
    : value.default;

/** Replaces each `var(--x[, fallback])` with the custom property the merged namespaces set, else its fallback. */
export function resolveVars(
  value: CoreScalar,
  custom: ReadonlyMap<string, CoreScalar>,
): CoreScalar {
  if (typeof value !== 'string') {
    return value;
  }
  let text = value;
  for (let guard = 0; guard < 8; guard += 1) {
    const next = text.replace(
      /var\((--[\w-]+)(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g,
      (whole, name: string, fallback: string | undefined) => {
        const set = custom.get(name);
        if (set !== undefined && set !== null) {
          return typeof set === 'string' && set.startsWith('$')
            ? `{${set}}`
            : String(set);
        }
        return fallback !== undefined ? fallback.trim() : whole;
      },
    );
    if (next === text) {
      break;
    }
    text = next;
  }
  return text;
}

export function flattenCore(
  refs: readonly CoreRef[],
  state: string | undefined,
): Flat {
  const flat: Flat = new Map();
  const custom = new Map<string, CoreScalar>();
  for (const item of refs) {
    const {ref, state: own} = refParts(item);
    for (const [property, value] of Object.entries(coreNamespace(ref))) {
      if (property.startsWith('--')) {
        custom.set(property, pick(value, own ?? state));
      }
    }
  }
  for (const item of refs) {
    const {
      ref,
      state: own,
      pseudo,
    } = typeof item === 'string'
      ? {ref: item, state: undefined, pseudo: undefined}
      : item;
    const condition = own ?? state;
    const namespace = coreNamespace(ref);
    // A pseudo-element reference reads only that block (`::placeholder.color` → `color`); otherwise such blocks are skipped.
    const declarations = Object.entries(namespace)
      .filter(([property]) => !property.startsWith('--'))
      .flatMap(([property, value]) =>
        pseudo
          ? property.startsWith(`${pseudo}.`)
            ? [[property.slice(pseudo.length + 1), value] as const]
            : []
          : property.includes('.')
            ? []
            : [[property, value] as const],
      );
    const entries = declarations.sort(
      ([a], [b]) => specificity(a) - specificity(b),
    );
    for (const [property, value] of entries) {
      const normal = normalizeCore(resolveVars(pick(value, condition), custom));
      if (normal === null) {
        continue;
      }
      setCore(flat, property, normal);
    }
  }
  // A type role named by its size carries its leading and weight with it (core Text and the reset set the three together).
  const role = String(flat.get('fontSize') ?? '').match(
    /^\$font\.(\w+)\.size$/,
  )?.[1];
  if (role && role !== 'size') {
    if (!flat.has('lineHeight')) {
      flat.set('lineHeight', `$font.${role}.leading`);
    }
    if (!flat.has('fontWeight')) {
      flat.set('fontWeight', `$font.${role}.weight`);
    }
  }
  return flat;
}

function setRn(flat: Flat, property: string, value: string | number) {
  let m: RegExpMatchArray | null;
  const sides = (prefix: string, suffix: string, which: readonly string[]) =>
    which.forEach(side => flat.set(`${prefix}${side}${suffix}`, value));
  if (property === 'padding') {
    return sides('padding', '', SIDES);
  }
  if (property === 'paddingHorizontal') {
    return sides('padding', '', ['Start', 'End']);
  }
  if (property === 'paddingVertical') {
    return sides('padding', '', ['Top', 'Bottom']);
  }
  if ((m = property.match(/^padding(Top|Bottom|Start|End|Left|Right)$/))) {
    return flat.set(`padding${SIDE_ALIAS[m[1]!]}`, value);
  }
  if (property === 'borderWidth') {
    return sides('border', 'Width', SIDES);
  }
  if (property === 'borderColor') {
    return sides('border', 'Color', SIDES);
  }
  if (
    (m = property.match(
      /^border(Top|Bottom|Start|End|Left|Right)(Width|Color)$/,
    ))
  ) {
    return flat.set(`border${SIDE_ALIAS[m[1]!]}${m[2]}`, value);
  }
  if (property === 'borderRadius') {
    return CORNERS.forEach(corner => flat.set(`border${corner}Radius`, value));
  }
  if (
    (m = property.match(
      /^border(TopStart|TopEnd|BottomStart|BottomEnd|TopLeft|TopRight|BottomLeft|BottomRight)Radius$/,
    ))
  ) {
    const corner =
      {
        TopLeft: 'TopStart',
        TopRight: 'TopEnd',
        BottomLeft: 'BottomStart',
        BottomRight: 'BottomEnd',
      }[m[1]!] ?? m[1]!;
    return flat.set(`border${corner}Radius`, value);
  }
  if (property === 'gap') {
    return sides('', '', ['rowGap', 'columnGap']);
  }
  if (property === 'minHeight' || property === 'height') {
    return flat.set('height', value);
  }
  // An Image glyph is inked by tintColor where core's SVG takes `color`.
  if (property === 'tintColor') {
    return flat.set('color', value);
  }
  flat.set(property, value);
}

export function flattenRn(index: RnStyleIndex, refs: readonly string[]): Flat {
  const flat: Flat = new Map();
  for (const ref of refs) {
    const style = index.styles.get(ref);
    if (!style) {
      throw new Error(`parity: React Native style ${ref} not found`);
    }
    const entries = Object.entries(style).sort(
      ([a], [b]) => specificity(a) - specificity(b),
    );
    for (const [property, value] of entries as Array<[string, RnScalar]>) {
      if (value !== null) {
        setRn(flat, property, value);
      }
    }
  }
  return flat;
}

/** Values that draw nothing: equal to an unset property. */
const UNSET_EQUIVALENT: Readonly<
  Record<string, ReadonlyArray<string | number>>
> = {
  backgroundColor: ['transparent'],
  boxShadow: ['none'],
  opacity: [1],
};
const isUnset = (property: string, value: string | number | undefined) =>
  value === undefined ||
  (UNSET_EQUIVALENT[property] ?? []).includes(value) ||
  (/^(padding|border\w*Width|border\w*Radius|outlineWidth|rowGap|columnGap)/.test(
    property,
  ) &&
    value === 0);

/** Core values that only say "follow the layout or the parent": not a resting visual decision to compare. */
const LAYOUT_ONLY =
  /^(inherit|auto|unset|initial|100%|fit-content|max-content|min-content|1lh|currentColor|currentcolor)$/;

const show = (value: string | number | undefined) =>
  value === undefined ? '—' : String(value);

export function compareEntry(
  entry: ParityEntry,
  index: RnStyleIndex,
): ParityRow[] {
  const core = flattenCore(entry.core, entry.state);
  const rn = flattenRn(index, entry.rn);
  const only = entry.only ? expandKeys(entry.only) : undefined;
  const skip = expandKeys(entry.skip);
  const deliberate = new Map<string, DeliberateKey>();
  for (const [key, reason] of Object.entries(entry.deliberate ?? {})) {
    for (const property of GROUPS[key] ?? [key]) {
      deliberate.set(property, reason);
    }
  }
  const fixed = new Map<string, string>();
  for (const [key, before] of Object.entries(entry.fixed ?? {})) {
    for (const property of GROUPS[key] ?? [key]) {
      fixed.set(property, before);
    }
  }
  const equivalent = new Map<string, string>();
  for (const [key, note] of Object.entries(entry.equivalent ?? {})) {
    for (const property of GROUPS[key] ?? [key]) {
      equivalent.set(property, note);
    }
  }
  const properties = (only ? [...only] : VISUAL_PROPERTIES).filter(
    property => !skip.has(property),
  );
  const rows: ParityRow[] = [];
  for (const property of properties) {
    const c = core.get(property);
    const r = rn.get(property);
    if (typeof c === 'string' && LAYOUT_ONLY.test(c) && !only?.has(property)) {
      continue;
    }
    const bothUnset = isUnset(property, c) && isUnset(property, r);
    // A fix that removed a value React Native drew where core draws none still gets its (now matching) row.
    if (bothUnset && !deliberate.has(property) && !fixed.has(property)) {
      continue;
    }
    const strictlyEqual = bothUnset || c === r;
    const note = equivalent.get(property);
    if (strictlyEqual && note) {
      throw new Error(
        `parity: ${label(entry)} ${property} is marked equivalent but matches core; drop the note`,
      );
    }
    if (
      note &&
      !(
        /^(calc|max|min)\(|%$|^expr:/.test(String(c)) ||
        String(r).startsWith('computed:')
      )
    ) {
      throw new Error(
        `parity: ${label(entry)} ${property}: \`equivalent\` is only for computed values (core calc()/max()/a percentage/an imported constant, React Native computed:)`,
      );
    }
    const equal = strictlyEqual || note !== undefined;
    const reason = deliberate.get(property);
    if (equal && reason) {
      throw new Error(
        `parity: ${label(entry)} ${property} is marked deliberate (${reason}) but matches core; drop the mark`,
      );
    }
    const shown = {label: label(entry), property, core: show(c), rn: show(r)};
    const pending =
      equal || reason
        ? undefined
        : PENDING_DRIFT.find(rule => rule.matches(shown))?.id;
    const status: Status = equal
      ? 'match'
      : reason
        ? 'deliberate'
        : pending
          ? 'pending'
          : 'mismatch';
    rows.push({
      entry,
      property,
      core: shown.core,
      rn: shown.rn,
      status,
      ...(reason ? {reason} : null),
      ...(pending ? {pending} : null),
      ...(fixed.has(property) ? {fixedFrom: fixed.get(property)!} : null),
      ...(note ? {equivalence: note} : null),
    });
  }
  for (const key of [...deliberate.keys(), ...equivalent.keys()]) {
    if (!properties.includes(key)) {
      throw new Error(
        `parity: ${label(entry)} marks ${key} deliberate or equivalent but does not compare it`,
      );
    }
  }
  return rows;
}

export const label = (entry: ParityEntry) =>
  `${entry.component} · ${entry.part} · ${entry.variant}`;

/** Collapses side/corner rows that agree into their group (`paddingBlock`, `borderRadius`, …) for the doc. */
export function collapseRows(rows: readonly ParityRow[]): ParityRow[] {
  const out: ParityRow[] = [];
  const used = new Set<ParityRow>();
  const order = [
    'padding',
    'borderWidth',
    'borderColor',
    'borderRadius',
    'gap',
    'paddingBlock',
    'paddingInline',
  ];
  for (const group of order) {
    const members = GROUPS[group]!;
    const found = members.map(property =>
      rows.find(row => row.property === property && !used.has(row)),
    );
    if (found.some(row => row === undefined)) {
      continue;
    }
    const [first] = found as ParityRow[];
    if (
      found.every(
        row =>
          row!.core === first!.core &&
          row!.rn === first!.rn &&
          row!.status === first!.status &&
          row!.reason === first!.reason &&
          row!.pending === first!.pending &&
          row!.fixedFrom === first!.fixedFrom &&
          row!.equivalence === first!.equivalence,
      )
    ) {
      found.forEach(row => used.add(row!));
      out.push({...first!, property: group});
    }
  }
  return [...out, ...rows.filter(row => !used.has(row))].sort(
    (a, b) => VISUAL_ORDER(a.property) - VISUAL_ORDER(b.property),
  );
}

const VISUAL_ORDER = (property: string) => {
  const head = [
    'backgroundColor',
    'borderColor',
    'borderWidth',
    'borderRadius',
    'color',
    'font',
    'fontSize',
    'lineHeight',
    'fontWeight',
    'padding',
    'gap',
    'height',
    'boxShadow',
    'outline',
    'opacity',
  ];
  const index = head.findIndex(
    prefix =>
      property.startsWith(prefix) ||
      (prefix === 'padding' && property.startsWith('padding')) ||
      (prefix === 'gap' && /Gap$/.test(property)),
  );
  return index === -1 ? head.length : index;
};
