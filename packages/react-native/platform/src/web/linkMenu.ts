// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's link long-press menu (web view revision 10, feature `linkMenu`; iOS first): `NativeWebView`'s
 * `linkMenu` describes the menu as data — actions, each with a declarative matcher — and the native view builds it when a
 * person long-presses a link (iOS: WKUIDelegate's `contextMenuConfigurationForElement`, from the element's `linkURL`).
 * Choosing an action calls `onLinkMenuAction({id, href})`; the view itself opens nothing. A matcher, not a callback:
 * the native side decides synchronously, and the same rules (here, ios/web/AstryxWebLinkMenu.mm, Android's twin) agree without a regular-expression dialect between them.
 *
 * The rules, one by one (the tests and the native tests walk the same cases):
 * - A link gets a menu only if its scheme is navigable: `http`, `https`, `mailto`, `tel` or `sms` (`LINK_MENU_SCHEMES`).
 *   `javascript:`, `data:`, `blob:`, `file:`, `about:` and every other scheme never get one, whatever a matcher says: a
 *   matcher narrows, never widens.
 * - The link is read without a URL parser (so every platform reads it alike): the scheme is the text before the first
 *   `:` (a letter, then letters, digits, `+`, `-`, `.`), lower-cased; with `//` after it, the host is the authority up to
 *   the first `/`, `?` or `#`, without any `user@` part or `:port` (an IPv6 literal keeps its brackets), lower-cased; the
 *   path follows, up to `?` or `#` (`/` when empty), as written (percent-encoding kept, case kept). Without `//`
 *   (`mailto:a@b.c`) the host is empty and the path is the rest up to `?` or `#`.
 * - `match` omitted: every navigable link. Given, every field it names must fit:
 *   - `schemes`: the link's scheme is one of them (compared lower-case); an empty list fits nothing.
 *   - `hosts`: the link's host equals one of them (case-insensitive), or one is `*.<domain>` and the host is a subdomain
 *     of `<domain>` (never `<domain>` itself). A `*.` pattern over a public suffix (`*.com`, `*.co.uk`, by the package's
 *     Public Suffix List; without one every name is a public suffix) or with an empty label fits nothing. An empty list fits nothing. Write hosts in
 *     ASCII (an internationalized name as its punycode, `xn--…`): the view reads links with punycode hosts.
 *   - `pathPrefix`: whole path segments, as a web session's pin — `/docs/` fits `/docs/` and `/docs/a`, `/docs` fits
 *     `/docs` and `/docs/a` but not `/docsx`; a prefix not starting with `/` fits nothing.
 * - The menu holds the matching actions in the order given; with none, there is no menu (a long press does what it does
 *   without `linkMenu`). `title: 'href'` (the default) titles the menu with the link, `'none'` leaves it untitled.
 * - No link preview: the menu never shows or loads the link's page.
 * Nothing here throws, and nothing is capped: a malformed action (no string `id`, or no string `title`) is left out; a
 * malformed `match` (not an object, a list that is not a list, a prefix that is not a string) fits nothing.
 */
import {menuSymbolDefaults, sfSymbolFor} from '../menu/symbols';
import type {LinkMatch, LinkMenu, LinkMenuAction} from './types';

export type {
  LinkMatch,
  LinkMenu,
  LinkMenuAction,
  LinkMenuActionEvent,
} from './types';

/** The schemes whose links can get a link menu; no matcher widens it. */
export const LINK_MENU_SCHEMES: readonly string[] = Object.freeze([
  'http',
  'https',
  'mailto',
  'tel',
  'sms',
]);

/** A link as the rules read it. */
export interface LinkParts {
  readonly scheme: string;
  readonly host: string;
  readonly path: string;
}

const SCHEME = /^([A-Za-z][A-Za-z0-9+.-]*):/;

/** The first index in `text` at or after `from` of any character in `stops`, else `text.length`. */
function indexOfAny(text: string, stops: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (stops.includes(text.charAt(i))) {
      return i;
    }
  }
  return text.length;
}

