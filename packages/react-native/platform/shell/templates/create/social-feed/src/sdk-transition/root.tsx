// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Library-bump transition, root entry: the few package APIs the app uses that changed shape in the release that moved
 * the app-local components out of the package (it added SearchInput, gave Header an `endContent` and gave TabBar
 * TabBarItem children). Each name below is the newer release's own export, with its own type, when the app pins that
 * release; with the older release it stands in with the older API under the newer props, so one app tree builds and
 * behaves the same against both, and a bump of the pinned release can land on its own. Delete this file and import
 * from the package root again once no build pins the older release.
 */
import React from 'react';
import * as rootEntry from '@astryxdesign/react-native';

type Root = typeof rootEntry;
/** True when the pinned release is the newer one (it exports SearchInput). */
type PinsNewer = 'SearchInput' extends keyof Root ? true : false;
/** The root export `K`'s own type; loose where the pinned release does not export `K`. */
type RootExport<K extends string> = K extends keyof Root ? Root[K] : any;
/** The newer release's export `K` with its own type; loose when the older release is pinned (its `K` has another shape). */
type NewerExport<K extends string> = PinsNewer extends true
  ? RootExport<K>
  : any;

const root = rootEntry as unknown as Readonly<Record<string, unknown>>;

/** Whether the pinned release is the newer one: it publishes SearchInput, the content-taking Header and the web-shaped TabBar. */
export const PINS_NEWER_RELEASE: boolean = root.SearchInput !== undefined;

type OlderSearchProps = {readonly endContent?: React.ReactNode} & Readonly<
  Record<string, unknown>
>;

/** The older release's SearchField under SearchInput's props (its `trailing` is SearchInput's `endContent`). */
function olderSearchInput(): React.ComponentType<OlderSearchProps> {
  const SearchField = root.SearchField as React.ComponentType<
    Readonly<Record<string, unknown>>
  >;
  return React.forwardRef<unknown, OlderSearchProps>(function SearchInput(
    {endContent, ...rest},
    ref,
  ) {
    return <SearchField {...rest} trailing={endContent} ref={ref} />;
  }) as unknown as React.ComponentType<OlderSearchProps>;
}

/** The package's SearchInput; with the older release, its SearchField under the same props. */
export const SearchInput = (
  PINS_NEWER_RELEASE ? root.SearchInput : olderSearchInput()
) as NewerExport<'SearchInput'>;
/** The newer release's TabBar (TabBarItem children, `value`/`onChange`); render it only when `PINS_NEWER_RELEASE`. */
export const WebShapedTabBar = root.TabBar as NewerExport<'TabBar'>;
/** The newer release's TabBarItem; render it only when `PINS_NEWER_RELEASE`. */
export const TabBarItem = root.TabBarItem as NewerExport<'TabBarItem'>;
/** The older release's FloatingTabBar (`items`, `selectedKey`, `onSelect`); render it only when not `PINS_NEWER_RELEASE`. */
export const OlderFloatingTabBar =
  root.FloatingTabBar as RootExport<'FloatingTabBar'>;

/** A trailing button for Header: the newer release's `endContent` element, or the older release's `trailing` entry for it. */
export function headerEnd(
  content: React.ReactElement,
  olderTrailing: Readonly<Record<string, unknown>>,
): object {
  return PINS_NEWER_RELEASE
    ? {endContent: content}
    : {trailing: [olderTrailing]};
}
