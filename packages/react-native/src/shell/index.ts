// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/shell`: what the generated shell's pre-entry (`.astryx/entry.js`, written by
 * `npx @astryxdesign/react-native shell`) imports before the app's entry — today the font registry derived from the
 * app's font files (`registerShellFonts` with `.astryx/fonts.json`) — and, on Android, the back registry's count of
 * direct `BackHandler` listeners, installed here so a listener the app adds at once still keeps the root back gate on
 * (AstryxBack). Small on purpose: it runs before the app's entry.
 */
import '../platform/backRegistry';
export {
  fontRegistryFromShell,
  registerShellFonts,
  resetShellFonts,
  shellFontFaces,
  shellFontRegistry,
} from './fonts';
export type {ShellFontFace, ShellFontManifest} from './fonts';
