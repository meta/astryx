// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Library-bump transition, root entry: the package root exports these copies need that an older release does not
 * publish, read by name, and `sdkFirst`, which picks the package's own component while a release still carries it.
 *
 * The copies here left the package in the release that also published the entries they need. An app that pins the
 * release before it still gets each moved component from the package; one that pins a later release gets the copy. So
 * one app tree builds and behaves the same against both releases, and a bump of the pinned release can land on its
 * own, apart from the app changes that rode with the move:
 * - with the newer release, every entry below is the package's own export with its own type, and `sdkFirst` returns
 *   the copy (the package no longer exports that name);
 * - with the older release, an entry is undefined (typed loosely, since the package declares no such export) and is
 *   never called: `sdkFirst` returns the package's component, so no copy renders.
 * Delete this file and import the entries from the package root again once no build pins the older release.
 */
import * as rootEntry from '@astryxdesign/react-native';

type Root = typeof rootEntry;
/** The root export `K`'s own type; loose only where the pinned release does not export `K` (nothing calls it there). */
type RootExport<K extends string> = K extends keyof Root ? Root[K] : any;

const root = rootEntry as unknown as Readonly<Record<string, unknown>>;

/**
 * `local`, or the package root's export of the same name while the pinned release still carries the component (it
 * left the package for this folder). The package's copy wins so an app pinned to that release renders what it did.
 */
export function sdkFirst<T>(name: string, local: T): T {
  const fromPackage = root[name];
  return fromPackage === undefined ? local : (fromPackage as T);
}

export const NearestSurfaceProvider =
  root.NearestSurfaceProvider as RootExport<'NearestSurfaceProvider'>;
export const OverlayBackdrop =
  root.OverlayBackdrop as RootExport<'OverlayBackdrop'>;
export const useBottomAccessoryTopReport =
  root.useBottomAccessoryTopReport as RootExport<'useBottomAccessoryTopReport'>;
export const useContentAlignSelf =
  root.useContentAlignSelf as RootExport<'useContentAlignSelf'>;
export const useElevatedSurfaceValue =
  root.useElevatedSurfaceValue as RootExport<'useElevatedSurfaceValue'>;
export const useLayerChrome =
  root.useLayerChrome as RootExport<'useLayerChrome'>;
export const useOpenURL = root.useOpenURL as RootExport<'useOpenURL'>;
export const useOverlayPaintStyle =
  root.useOverlayPaintStyle as RootExport<'useOverlayPaintStyle'>;
export const useSheetOverlayMaterial =
  root.useSheetOverlayMaterial as RootExport<'useSheetOverlayMaterial'>;