/** The scheme, host and path of `href` by the rules above, or null when it has no scheme. */
export function linkParts(href: string): LinkParts | null {
  if (typeof href !== 'string') {
    return null;
  }
  const found = SCHEME.exec(href);
  if (found === null) {
    return null;
  }
  const scheme = (found[1] ?? '').toLowerCase();
  const rest = href.slice(found[0].length);
  if (!rest.startsWith('//')) {
    return {scheme, host: '', path: rest.slice(0, indexOfAny(rest, '?#', 0))};
  }
  const authorityEnd = indexOfAny(rest, '/?#', 2);
  let host = rest.slice(2, authorityEnd);
  const at = host.lastIndexOf('@');
  if (at >= 0) {
    host = host.slice(at + 1);
  }
  if (host.startsWith('[')) {
    const close = host.indexOf(']');
    host = close >= 0 ? host.slice(0, close + 1) : host;
  } else {
    const colon = host.indexOf(':');
    if (colon >= 0) {
      host = host.slice(0, colon);
    }
  }
  const path = rest.slice(authorityEnd, indexOfAny(rest, '?#', authorityEnd));
  return {scheme, host: host.toLowerCase(), path: path === '' ? '/' : path};
}

/** Whether `href` can get a link menu at all (its scheme is in `LINK_MENU_SCHEMES`). */
export function isLinkMenuLink(href: string): boolean {
  const parts = linkParts(href);
  return parts !== null && LINK_MENU_SCHEMES.includes(parts.scheme);
}

/**
 * Whether a domain is a public suffix (`com`, `co.uk`, `github.io`). The native side answers from its bundled Public
 * Suffix List (ICANN section); a JavaScript caller that decides menus itself (a drawn twin, a simulation engine) passes
 * the same list's answer, so `*.github.io` reads alike everywhere. Required: there is no list in the JavaScript bundle.
 */
export type IsPublicSuffix = (domain: string) => boolean;

/** Whether `*.<base>` would span more than one site: an empty label, a single label (`com`), or a public suffix. */
function baseTooBroad(base: string, isPublicSuffix: IsPublicSuffix): boolean {
  const labels = base.split('.');
  if (labels.includes('') || labels.length < 2) {
    return true;
  }
  return isPublicSuffix(base);
}

/** Whether `host` (lower-case) fits the host `pattern`. */
export function linkHostMatches(
  pattern: string,
  host: string,
  isPublicSuffix: IsPublicSuffix,
): boolean {
  if (typeof pattern !== 'string' || pattern === '' || host === '') {
    return false;
  }
  const wanted = pattern.toLowerCase();
  if (!wanted.startsWith('*.')) {
    return wanted === host;
  }
  const base = wanted.slice(2);
  if (baseTooBroad(base, isPublicSuffix)) {
    return false;
  }
  return host.length > base.length + 1 && host.endsWith(`.${base}`);
}

/** Whether `path` starts with `prefix` by whole segments (a web session pin's rule). */
export function linkPathMatches(prefix: string, path: string): boolean {
  if (typeof prefix !== 'string' || !prefix.startsWith('/')) {
    return false;
  }
  if (prefix === '/') {
    return true;
  }
  if (prefix.endsWith('/')) {
    return path.startsWith(prefix) || `${path}/` === prefix;
  }
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** Whether `match` fits the link `href` (a navigable link: see `isLinkMenuLink`). */
export function linkMatches(
  match: LinkMatch | undefined,
  href: string,
  isPublicSuffix: IsPublicSuffix,
): boolean {
  const parts = linkParts(href);
  if (parts === null || !LINK_MENU_SCHEMES.includes(parts.scheme)) {
    return false;
  }
  if (match === undefined || match === null) {
    return true;
  }
  // A match that is not an object fits nothing rather than everything.
  if (typeof match !== 'object' || Array.isArray(match)) {
    return false;
  }
  if (
    match.schemes !== undefined &&
    !(
      Array.isArray(match.schemes) &&
      match.schemes.some(
        scheme =>
          typeof scheme === 'string' && scheme.toLowerCase() === parts.scheme,
      )
    )
  ) {
    return false;
  }
  if (
    match.hosts !== undefined &&
    !(
      Array.isArray(match.hosts) &&
      match.hosts.some(pattern =>
        linkHostMatches(pattern, parts.host, isPublicSuffix),
      )
    )
  ) {
    return false;
  }
  if (
    match.pathPrefix !== undefined &&
    !linkPathMatches(match.pathPrefix, parts.path)
  ) {
    return false;
  }
  return true;
}

/** Whether an action is well formed (a string `id` that is not empty and a string `title`). */
function isAction(action: unknown): action is LinkMenuAction {
  const candidate = action as Partial<LinkMenuAction> | null | undefined;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.id === 'string' &&
    candidate.id !== '' &&
    typeof candidate.title === 'string'
  );
}

