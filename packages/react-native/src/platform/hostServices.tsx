// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Host services seam (proposal docs/architecture/proposals/platform-lessons-from-production-app.md §2.1): the services a
 * host app owns — logging, feature flags, analytics, opening links, sharing and performance marks — reached from
 * JavaScript through one provider, so a product that adopts Astryx inside an existing app can say "log through my
 * logger", "read this flag", "open this link through my router", "share through my sheet". Pure JavaScript: every
 * service has a React Native core default, and nothing requires a provider.
 *
 *   <HostServicesProvider services={{logger: myLogger, links: {open: url => router.open(url), canOpen: …}}}>…
 *   const {share} = useHostServices();
 *
 * A provider fills only the services it names; the rest come from the nearest provider above, then the defaults. The
 * library itself uses `logger` (development warnings) and `links` (an `href` with no LinkProvider above); `flags`,
 * `analytics`, `share` and `performance` are for apps and for engines (the library's own performance marks go to the
 * global `performance`, platform/performance). No default sends data off the device or writes a file: analytics drops
 * every event and debug messages go nowhere until a host fills them. Lab code, not a stable API.
 */
import React from 'react';
import {Linking, Share} from 'react-native';

export type HostLogData = Readonly<Record<string, unknown>>;

export interface HostLogger {
  debug(scope: string, message: string, data?: HostLogData): void;
  warn(scope: string, message: string, data?: HostLogData): void;
  error(scope: string, message: string, data?: HostLogData): void;
}

export interface HostFlags {
  getBool(name: string, fallback: boolean): boolean;
  getString(name: string, fallback: string): string;
}

export type HostAnalyticsParams = Readonly<
  Record<string, string | number | boolean>
>;

export interface HostAnalytics {
  event(name: string, params?: HostAnalyticsParams): void;
}

export interface HostLinks {
  /** Opens `url` through the host (its router first); resolves whether something handled it. Never rejects. */
  open(url: string): Promise<boolean>;
  canOpen(url: string): Promise<boolean>;
}

export interface HostShareContent {
  readonly url?: string;
  readonly message?: string;
  readonly title?: string;
}

export type HostShareResult = 'shared' | 'dismissed' | 'unavailable';

export interface HostShare {
  /** Shows the host's share surface; resolves how it ended. Never rejects (a failure is `unavailable`). */
  share(content: HostShareContent): Promise<HostShareResult>;
}

export interface HostPerformance {
  mark(name: string): void;
  measure(name: string, start: string, end?: string): void;
}

export interface HostServices {
  readonly logger: HostLogger;
  readonly flags: HostFlags;
  readonly analytics: HostAnalytics;
  readonly links: HostLinks;
  readonly share: HostShare;
  readonly performance: HostPerformance;
}

/** What a provider may fill: any subset of the services, each whole. */
export type HostServicesInput = Partial<HostServices>;

type PerformanceLike = {
  mark?: (name: string) => unknown;
  measure?: (name: string, start?: string, end?: string) => unknown;
};
const platformPerformance = (): PerformanceLike | undefined =>
  (globalThis as {performance?: PerformanceLike}).performance;

/**
 * Warnings and errors go to `console` in development and nowhere in release. Debug messages go nowhere: they are for a
 * host logger, and the console keeps only what a developer must act on.
 */
const consoleLogger: HostLogger = {
  debug: () => {},
  warn: (scope, message, data) => {
    if (__DEV__) {
      console.warn(`[${scope}] ${message}`, ...(data ? [data] : []));
    }
  },
  error: (scope, message, data) => {
    if (__DEV__) {
      console.error(`[${scope}] ${message}`, ...(data ? [data] : []));
    }
  },
};

/**
 * Runs `start` and settles with its result, or `fallback` when it throws synchronously or rejects: React Native's
 * `Linking` and `Share` validate their arguments with invariants that throw before any promise exists (an empty URL,
 * share content with neither a message nor a URL).
 */
function settled<T>(start: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return start().then(
      value => value,
      () => fallback,
    );
  } catch {
    return Promise.resolve(fallback);
  }
}

/** React Native core defaults: console (development), the fallbacks, no analytics, `Linking`, `Share`, `performance`. */
export const DEFAULT_HOST_SERVICES: HostServices = Object.freeze({
  logger: consoleLogger,
  flags: {
    getBool: (_name: string, fallback: boolean) => fallback,
    getString: (_name: string, fallback: string) => fallback,
  },
  analytics: {event: () => undefined},
  links: {
    open: (url: string) =>
      settled(() => Linking.openURL(url).then(() => true), false),
    canOpen: (url: string) => settled(() => Linking.canOpenURL(url), false),
  },
  share: {
    share: (content: HostShareContent) => {
      const message = content.message ?? content.url ?? '';
      const payload =
        content.url !== undefined
          ? {
              url: content.url,
              message,
              ...(content.title !== undefined ? {title: content.title} : null),
            }
          : {
              message,
              ...(content.title !== undefined ? {title: content.title} : null),
            };
      return settled<HostShareResult>(
        () =>
          Share.share(payload).then(result =>
            result.action === Share.dismissedAction ? 'dismissed' : 'shared',
          ),
        'unavailable',
      );
    },
  },
  performance: {
    mark: (name: string) => {
      try {
        platformPerformance()?.mark?.(name);
      } catch {
        // A mark that cannot be recorded is not an error.
      }
    },
    measure: (name: string, start: string, end?: string) => {
      try {
        platformPerformance()?.measure?.(name, start, end);
      } catch {
        // A start mark that was never recorded is not an error.
      }
    },
  },
});

const HostServicesContext = React.createContext<HostServices>(
  DEFAULT_HOST_SERVICES,
);
HostServicesContext.displayName = 'AstryxHostServicesContext';

/** The host services for this subtree (the defaults without a provider). */
export function useHostServices(): HostServices {
  return React.useContext(HostServicesContext);
}

/** The services `input` fills over `base` (each named service whole; the rest from `base`). */
export function mergeHostServices(
  base: HostServices,
  input: HostServicesInput | undefined,
): HostServices {
  if (!input) {
    return base;
  }
  return {
    logger: input.logger ?? base.logger,
    flags: input.flags ?? base.flags,
    analytics: input.analytics ?? base.analytics,
    links: input.links ?? base.links,
    share: input.share ?? base.share,
    performance: input.performance ?? base.performance,
  };
}

export interface HostServicesProviderProps {
  /** The services this host fills; the rest come from the provider above, then the defaults. */
  readonly services?: HostServicesInput;
  readonly children?: React.ReactNode;
}

export function HostServicesProvider({
  services,
  children,
}: HostServicesProviderProps): React.JSX.Element {
  const parent = React.useContext(HostServicesContext);
  const value = React.useMemo(
    () => mergeHostServices(parent, services),
    [parent, services],
  );
  return (
    <HostServicesContext.Provider value={value}>
      {children}
    </HostServicesContext.Provider>
  );
}
