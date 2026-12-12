// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Which themes a platform offers. A theme entry with `platforms` (iOS Default: `['ios']`) is left out of
 * `ASTRYX_THEMES` elsewhere (the generated list filters by `Platform.OS`), and a stored or linked name for it resolves to
 * the fallback theme (Neutral) there. These helpers take the platform explicitly, for tests and tools.
 */
import {
  ALL_ASTRYX_THEMES,
  type AstryxThemeEntry,
  type AstryxThemeName,
} from './generated/themes';

/** The theme a name falls back to where it is not offered. */
export const FALLBACK_THEME: AstryxThemeName = 'neutral';

/** Whether `entry` is offered on `os` (an entry with no `platforms` is offered everywhere). */
export function isThemeOffered(
  entry: Pick<AstryxThemeEntry, 'platforms'>,
  os: string,
): boolean {
  return (
    entry.platforms === undefined ||
    (entry.platforms as readonly string[]).includes(os)
  );
}

/** The theme list a picker on `os` shows, in list order (`ASTRYX_THEMES` is this for the running platform). */
export function offeredThemes(os: string): readonly AstryxThemeEntry[] {
  return ALL_ASTRYX_THEMES.filter(entry => isThemeOffered(entry, os));
}

/** `name` when it names a theme offered on `os`, else the fallback (an unknown name, or iOS Default on Android). */
export function offeredTheme(
  name: string | undefined,
  os: string,
): AstryxThemeName {
  const entry = ALL_ASTRYX_THEMES.find(candidate => candidate.name === name);
  return entry !== undefined && isThemeOffered(entry, os)
    ? entry.name
    : FALLBACK_THEME;
}
