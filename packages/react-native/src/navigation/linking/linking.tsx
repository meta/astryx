// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Linking at the root: the initial URL and later `Linking` URLs open screens through the linking config;
 * every Astryx `href` (Link, Button, Item, Markdown links …) goes through the library's `LinkProvider` — in-app hrefs
 * (a path, or a URL under a prefix) navigate, anything else opens with the system — and `Link`, `useLinkTo` and
 * `useLinkBuilder` build and follow links by href or by typed `screen`/`params`.
 */
import React, {useContext, useMemo} from 'react';
import {Linking} from 'react-native';
import {Link as LibraryLink} from '../../Link/Link';
import type {LinkProps as LibraryLinkProps} from '../../Link/Link';
import {CommonActions} from '../router/actions';
import {findPath, focusedChain, isNavigatorState} from '../router/tree';
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  PartialRoute,
  RouteParams,
} from '../router/types';
import {NavigatorKeyContext, RootContext} from '../core/contexts';
import type {NavigationStore} from '../core/store';
import type {RootParamList} from '../core/types';
import {
  getActionFromState,
  getPathFromState,
  getStateFromPath,
} from './pathConfig';
import type {LinkingConfig} from './pathConfig';

export type LinkingOptions<ParamList extends ParamListBase = RootParamList> = {
  /** URL prefixes that belong to the app (`astryx://`, `https://example.com`). Paths (`/a/1`) always do. */
  prefixes: readonly string[];
  config?: LinkingConfig<ParamList>;
  /** false: the root ignores URLs and hrefs open with the system. */
  enabled?: boolean;
  /** Only these URLs are handled. */
  filter?: (url: string) => boolean;
  /** The URL the app was opened with (default React Native's `Linking.getInitialURL()`). */
  getInitialURL?: () =>
    string | null | undefined | Promise<string | null | undefined>;
  /** Later URLs (default React Native's `Linking` 'url' events). Returns the unsubscribe. */
  subscribe?: (
    listener: (url: string) => void,
  ) => undefined | void | (() => void);
  // Method syntax: an app's typed options (`LinkingOptions<MyRoot>`) are accepted where the root's are expected.
  getStateFromPath?(
    path: string,
    config: LinkingConfig<ParamList> | undefined,
  ): PartialNavigatorState | undefined;
  getPathFromState?(
    state: NavigatorState | PartialNavigatorState,
    config: LinkingConfig<ParamList> | undefined,
  ): string;
  getActionFromState?(
    state: PartialNavigatorState,
    config: LinkingConfig<ParamList> | undefined,
  ): NavigationAction | undefined;
  /**
   * Called when a deep link cannot be read (parse or state-build failure): at launch the router falls back to the
   * restored or initial state; later it stays where it is; the URL is never re-sent to the system. A URL that parses
   * but matches no screen is the NotFound route, not this callback. `url` is the link as received: its fragment can carry
   * a secret (a sealed Preview link's key), so don't log it as is (the router's own messages print it as `#…`).
   */
  onLinkError?(url: string, error: unknown): void;
};

export type LinkingContextValue = {options: LinkingOptions<any> | undefined};
export const LinkingContext = React.createContext<LinkingContextValue>({
  options: undefined,
});

/**
 * Whether `href` starts with `prefix` at a boundary: the prefix ends with `/` (a scheme like `astryx://`), or the href
 * ends there or continues with `/`, `?` or `#` — so `https://example.com` never claims `https://example.com.evil.test`.
 */
function underPrefix(href: string, prefix: string): boolean {
  if (prefix === '*' || prefix === '') {
    return false;
  }
  const lower = href.toLowerCase();
  const p = prefix.toLowerCase();
  if (!lower.startsWith(p)) {
    return false;
  }
  if (p.endsWith('/')) {
    return true;
  }
  const next = lower.charAt(p.length);
  return next === '' || next === '/' || next === '?' || next === '#';
}

/** Whether `href` names a route in this app: a path, or a URL under one of the prefixes (at a boundary). */
export function hrefTarget(
  href: string,
  prefixes: readonly string[] = [],
): 'in-app' | 'external' {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return 'in-app';
  }
  return prefixes.some(prefix => underPrefix(href, prefix))
    ? 'in-app'
    : 'external';
}

