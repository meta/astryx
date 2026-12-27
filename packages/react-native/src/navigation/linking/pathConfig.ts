// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Deep links: our own path matcher, URL path ↔ state (written for the Astryx router, not ported). A linking
 * config maps screens to path patterns:
 *
 * ```ts
 * const linking: LinkingOptions<Root> = {
 *   prefixes: ['astryx://', 'https://example.com'],
 *   config: {screens: {Viewer: 'a/:id', Main: {screens: {Activity: 'activity'}}, NotFound: '*'}},
 * };
 * ```
 *
 * Patterns: static segments, `:param`, optional `:param?`, a trailing wildcard `*` (the raw rest of the path,
 * percent-encoding kept, in `params['*']`). A repeated query key keeps its last value. A nested screen's pattern continues its parent's (unless `exact`). The query string goes into the
 * matched screen's params. Per-param `parse`/`stringify` convert values. `initialRouteName` (at the root, or on a
 * screen for its nested navigator) puts that route under the matched one. Matching prefers static segments over params,
 * params over optional params, everything over a wildcard, then longer patterns.
 */
import type {
  NavigationAction,
  NavigatorState,
  ParamListBase,
  PartialNavigatorState,
  PartialRoute,
} from '../router/types';

export type PathConfig<ParamList extends ParamListBase = ParamListBase> = {
  path?: string;
  /** The pattern does not continue the parent screen's. */
  exact?: boolean;
  /** Other patterns that open this screen (never produced by getPathFromState). */
  alias?: readonly string[];
  parse?: Readonly<Record<string, (value: string) => unknown>>;
  stringify?: Readonly<Record<string, (value: any) => string>>;
  /** For this screen's nested navigator: the route kept under a linked one. */
  initialRouteName?: string;
  screens?: PathConfigMap<ParamList>;
};

/** Screens of a ParamList and their patterns (keys checked against the ParamList). */
export type PathConfigMap<ParamList extends ParamListBase = ParamListBase> = {
  [Name in keyof ParamList]?: string | PathConfig<any>;
};

export type LinkingConfig<ParamList extends ParamListBase = ParamListBase> = {
  initialRouteName?: keyof ParamList & string;
  screens: PathConfigMap<ParamList>;
};

type Segment =
  | {kind: 'static'; value: string}
  | {kind: 'param'; name: string; optional: boolean}
  | {kind: 'wildcard'};

type ChainEntry = {
  name: string;
  own: readonly Segment[];
  exact: boolean;
  parse: PathConfig['parse'];
  stringify: PathConfig['stringify'];
  initialRouteName: string | undefined;
  screens: PathConfigMap | undefined;
};

type Flat = {chain: readonly ChainEntry[]; segments: readonly Segment[]};

export function parsePattern(pattern: string): Segment[] {
  return pattern
    .split('/')
    .filter(part => part.length > 0)
    .map((part): Segment => {
      if (part === '*') {
        return {kind: 'wildcard'};
      }
      if (part.startsWith(':')) {
        const optional = part.endsWith('?');
        return {
          kind: 'param',
          name: part.slice(1, optional ? -1 : undefined),
          optional,
        };
      }
      return {kind: 'static', value: part};
    });
}

function normalise(
  config: string | PathConfig<any> | undefined,
): PathConfig<any> {
  return typeof config === 'string' ? {path: config} : (config ?? {});
}

function flatten(
  screens: PathConfigMap,
  parentSegments: readonly Segment[],
  parentChain: readonly ChainEntry[],
  out: Flat[],
): Flat[] {
  for (const [name, raw] of Object.entries(screens)) {
    const config = normalise(raw as string | PathConfig | undefined);
    const own = config.path !== undefined ? parsePattern(config.path) : [];
    const entry: ChainEntry = {
      name,
      own,
      exact: config.exact === true,
      parse: config.parse,
      stringify: config.stringify,
      initialRouteName: config.initialRouteName,
      screens: config.screens,
    };
    const chain = [...parentChain, entry];
    const segments = entry.exact ? own : [...parentSegments, ...own];
    if (config.path !== undefined) {
      out.push({chain, segments});
    }
    for (const alias of config.alias ?? []) {
      const aliasOwn = parsePattern(alias);
      out.push({
        chain: [...parentChain, {...entry, own: aliasOwn}],
        segments: entry.exact ? aliasOwn : [...parentSegments, ...aliasOwn],
      });
    }
    if (config.screens) {
      flatten(config.screens, segments, chain, out);
    }
  }
  return out;
}

/**
 * Specificity per position: a static segment, a param, the pattern's END (so an exact shorter pattern beats one that
 * would only match by an optional param or an empty wildcard: '/' opens '' before '*', 'feed' before 'feed/*'), an
 * optional param, a wildcard.
 */
const RANK = {static: 4, param: 3, end: 2, optional: 1, wildcard: 0} as const;
function rank(segment: Segment | undefined): number {
  if (!segment) {
    return RANK.end;
  }
  if (segment.kind === 'param') {
    return segment.optional ? RANK.optional : RANK.param;
  }
  return RANK[segment.kind];
}