/** The actions a long press on `href` offers, in order (empty: no menu). */
export function linkMenuActionsFor(
  menu: LinkMenu | undefined,
  href: string,
  isPublicSuffix: IsPublicSuffix,
): readonly LinkMenuAction[] {
  if (menu === undefined || menu === null || !Array.isArray(menu.actions)) {
    return [];
  }
  return menu.actions.filter(
    action =>
      isAction(action) && linkMatches(action.match, href, isPublicSuffix),
  );
}

/** The host's JSON shape (`linkMenu` on AstryxWebView): match lists lower-cased, icons resolved to SF Symbols. */
export interface LinkMenuHostJSON {
  title: 'href' | 'none';
  actions: {
    id: string;
    title: string;
    /** The SF Symbol to draw (iOS). */
    image?: string;
    /** The icon name as given (Android's twin and a simulation engine map it themselves). */
    icon?: string;
    destructive?: true;
    match?: {schemes?: string[]; hosts?: string[]; pathPrefix?: string};
  }[];
}

const strings = (list: unknown): string[] =>
  Array.isArray(list)
    ? list
        .filter((item): item is string => typeof item === 'string')
        .map(item => item.toLowerCase())
    : [];

/**
 * The host prop for `menu`: its JSON, or undefined when there is nothing to show (no menu, or no well-formed action) —
 * the prop then stays absent, and the view keeps its default (no link menu, previews off).
 */
export function linkMenuHostValue(
  menu: LinkMenu | undefined,
  symbols: Readonly<Record<string, string>> | undefined = menuSymbolDefaults(),
): string | undefined {
  if (menu === undefined || menu === null || !Array.isArray(menu.actions)) {
    return undefined;
  }
  const actions: LinkMenuHostJSON['actions'] = [];
  for (const action of menu.actions) {
    if (!isAction(action)) {
      continue;
    }
    const image =
      typeof action.icon === 'string'
        ? sfSymbolFor(action.icon, symbols)
        : undefined;
    const match = action.match;
    actions.push({
      id: action.id,
      title: action.title,
      ...(image !== undefined ? {image} : null),
      ...(typeof action.icon === 'string' && action.icon !== ''
        ? {icon: action.icon}
        : null),
      ...(action.isDestructive === true ? {destructive: true as const} : null),
      ...(match !== undefined &&
      match !== null &&
      (typeof match !== 'object' || Array.isArray(match))
        ? {match: {schemes: []}}
        : null),
      ...(match !== undefined &&
      match !== null &&
      typeof match === 'object' &&
      !Array.isArray(match)
        ? {
            match: {
              ...(match.schemes !== undefined
                ? {schemes: strings(match.schemes)}
                : null),
              ...(match.hosts !== undefined
                ? {hosts: strings(match.hosts)}
                : null),
              ...(match.pathPrefix !== undefined
                ? {
                    pathPrefix:
                      typeof match.pathPrefix === 'string'
                        ? match.pathPrefix
                        : '',
                  }
                : null),
            },
          }
        : null),
    });
  }
  if (actions.length === 0) {
    return undefined;
  }
  const value: LinkMenuHostJSON = {
    title: menu.title === 'none' ? 'none' : 'href',
    actions,
  };
  return JSON.stringify(value);
}
