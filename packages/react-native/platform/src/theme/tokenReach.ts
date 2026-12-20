// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Which theme tokens reach each native view (README, "Theme tokens that reach the native views"): `tokenReach.data.json` is
 * the one source of truth — the README's table is generated from it, each control's JavaScript seam forwards exactly
 * the tokens it lists (`tokenReaches(control, token)`), and the library's theme adapters warn once per control and
 * token when an app's override cannot reach the system control (`warnTokenCannotReach`).
 *
 *   reachableTokens('NativeButton', 'ios')            → ['mode', 'color.accent', 'color.onAccent', 'radius.element']
 *   tokenReaches('NativeTextField', 'color.neutral')  → true on iOS, false on Android (Material's outlined box)
 *   tokenUnreachable('NativeButton', 'font.family.body') → true (the row's `font.*`): the drawn twin would draw it
 *   warnTokenCannotReach('DatePickerView', 'font.family.body', {platform: 'ios', component: 'DateInput'})
 *
 * A token is a path as the library's `useAstryx().tokens` spells it (`color.accent`, `font.family.body`), a theme
 * component override (`components.Button.text.fontFamily`), or `mode`. The map's entries may name several tokens
 * (`color.error, color.warning, color.success`), a prefix (`color.icon*`) and a note in parentheses; a pattern also
 * covers the paths under it (`components.Button` covers `components.Button.text.fontFamily`); an entry with
 * `applied: false` is declared by the spec but not read by this binary's native side yet, so it does not count.
 *
 * The warning fires only for an override the row lists as unreachable — what the control's drawn twin would have
 * drawn (its fonts, spacing, shadows, component overrides, a colour role it has no surface for) — never for a token the
 * control has nothing to do with (a page background), so the real case is not buried in noise.
 */
import {Platform} from 'react-native';
import reach from './tokenReach.data.json';
import {warnOnce} from '../warnings';

export type TokenReachPlatform = 'ios' | 'android';

export interface TokenReachEntry {
  /** The token path(s) the entry covers, as `tokenReach.data.json`'s legend spells them. */
  readonly token: string;
  /** The prop or appearance field it crosses in. */
  readonly via: string;
  /** The native property it sets. */
  readonly drives: string;
  /** False: declared and sent, not read by the native side yet (a gap). */
  readonly applied?: boolean;
}

export interface TokenUnreachable {
  readonly token: string;
  readonly why: string;
}

export interface TokenReachPlatformEntry {
  /** `not-built` (no native view there) or `plain-view` (mounts, draws nothing of its own); absent when the view draws. */
  readonly status?: 'not-built' | 'plain-view';
  readonly note?: string;
  readonly reaches?: readonly TokenReachEntry[];
  readonly unreachable?: readonly TokenUnreachable[];
}

/** The map's control names (held equal to `tokenReach.data.json` by tokenReach.test.ts). */
export type TokenReachControlName =
  | 'NativeButton'
  | 'NativeTextField'
  | 'DatePickerView'
  | 'AstryxDatePicker'
  | 'GestureViews'
  | 'SymbolView'
  | 'NativeIconView'
  | 'MaterialView'
  | 'GlassContainerView'
  | 'NativeGlassView'
  | 'NativeScrollEdgeView'
  | 'NativeSelectableTextView'
  | 'NativeVectorView'
  | 'DragDropViews'
  | 'PresentationHostView'
  | 'SystemMenuView'
  | 'nativeActionSheet'
  | 'StackHostBars'
  | 'TabsHostBar';

export interface TokenReachControl {
  /** The exported view (or module) name, or a group's id (`GestureViews`). */
  readonly name: TokenReachControlName;
  /** The views a group row covers, for the table (`SwipeRowView, DragSnapView, ZoomPagerView`); absent: `name`. */
  readonly label?: string;
  readonly entry: string;
  readonly component: string;
  /** The library components drawn through it. */
  readonly libraryComponents: readonly string[];
  readonly platforms: Readonly<
    Partial<Record<TokenReachPlatform, TokenReachPlatformEntry>>
  >;
}

/** The map, as data. */
export const TOKEN_REACH: readonly TokenReachControl[] =
  reach.controls as readonly TokenReachControl[];

function currentPlatform(
  platform: TokenReachPlatform | undefined,
): TokenReachPlatform {
  if (platform !== undefined) {
    return platform;
  }
  return Platform.OS === 'android' ? 'android' : 'ios';
}

/** One control's entry for a platform, or null for a name the map does not know (or a platform it has no row for). */
export function tokenReach(
  control: TokenReachControlName,
  platform?: TokenReachPlatform,
): TokenReachPlatformEntry | null {
  const row = TOKEN_REACH.find(entry => entry.name === control);
  return row?.platforms[currentPlatform(platform)] ?? null;
}

/** The patterns of one entry: `color.error, color.warning` → ['color.error', 'color.warning']; a note in parentheses dropped. */
function patterns(token: string): readonly string[] {
  return token
    .split(',')
    .map(part => part.replace(/\s*\([^)]*\)\s*/g, ' ').trim())
    .filter(part => part.length > 0);
}

/** Whether a token path matches one pattern: exact or a path under it (`components.Button` → `components.Button.text.color`), a `prefix*`, or `*` (everything). */
function matches(pattern: string, path: string): boolean {
  if (pattern === '*') {
    return true;
  }
  if (pattern.endsWith('*')) {
    return path.startsWith(pattern.slice(0, -1));
  }
  return pattern === path || path.startsWith(`${pattern}.`);
}

/**
 * The token patterns that reach `control` on `platform` (the current platform by default), in the map's order:
 * what the development warning names as the reachable set. Declared-but-unapplied entries are left out.
 */
export function reachableTokens(
  control: TokenReachControlName,
  platform?: TokenReachPlatform,
): readonly string[] {
  const entry = tokenReach(control, platform);
  if (entry === null || entry.reaches === undefined) {
    return [];
  }
  return entry.reaches
    .filter(item => item.applied !== false)
    .flatMap(item => patterns(item.token));
}

/** Whether `token` (a theme token path, or a component override path) reaches `control` on `platform`. */
export function tokenReaches(
  control: TokenReachControlName,
  token: string,
  platform?: TokenReachPlatform,
): boolean {
  return reachableTokens(control, platform).some(pattern =>
    matches(pattern, token),
  );
}

/** The token patterns `control` cannot take on `platform` (its row's `unreachable`), in the map's order. */
export function unreachableTokens(
  control: TokenReachControlName,
  platform?: TokenReachPlatform,
): readonly string[] {
  const entry = tokenReach(control, platform);
  if (entry === null || entry.unreachable === undefined) {
    return [];
  }
  return entry.unreachable.flatMap(item => patterns(item.token));
}

/**
 * Whether `token` is one the row says `control` cannot take on `platform`: what its drawn twin would have drawn and the
 * system control keeps its own value for. False for a token that reaches, and for one the control has nothing to do
 * with (neither list).
 */
export function tokenUnreachable(
  control: TokenReachControlName,
  token: string,
  platform?: TokenReachPlatform,
): boolean {
  if (tokenReaches(control, token, platform)) {
    return false;
  }
  return unreachableTokens(control, platform).some(pattern =>
    matches(pattern, token),
  );
}

export interface TokenReachWarning {
  readonly control: TokenReachControlName;
  readonly token: string;
  readonly platform: TokenReachPlatform;
  /** The library component the control was drawn for (`DateInput`), when known. */
  readonly component?: string;
  readonly reachable: readonly string[];
}

export interface WarnTokenCannotReachOptions {
  readonly platform?: TokenReachPlatform;
  /** The library component asking (named in the message): `Button`, `DateInput`, … */
  readonly component?: string;
}

const recorded: TokenReachWarning[] = [];

/**
 * Warns once per control and token, in development, that an app's theme override cannot reach the system control —
 * naming the control, the token and what does reach it. Only an override the row lists as unreachable warns
 * (`tokenUnreachable`). Answers whether it warned now (false: release build, already said, the token reaches, or the
 * control has nothing to do with it).
 */
export function warnTokenCannotReach(
  control: TokenReachControlName,
  token: string,
  options: WarnTokenCannotReachOptions = {},
): boolean {
  const platform = currentPlatform(options.platform);
  if (!tokenUnreachable(control, token, platform)) {
    return false;
  }
  const reachable = reachableTokens(control, platform);
  const who =
    options.component !== undefined
      ? `${options.component} (${control}`
      : `${control} (`;
  const os = platform === 'ios' ? 'iOS' : 'Android';
  const reachableWords =
    reachable.length === 0
      ? 'no theme token reaches it there'
      : `what reaches it there: ${reachable.join(', ')}`;
  const warned = warnOnce(
    `token-reach:${platform}:${control}:${token}`,
    `Astryx: ${who}, native on ${os}): the theme override "${token}" cannot reach the system control, which keeps its own value; ${reachableWords}. Use presentation 'default' for this control to draw the override, or leave the override out.`,
  );
  if (warned) {
    recorded.push({
      control,
      token,
      platform,
      reachable,
      ...(options.component !== undefined
        ? {component: options.component}
        : null),
    });
  }
  return warned;
}

/** @internal Every token-reach warning said so far (`/testing`'s `tokenReachWarnings()`). */
export function tokenReachWarningsForTesting(): readonly TokenReachWarning[] {
  return [...recorded];
}

/** @internal Forgets the warnings said (`/testing`'s `resetTokenReachWarnings()`; the warning seam's keys are reset with it). */
export function resetTokenReachWarningsForTesting(): void {
  recorded.length = 0;
}
