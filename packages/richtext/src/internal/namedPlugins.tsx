// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file namedPlugins.tsx
 * @input React
 * @output `isNamedPlugins`, `builtInPluginEntry`, `pickBuiltInPlugin` and
 *   `renderAddedPlugins`, which read the named-plugin form of the `plugins`
 *   prop
 * @position @astryxdesign/richtext internal: shared by RichTextEditor and
 *   RichTextView, so both read named plugins the same way
 */

import {
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

export type NamedPlugins = Readonly<Record<string, ReactNode>>;

// An object of named plugins is a plain object. Plugin JSX is an element (a
// plain object that carries `$$typeof`), an array or another iterable, or a
// primitive.
export function isNamedPlugins(
  plugins: ReactNode | NamedPlugins,
): plugins is NamedPlugins {
  if (plugins == null || typeof plugins !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(plugins);
  return (
    (prototype === Object.prototype || prototype === null) &&
    !('$$typeof' in plugins)
  );
}

/**
 * The caller's entry for a built-in plugin's key, or null when the built-in
 * plugin stays. Only a React element is an entry, so absent, `null`, `false`,
 * `true`, `0` and `""` keep the built-in, and `condition && <P />` never
 * removes one by accident.
 */
export function builtInPluginEntry(
  plugins: ReactNode | NamedPlugins,
  key: string,
): ReactElement | null {
  if (!isNamedPlugins(plugins)) {
    return null;
  }
  const entry = plugins[key];
  return isValidElement(entry) ? entry : null;
}

/** The caller's entry for a built-in plugin's key, else the built-in plugin. */
export function pickBuiltInPlugin(
  plugins: ReactNode | NamedPlugins,
  key: string,
  builtIn: ReactNode,
): ReactNode {
  return builtInPluginEntry(plugins, key) ?? builtIn;
}

/**
 * Plugin JSX as given, or every named entry whose key does not name a
 * built-in plugin, in the object's key order.
 */
export function renderAddedPlugins(
  plugins: ReactNode | NamedPlugins,
  builtInKeys: ReadonlySet<string>,
): ReactNode {
  if (!isNamedPlugins(plugins)) {
    return plugins;
  }
  return Object.entries(plugins).map(([name, plugin]) =>
    builtInKeys.has(name) ? null : <Fragment key={name}>{plugin}</Fragment>,
  );
}