/** The in-app path of `href` (`astryx://a/1?x=2` → `/a/1?x=2`), or undefined for an external one. */
export function inAppPath(
  href: string,
  prefixes: readonly string[] = [],
): string | undefined {
  if (hrefTarget(href, prefixes) !== 'in-app') {
    return undefined;
  }
  if (href.startsWith('/')) {
    return href;
  }
  const prefix =
    prefixes
      .filter(item => underPrefix(href, item))
      .sort((x, y) => y.length - x.length)[0] ?? '';
  return `/${href.slice(prefix.length).replace(/^\/+/, '')}`;
}

/** The state a URL opens under these options (prefix, filter, config, override), or undefined. */
export function stateForURL(
  url: string,
  options: LinkingOptions<any>,
): PartialNavigatorState | undefined {
  if (options.enabled === false || (options.filter && !options.filter(url))) {
    return undefined;
  }
  const path = inAppPath(url, options.prefixes);
  if (path === undefined) {
    return undefined;
  }
  return (options.getStateFromPath ?? getStateFromPath)(path, options.config);
}

export function actionForState(
  state: PartialNavigatorState,
  options: LinkingOptions<any>,
): NavigationAction | undefined {
  return (options.getActionFromState ?? getActionFromState)(
    state,
    options.config,
  );
}

/**
 * A URL the linking config failed on: a development warning, then the app's `onLinkError`. Never throws — a
 * throwing `onLinkError` is a development error — so no caller (launch, a `Linking` listener, a press) is broken.
 */
/**
 * A URL (or text holding one) as development messages print it: every fragment shown as `#…`. A link's fragment can
 * carry a secret (a sealed Preview link's decryption key), and the console and LogBox are no place for it.
 */
