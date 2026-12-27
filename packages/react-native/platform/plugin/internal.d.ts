// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/internal/config-plugin`: the integration seam for a host adapter of the SAME release
 * (a framework's config plugin). UNSUPPORTED FOR APPS: it may change in any release, outside the 0.x one-minor
 * notice rule. Loose types on purpose: the adapter carries the typed view of the options (its plugin/index.d.ts).
 */
type Options = Record<string, unknown> | null | undefined;
type Context = {projectRoot?: string; podfileDir?: string};

/** The seam's revision: an adapter refuses a copy whose seam it does not know. */
export const SURFACE: number;
export const packageRoot: string;
export const name: string;
export const version: string;

export function normalize(
  options?: Options,
  context?: Context,
): Record<string, any>;
export function applyInfoPlist(
  plist: Record<string, unknown>,
  options?: Options,
  context?: Context,
): Record<string, unknown>;
export function applyPrivacyManifest(
  manifest: Record<string, unknown>,
  options?: Options,
  context?: Context,
): Record<string, unknown>;
export function applyPodfile(
  text: string,
  options?: Options,
  context?: Context,
): string;
export function installedName(projectRoot: string): string | null;
export function applyGradleProperties<Item>(
  items: Item[],
  options?: Options,
  context?: Context,
): Item[];
export function applyAndroidManifest<Manifest>(
  manifest: Manifest,
  options?: Options,
  context?: Context,
): Manifest;
export function extensionNotices(
  options?: Options,
  context?: Context,
): Array<{platform: 'ios' | 'android'; text: string}>;
export function packageOptions(
  projectRoot: string,
): Record<string, unknown> | null;
export function declarations(capability: string): Record<string, any>;
export const CAPABILITIES: readonly string[];
/** The capability names that are part of core (`controls`, `navigation`): accepted in `capabilities`, linked with core in every app. */
export const CORE_CAPABILITIES: readonly string[];
export const CAPABILITY_LISTING: string;
export const PACKAGE: string;
export const PODFILE_MARK: string;
export const NETWORK_CONFIG: string;
export const NETWORK_CONFIG_XML: string;

/** The same helpers as one object. */
export const plugin: Record<string, any>;
/** Linking the listed capabilities in a project React Native integrated with Swift Package Manager. */
export const swiftpm: {
  SPM_MARKER: string;
  isSwiftPackageProject(iosDir: string): boolean;
  linkCapabilities(
    iosDir: string,
    capabilities: readonly string[],
    context?: Context,
  ): void;
};
/** The shell generator's readers, for an adapter that applies `astryx.shell` to another framework's project. */
export const shell: {
  manifest: any;
  index: any;
  fonts: any;
  icon: any;
  format: any;
  android: any;
};