function compareSpecificity(a: Flat, b: Flat): number {
  const length = Math.max(a.segments.length, b.segments.length);
  for (let i = 0; i < length; i += 1) {
    const diff = rank(b.segments[i]) - rank(a.segments[i]);
    if (diff !== 0) {
      return diff;
    }
  }
  // Deeper chains last: a parent and its child with the same pattern open the child (the more specific screen).
  return b.chain.length - a.chain.length;
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Matches decoded path segments against a pattern, backtracking over optional params (`item/:id?/edit` matches
 * `/item/edit`). The wildcard takes the RAW rest of the path (percent-encoding kept), so `%2F` round-trips.
 */
function match(
  parts: readonly string[],
  raw: readonly string[],
  segments: readonly Segment[],
  i = 0,
  s = 0,
): Record<string, string> | null {
  if (s === segments.length) {
    return i === parts.length ? {} : null;
  }
  const segment = segments[s]!;
  if (segment.kind === 'wildcard') {
    const rest = raw.slice(i).join('/');
    return rest ? {'*': rest} : {};
  }
  if (segment.kind === 'param') {
    if (i < parts.length) {
      const taken = match(parts, raw, segments, i + 1, s + 1);
      if (taken) {
        return {[segment.name]: parts[i]!, ...taken};
      }
    }
    return segment.optional ? match(parts, raw, segments, i, s + 1) : null;
  }
  return parts[i] === segment.value
    ? match(parts, raw, segments, i + 1, s + 1)
    : null;
}

/** Path segments (decoded and raw) and the query; a repeated query key keeps its last value. */
function splitPath(path: string): {
  parts: string[];
  raw: string[];
  query: Record<string, string>;
} {
  const hash = path.indexOf('#');
  const withoutHash = hash === -1 ? path : path.slice(0, hash);
  const question = withoutHash.indexOf('?');
  const pathname =
    question === -1 ? withoutHash : withoutHash.slice(0, question);
  const search = question === -1 ? '' : withoutHash.slice(question + 1);
  const raw = pathname.split('/').filter(part => part.length > 0);
  const query: Record<string, string> = {};
  for (const pair of search.split('&')) {
    if (!pair) {
      continue;
    }
    const equals = pair.indexOf('=');
    const key = equals === -1 ? pair : pair.slice(0, equals);
    const value = equals === -1 ? '' : pair.slice(equals + 1);
    query[decode(key.replace(/\+/g, ' '))] = decode(value.replace(/\+/g, ' '));
  }
  return {parts: raw.map(decode), raw, query};
}

function parsed(
  values: Record<string, string>,
  parse: PathConfig['parse'],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    out[key] = parse?.[key] ? parse[key](value) : value;
  }
  return out;
}

/**
 * Each linking config's patterns, flattened and sorted by specificity once per config object: every typed `Link`
 * builds its href during render, and a deep link or href matches against the same config each time. A config is read
 * as given; to change the patterns, pass a new config object (as with React's dependencies).
 */
const compiled = new WeakMap<LinkingConfig<any>, readonly Flat[]>();

function patterns(config: LinkingConfig<any>): readonly Flat[] {
  let flats = compiled.get(config);
  if (!flats) {
    compiled.set(
      config,
      (flats = flatten(config.screens, [], [], []).sort(compareSpecificity)),
    );
  }
  return flats;
}

/** The state a URL path opens, or undefined when no screen's pattern matches it. */
export function getStateFromPath(
  path: string,
  config: LinkingConfig<any> | undefined,
): PartialNavigatorState | undefined {
  if (!config) {
    return undefined;
  }
  const {parts, raw, query} = splitPath(path);
  const flats = patterns(config);
  for (const flat of flats) {
    const values = match(parts, raw, flat.segments);
    if (!values) {
      continue;
    }
    // Each param belongs to the screen whose own pattern names it; the query string to the matched (last) screen.
    const owned = flat.chain.map(entry => {
      const names = new Set(
        entry.own.flatMap(segment =>
          segment.kind === 'param'
            ? [segment.name]
            : segment.kind === 'wildcard'
              ? ['*']
              : [],
        ),
      );
      return parsed(
        Object.fromEntries(
          Object.entries(values).filter(([key]) => names.has(key)),
        ),
        entry.parse,
      );
    });
    const last = flat.chain.length - 1;
    owned[last] = {...owned[last], ...parsed(query, flat.chain[last]!.parse)};
    const build = (level: number): PartialNavigatorState => {
      const entry = flat.chain[level]!;
      const params = owned[level]!;
      const route: PartialRoute = {
        name: entry.name,
        ...(Object.keys(params).length ? {params} : null),
        ...(level < last ? {state: build(level + 1)} : {path}),
      };
      const initial =
        level === 0
          ? config.initialRouteName
          : flat.chain[level - 1]!.initialRouteName;
      const routes: PartialRoute[] =
        initial !== undefined && initial !== entry.name
          ? [{name: initial}, route]
          : [route];
      return {routes, index: routes.length - 1};
    };
    return build(0);
  }
  return undefined;
}