export function redactFragments(text: string): string {
  return text.replace(/#[^\s"'`)]*/g, '#…');
}

export function reportLinkError(
  url: string,
  error: unknown,
  options: LinkingOptions<any> | undefined,
): void {
  if (__DEV__) {
    console.warn(
      redactFragments(
        `Navigation: the link "${url}" could not be opened (${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}); it opens nothing.`,
      ),
    );
  }
  try {
    options?.onLinkError?.(url, error);
  } catch (callbackError) {
    if (__DEV__) {
      console.error('Navigation: onLinkError threw.', callbackError);
    }
  }
}

/**
 * The host's own link prefixes when this runtime is an Astryx Preview project: the host puts them on the prelude
 * marker (`globalThis.__astryxPreviewPrelude.linkPrefixes`, prelude revision 2), so the routes it opens as `astryx://`
 * URLs reach a project whose own prefixes name only its scheme. Empty in a standalone app: no global default ever lets
 * another app's scheme drive it.
 */
export function hostLinkPrefixes(): readonly string[] {
  const marker = (globalThis as {__astryxPreviewPrelude?: unknown})
    .__astryxPreviewPrelude;
  if (typeof marker !== 'object' || marker === null) {
    return [];
  }
  const prefixes = (marker as {linkPrefixes?: unknown}).linkPrefixes;
  return Array.isArray(prefixes)
    ? prefixes.filter(
        (prefix): prefix is string =>
          typeof prefix === 'string' && prefix.length > 0,
      )
    : [];
}

/** The linking options with the host's prefixes (`hostLinkPrefixes`) after the app's own; the same object when there are none to add. */
export function withHostLinkPrefixes<T extends LinkingOptions<any> | undefined>(
  options: T,
): T {
  if (options === undefined) {
    return options;
  }
  const extra = hostLinkPrefixes().filter(
    prefix => !options.prefixes.includes(prefix),
  );
  return extra.length === 0
    ? options
    : ({...options, prefixes: [...options.prefixes, ...extra]} as T);
}

/** In development: an initial URL under none of the prefixes opens the app at its initial route; say so rather than silently. */
export function warnUnmatchedInitialURL(
  url: string,
  options: LinkingOptions<any>,
): void {
  if (__DEV__ && hrefTarget(url, options.prefixes) === 'external') {
    console.warn(
      `Navigation: the initial URL "${redactFragments(url)}" is under none of the linking prefixes (${options.prefixes.join(', ') || 'none'}); the app opens at its initial route.`,
    );
  }
}

/** The outcome of reading a URL: the state it opens (undefined: not in-app or no match), or the error the config threw. */
export type URLResult =
  | {state: PartialNavigatorState | undefined; error?: undefined}
  | {state: undefined; error: {value: unknown}};

/** `stateForURL` that never throws: a failing parse, filter or override comes back as `error` (not yet reported). */
export function readURL(url: string, options: LinkingOptions<any>): URLResult {
  try {
    return {state: stateForURL(url, options)};
  } catch (value) {
    return {state: undefined, error: {value}};
  }
}

/**
 * Opens a URL in a mounted root: the link's action, or (no action) its whole state. Returns whether it was taken —
 * in-app, or a URL the config failed on (reported through `onLinkError`, opens nothing, never handed to the system).
 */
export function openURLInStore(
  store: NavigationStore,
  url: string,
  options: LinkingOptions<any>,
): boolean {
  return openURLOutcome(store, url, options) !== 'unmatched';
}

/**
 * What opening a URL in a mounted root did: `'opened'` (dispatched or replaced), `'unmatched'` (not in-app, filtered or
 * no screen matches) or `'failed'` (the config threw: reported through `onLinkError`, nothing opened, never handed to
 * the system). `openURLInStore` counts a failure as taken; the router state API's `navigateToPath` does not.
 */
export function openURLOutcome(
  store: NavigationStore,
  url: string,
  options: LinkingOptions<any>,
): 'opened' | 'unmatched' | 'failed' {
  const read = readURL(url, options);
  if (read.error) {
    reportLinkError(url, read.error.value, options);
    return 'failed';
  }
  const state = read.state;
  if (!state) {
    return 'unmatched';
  }
  let action: NavigationAction | undefined;
  try {
    action = actionForState(state, options);
  } catch (error) {
    reportLinkError(url, error, options);
    return 'failed';
  }
  if (action) {
    store.dispatch(action);
  } else {
    store.replace(state as unknown as NavigatorState);
  }
  return 'opened';
}

export function defaultSubscribe(listener: (url: string) => void): () => void {
  const subscription = Linking.addEventListener('url', ({url}: {url: string}) =>
    listener(url),
  );
  return () => subscription.remove();
}

export function defaultGetInitialURL(): Promise<string | null | undefined> {
  return Linking.getInitialURL();
}

// Link building

function useLinkingStore() {
  const root = useContext(RootContext);
  if (!root) {
    throw new Error('Links must be built inside a NavigationRoot.');
  }
  const {options} = useContext(LinkingContext);
  const navigatorKey = useContext(NavigatorKeyContext);
  return {store: root.store, options, navigatorKey};
}

/**
 * The state a navigate to `name` from the current screen would show: the focused chain from the root down to the
 * nearest navigator (from here upward) that has `name`, with `{name, params}` as its focused route.
 */
function stateForScreen(
  store: NavigationStore,
  navigatorKey: string | null,
  name: string,
  params: RouteParams,
): PartialNavigatorState | undefined {
  const tree = store.getTree();
  if (!isNavigatorState(tree)) {
    return {routes: [{name, ...(params !== undefined ? {params} : null)}]};
  }
  let path = navigatorKey !== null ? findPath(tree, navigatorKey) : undefined;
  if (!path) {
    const chain = focusedChain(tree);
    const deepest =
      chain.length > 1 ? chain[chain.length - 2]?.state : undefined;
    path = isNavigatorState(deepest) ? findPath(tree, deepest.key) : [tree];
  }
  for (let depth = path!.length; depth >= 1; depth -= 1) {
    const navigator = path![depth - 1]!;
    if (
      !(
        store.lookup(navigator.key)?.routeNames ?? navigator.routeNames
      ).includes(name)
    ) {
      continue;
    }
    const target: PartialRoute = {
      name,
      ...(params !== undefined ? {params} : null),
    };
    // Rebuild from the navigator up to the root, each ancestor focused on the route holding the one below.
    let node: PartialNavigatorState = {routes: [target]};
    for (let i = depth - 2; i >= 0; i -= 1) {
      const ancestor = path![i]!;
      const holder = ancestor.routes.find(
        route => route.state === path![i + 1],
      );
      if (!holder) {
        break;
      }
      node = {
        routes: [
          {
            name: holder.name,
            ...(holder.params !== undefined ? {params: holder.params} : null),
            state: node,
          },
        ],
      };
    }
    return node;
  }
  return undefined;
}

export type LinkTarget<ParamList extends ParamListBase> =
  | {href: string; screen?: never; params?: never}
  | {
      [Name in keyof ParamList & string]: undefined extends ParamList[Name]
        ? {screen: Name; params?: ParamList[Name]; href?: never}
        : {screen: Name; params: ParamList[Name]; href?: never};
    }[keyof ParamList & string];

/** Builds hrefs and actions from the linking config. */
export function useLinkBuilder<
  ParamList extends ParamListBase = RootParamList,
>() {
  const {store, options, navigatorKey} = useLinkingStore();
  return useMemo(
    () => ({
      /** The href for a screen (undefined without a linking config or a pattern for it). */
      buildHref: (
        name: keyof ParamList & string,
        params?: RouteParams,
      ): string | undefined => {
        if (!options?.config) {
          return undefined;
        }
        const state = stateForScreen(store, navigatorKey, name, params);
        if (!state) {
          return undefined;
        }
        const path = (options.getPathFromState ?? getPathFromState)(
          state,
          options.config,
        );
        // A pattern-less screen yields the root path; that is not a link to it.
        return path === '/' &&
          !(options.getStateFromPath ?? getStateFromPath)('/', options.config)
          ? undefined
          : path;
      },
      /** The action an in-app href would dispatch (undefined for an external or unmatched href). */
      buildAction: (href: string): NavigationAction | undefined => {
        if (!options) {
          return undefined;
        }
        // A href the config fails on builds no action (reported once when it is followed, not when it is built).
        try {
          const state = stateForURL(href, options);
          return state ? actionForState(state, options) : undefined;
        } catch {
          return undefined;
        }
      },
    }),
    [store, options, navigatorKey],
  );
}

/** Follows a link: an href (through the linking config, else the system) or a typed screen. */
export function useLinkTo<ParamList extends ParamListBase = RootParamList>(): (
  target: string | LinkTarget<ParamList>,
) => void {
  const {store, options, navigatorKey} = useLinkingStore();
  return useMemo(
    () => (target: string | LinkTarget<ParamList>) => {
      const href = typeof target === 'string' ? target : target.href;
      if (href !== undefined) {
        if (options && openURLInStore(store, href, options)) {
          return;
        }
        if (__DEV__ && hrefTarget(href, options?.prefixes) === 'in-app') {
          console.error(
            `Navigation: no screen matches the link "${redactFragments(href)}".`,
          );
        }
        if (hrefTarget(href, options?.prefixes) === 'external') {
          Linking.openURL(href).catch(() => undefined);
        }
        return;
      }
      const {screen, params} = target as {screen: string; params?: RouteParams};
      store.dispatch(
        CommonActions.navigate(screen, params),
        navigatorKey ?? undefined,
      );
    },
    [store, options, navigatorKey],
  );
}

export type LinkProps<ParamList extends ParamListBase = RootParamList> = Omit<
  LibraryLinkProps,
  'href'
> &
  LinkTarget<ParamList>;

/**
 * The library's `Link`, aimed at a screen (`<Link screen="Viewer" params={{id}}>`, typed from the ParamList) or an
 * href. A screen link shows its href when the linking config can build one (and opens through the root's link
 * provider); otherwise it navigates on press.
 */
export function Link<ParamList extends ParamListBase = RootParamList>(
  props: LinkProps<ParamList>,
): React.JSX.Element {
  const {screen, params, href, onClick, ...rest} =
    props as LinkProps<ParamList> & {
      screen?: string;
      params?: RouteParams;
      href?: string;
    };
  const builder = useLinkBuilder<ParamList>();
  const linkTo = useLinkTo<ParamList>();
  const built =
    href ??
    (screen !== undefined
      ? builder.buildHref(screen as keyof ParamList & string, params)
      : undefined);
  const navigateOnPress =
    href === undefined && built === undefined && screen !== undefined;
  return (
    <LibraryLink
      {...(rest as Omit<LibraryLinkProps, 'href' | 'onClick'>)}
      {...(built !== undefined ? {href: built} : null)}
      onClick={() => {
        onClick?.();
        if (navigateOnPress) {
          linkTo({
            screen,
            ...(params !== undefined ? {params} : null),
          } as LinkTarget<ParamList>);
        }
      }}
    />
  );
}
