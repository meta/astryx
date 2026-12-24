// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file namedPlugins.tsx
 * @input React
 * @output `pickBuiltInPlugin`, `isBuiltInPluginOff` and `renderAddedPlugins`,
 *   which read the named-plugin form of the `plugins` prop, and
 *   `LinkPluginOnContext`, which tells the plugins RichTextEditor adds whether
 *   its link plugin runs
 * @position @astryxdesign/richtext internal: shared by RichTextEditor and
 *   RichTextView, so both read named plugins the same way
 */

import {
  createContext,
  Fragment,
  type Context,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

export type NamedPlugins = Readonly<Record<string, ReactNode>>;

// The named plugins `plugins` holds, or null for plugin JSX. Named plugins are
// a plain object. Plugin JSX is an element (a plain object that carries
// `$$typeof`), an array or another iterable, or a primitive.
function namedPluginsOf(
  plugins: ReactNode | NamedPlugins,
): NamedPlugins | null {
  return plugins != null &&
    typeof plugins === 'object' &&
    Object.getPrototypeOf(plugins) === Object.prototype &&
    !isValidElement(plugins)
    ? (plugins as NamedPlugins)
    : null;
}

/**
 * The caller's entry for a built-in plugin's key, else `builtIn`. Only a React
 * element is an entry, so absent, `null`, `false`, `true`, `0` and `""` keep
 * the built-in, and `condition && <P />` never removes one by accident.
 */
export function pickBuiltInPlugin<T extends ReactNode>(
  plugins: ReactNode | NamedPlugins,
  key: string,
  builtIn: T,
): ReactElement | T {
  const entry = namedPluginsOf(plugins)?.[key];
  return isValidElement(entry) ? entry : builtIn;
}

/**
 * Whether the caller's entry for a built-in plugin's key is an empty fragment,
 * the element that turns the plugin off. Another element replaces it.
 */
export function isBuiltInPluginOff(
  plugins: ReactNode | NamedPlugins,
  key: string,
): boolean {
  const entry = namedPluginsOf(plugins)?.[key];
  return (
    isValidElement<{children?: ReactNode}>(entry) &&
    entry.type === Fragment &&
    entry.props.children == null
  );
}

/**
 * Whether the editor's link plugin runs. RichTextEditor provides it around the
 * plugins it adds. The context lives under a versioned key in the realm, one
 * per React, so a swizzled plugin with its own copy of this module reads the
 * editor's value. Core's shared-context helper is not on a public Core entry.
 */
export const LinkPluginOnContext: Context<boolean> = (() => {
  const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
  const key = Symbol.for('@astryxdesign/richtext/context/LinkPluginOn/v1');
  const existing = realm[key];
  const byReact =
    existing instanceof WeakMap
      ? (existing as WeakMap<typeof createContext, Context<boolean>>)
      : new WeakMap<typeof createContext, Context<boolean>>();
  realm[key] ??= byReact;
  const SharedContext = byReact.get(createContext) ?? createContext(true);
  SharedContext.displayName = 'LinkPluginOnContext';
  byReact.set(createContext, SharedContext);
  return SharedContext;
})();

/**
 * Plugin JSX as given, or every named entry whose key does not name a
 * built-in plugin, in the object's key order.
 */
export function renderAddedPlugins(
  plugins: ReactNode | NamedPlugins,
  builtInKeys: ReadonlySet<string>,
): ReactNode {
  const named = namedPluginsOf(plugins);
  return named == null
    ? (plugins as ReactNode)
    : Object.keys(named).map(name =>
        builtInKeys.has(name) ? null : (
          <Fragment key={name}>{named[name]}</Fragment>
        ),
      );
}
