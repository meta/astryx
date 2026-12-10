// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Link wiring shared by every router entry. Every Astryx component with an `href` opens it through the library's
 * `LinkProvider`; an entry supplies that provider's opener. The shared part is the decision: an href is in-app when it
 * is a path (`/catalog/Button`) or a URL under one of the app's linking prefixes (`myapp://catalog/Button`), and
 * external otherwise (https, mailto, tel, another app's scheme). The library's own rule still runs first:
 * `javascript:`, `vbscript:` and `data:text/html` never reach an opener.
 */
import {Linking} from 'react-native';

export type AstryxHrefTarget = 'in-app' | 'external';

/** Whether `href` names a route in this app: a path, or a URL under one of the linking prefixes. */
export function hrefTarget(
  href: string,
  prefixes: readonly string[] = [],
): AstryxHrefTarget {
  if (href.startsWith('/') && !href.startsWith('//')) return 'in-app';
  const lower = href.toLowerCase();
  return prefixes.some(
    prefix => prefix !== '*' && lower.startsWith(prefix.toLowerCase()),
  )
    ? 'in-app'
    : 'external';
}

/**
 * The in-app path an href names: the path itself, or what follows the matching linking prefix, always with one leading
 * slash (`myapp://catalog/Button?x=1` → `/catalog/Button?x=1`). Undefined for an external href.
 */
export function inAppPath(
  href: string,
  prefixes: readonly string[] = [],
): string | undefined {
  if (hrefTarget(href, prefixes) !== 'in-app') return undefined;
  if (href.startsWith('/')) return href;
  const lower = href.toLowerCase();
  const prefix =
    prefixes
      .filter(item => item !== '*' && lower.startsWith(item.toLowerCase()))
      .sort((x, y) => y.length - x.length)[0] ?? '';
  return `/${href.slice(prefix.length).replace(/^\/+/, '')}`;
}

export interface AstryxLinking {
  /** Opens `href`: navigates for an in-app route, else hands it to the system. */
  open: (href: string) => Promise<void>;
  /** Where `href` would go, without opening it. */
  target: (href: string) => AstryxHrefTarget;
}

/**
 * An opener from a router-specific in-app navigation: `navigate(href)` returns true when it handled the href; anything
 * it declines, and every external href, goes to React Native's `Linking.openURL`.
 */
export function createHrefOpener({
  prefixes,
  enabled = true,
  navigate,
}: {
  prefixes: readonly string[];
  enabled?: boolean;
  navigate: (href: string) => boolean;
}): AstryxLinking {
  const target = (href: string): AstryxHrefTarget =>
    enabled ? hrefTarget(href, prefixes) : 'external';
  return {
    target,
    open: async (href: string) => {
      if (target(href) === 'in-app') {
        let handled = false;
        try {
          handled = navigate(href);
        } catch {
          handled = false;
        }
        if (handled) return;
      }
      await Linking.openURL(href);
    },
  };
}
