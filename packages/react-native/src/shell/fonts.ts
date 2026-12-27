// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The font registry the generated shell derives from the app's font files (`npx @astryxdesign/react-native shell`,
 * platform/shell/fonts.js → `.astryx/fonts.json`; docs/architecture/app-shell.md §4.1.1): the generated pre-entry
 * (`.astryx/entry.js`) registers it before the app's entry runs, and `AstryxProvider` resolves the themes' faces against
 * it when no `fonts` prop is given — so an app keeps no table of family → weight → PostScript name of its own, and a face
 * added to its fonts folder reaches the native registration (Info.plist `UIAppFonts`, the Android assets) and this
 * registry from one source.
 *
 * The manifest lists faces, one per static font file and one per named instance of a variable font. The registry names
 * a face the way the running platform loads it: iOS by PostScript name (`UIAppFonts` registers the file; CoreText exposes
 * a variable font's named instances as faces), Android by the file's stem (React Native loads `fonts/<name>.ttf` from
 * the assets and, on API 28 and later, applies a variable font's weight itself). Italic faces travel in the manifest;
 * the registry's shape has no style axis yet (its type is family → weight → name), so they are left out of it until the
 * resolver gains one — `shellFontFaces()` has them.
 */
import {Platform} from 'react-native';

import type {FontRegistry} from '../theme/fonts';
import type {FontWeightValue} from '../theme/generated/Tokens';

/** One face of `.astryx/fonts.json`. */
export interface ShellFontFace {
  /** The font file's stem (what Android loads the face by). */
  readonly file: string;
  readonly family: string;
  readonly style: 'normal' | 'italic';
  readonly weight: FontWeightValue;
  /** What iOS registers the face as. */
  readonly postScriptName: string;
  /** A named instance of a variable font (every instance shares `file`). */
  readonly variable: boolean;
}

/** The file `.astryx/fonts.json`: a version and the faces, sorted by family, style and weight. */
export interface ShellFontManifest {
  readonly version: 1;
  readonly faces: readonly ShellFontFace[];
}

let registered: ShellFontManifest | undefined;
let registryFor: {platform: string; registry: FontRegistry} | undefined;

/** The manifest's shape, checked at registration: a wrong file fails here, not at the first render. */
function checkManifest(manifest: unknown): ShellFontManifest {
  if (typeof manifest !== 'object' || manifest === null) {
    throw new Error(
      'registerShellFonts: the manifest is not an object (the generated .astryx/fonts.json)',
    );
  }
  const {version, faces} = manifest as {version?: unknown; faces?: unknown};
  if (version !== 1) {
    throw new Error(
      `registerShellFonts: manifest version ${String(version)} is not 1 (regenerate the shell with this package's generator)`,
    );
  }
  if (!Array.isArray(faces)) {
    throw new Error('registerShellFonts: the manifest has no faces array');
  }
  faces.forEach((face: unknown, index) => {
    const value = face as Partial<ShellFontFace> | null;
    if (
      !value ||
      typeof value.file !== 'string' ||
      typeof value.family !== 'string' ||
      typeof value.postScriptName !== 'string' ||
      (value.style !== 'normal' && value.style !== 'italic') ||
      typeof value.weight !== 'number'
    ) {
      throw new Error(
        `registerShellFonts: face ${index} is not {file, family, style, weight, postScriptName}`,
      );
    }
  });
  return manifest as ShellFontManifest;
}

/**
 * The library's `FontRegistry` for a shell font manifest on a platform: the upright faces, each named the way that
 * platform loads it (`android`: the file stem; `ios` and every other platform: the PostScript name). Pure;
 * `registerShellFonts` + `shellFontRegistry()` cache it for the running platform.
 */
export function fontRegistryFromShell(
  manifest: ShellFontManifest,
  platform: 'ios' | 'android' | (string & {}) = Platform.OS,
): FontRegistry {
  const registry: Record<string, Partial<Record<FontWeightValue, string>>> = {};
  for (const face of manifest.faces) {
    if (face.style !== 'normal') {
      continue;
    }
    const name = platform === 'android' ? face.file : face.postScriptName;
    (registry[face.family] ??= {})[face.weight] = name;
  }
  return registry;
}

/**
 * Registers the generated shell's fonts (the pre-entry calls it with `.astryx/fonts.json` before the app's entry). A
 * second call replaces the first (a test, a host that reloads its bundle); a root `AstryxProvider` already rendered reads
 * the new registry when its inputs next change (theme, mode, width, text scale), since the registry is read as those
 * inputs are computed — the pre-entry's registration precedes every render.
 */
export function registerShellFonts(manifest: ShellFontManifest): void {
  registered = checkManifest(manifest);
  registryFor = undefined;
}

/** The registered shell's registry for the running platform (one object as long as the registration stands), or undefined when no shell registered fonts. */
export function shellFontRegistry(): FontRegistry | undefined {
  if (!registered) {
    return undefined;
  }
  if (!registryFor || registryFor.platform !== Platform.OS) {
    registryFor = {
      platform: Platform.OS,
      registry: fontRegistryFromShell(registered),
    };
  }
  return registryFor.registry;
}

/** The registered shell's faces, italics included, or undefined when no shell registered fonts. */
export function shellFontFaces(): readonly ShellFontFace[] | undefined {
  return registered?.faces;
}

/**
 * Forgets the registration: a host that reloads its bundle before registering again, and tests between cases.
 * @internal Not part of the 0.x API promise; `registerShellFonts` is the way to replace a registry.
 */
export function resetShellFonts(): void {
  registered = undefined;
  registryFor = undefined;
}