function encodeSegment(value: unknown): string {
  return encodeURIComponent(String(value));
}

/** The URL path for the focused screen of `state` (from the deepest screen with a pattern on the focused chain). */
export function getPathFromState(
  state: NavigatorState | PartialNavigatorState,
  config: LinkingConfig<any> | undefined,
): string {
  if (!config) {
    throw new Error('getPathFromState needs a linking config.');
  }
  let segments: string[] = [];
  let leftover: Record<string, unknown> = {};
  let screens: PathConfigMap | undefined = config.screens;
  let node:
    | {
        name: string;
        params?: unknown;
        state?: NavigatorState | PartialNavigatorState;
      }
    | undefined;
  let current: NavigatorState | PartialNavigatorState | undefined = state;
  const focused = (s: NavigatorState | PartialNavigatorState) =>
    s.routes[Math.min(s.index ?? s.routes.length - 1, s.routes.length - 1)];
  node = focused(current);
  while (node && screens) {
    const raw = screens[node.name];
    if (raw === undefined) {
      break;
    }
    const pathConfig = normalise(raw as string | PathConfig);
    // Explicit types: `node` is narrowed by the loop's own assignments below, which TypeScript otherwise reads as a
    // circular initializer (TS7022) when this file is checked from an app's import.
    const params: Record<string, unknown> = {
      ...((node.params ?? {}) as Record<string, unknown>),
    };
    // Nested-navigate params ({screen, params}) describe the child, not this route.
    const nestedScreen: string | undefined =
      typeof params.screen === 'string' ? params.screen : undefined;
    const nestedParams: unknown = params.params;
    delete params.screen;
    delete params.params;
    delete params.initial;
    delete params.state;
    delete params.path;
    if (pathConfig.path !== undefined) {
      const own = parsePattern(pathConfig.path);
      const filled: string[] = [];
      for (const segment of own) {
        if (segment.kind === 'static') {
          filled.push(segment.value);
        } else if (segment.kind === 'wildcard') {
          const rest = params['*'];
          delete params['*'];
          // The wildcard is the raw rest of the path (already encoded).
          if (typeof rest === 'string' && rest) {
            filled.push(rest);
          }
        } else {
          const value = params[segment.name];
          delete params[segment.name];
          if (value === undefined || value === null) {
            if (!segment.optional) {
              filled.push(encodeSegment(segment.name));
            }
            continue;
          }
          filled.push(
            encodeSegment(
              pathConfig.stringify?.[segment.name]
                ? pathConfig.stringify[segment.name]!(value)
                : value,
            ),
          );
        }
      }
      segments = pathConfig.exact ? filled : [...segments, ...filled];
      leftover = Object.fromEntries(
        Object.entries(params).map(([key, value]) => [
          key,
          pathConfig.stringify?.[key]
            ? pathConfig.stringify[key]!(value)
            : value,
        ]),
      );
    }
    screens = pathConfig.screens;
    if (node.state) {
      current = node.state;
      node = focused(current);
    } else if (nestedScreen !== undefined) {
      node = {
        name: nestedScreen,
        ...(nestedParams !== undefined ? {params: nestedParams} : null),
      };
    } else {
      node = undefined;
    }
  }
  const query = Object.entries(leftover)
    .filter(
      ([, value]) =>
        value !== undefined && value !== null && typeof value !== 'object',
    )
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join('&');
  return `/${segments.join('/')}${query ? `?${query}` : ''}`;
}

/**
 * The action that opens `state` from wherever the app is: a navigate to the root route with nested `{screen, params}`
 * (`initial: false` where the link keeps an initial route under the screen). Undefined for an empty state.
 */
export function getActionFromState(
  state: PartialNavigatorState | NavigatorState,
  _config?: LinkingConfig<any>,
): NavigationAction | undefined {
  const route =
    state.routes[
      Math.min(state.index ?? state.routes.length - 1, state.routes.length - 1)
    ];
  if (!route) {
    return undefined;
  }
  const nested = (r: PartialRoute): object | undefined => {
    const child = r.state;
    if (!child) {
      return r.params;
    }
    const focusedChild =
      child.routes[
        Math.min(
          child.index ?? child.routes.length - 1,
          child.routes.length - 1,
        )
      ];
    if (!focusedChild) {
      return r.params;
    }
    const childParams = nested(focusedChild);
    return {
      ...r.params,
      screen: focusedChild.name,
      ...(childParams !== undefined ? {params: childParams} : null),
      ...(child.routes.length > 1 ? {initial: false} : null),
      ...(focusedChild.path !== undefined ? {path: focusedChild.path} : null),
    };
  };
  const params = nested(route);
  // `pop: true` (React Navigation 7's linking): a link to a screen already in a stack goes back to it — dropping what
  // is above it, a modal route included — instead of pushing a second copy over everything.
  return {
    type: 'NAVIGATE',
    payload: {
      name: route.name,
      ...(params !== undefined ? {params} : null),
      ...(route.path !== undefined ? {path: route.path} : null),
      pop: true,
    },
  };
}
