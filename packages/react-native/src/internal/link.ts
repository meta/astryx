// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/link.ts
 * @input An `href` a component opens (Button, Link, Item, BreadcrumbItem …)
 * @output The app's URL opener, `Linking.openURL` by default, behind core's navigation rule
 * @position Cross-wave link context (rn-library.md D11, A §2.4). LinkProvider (B06) is the public provider
 *   over `LinkContext`, so an app can route `href` through its navigator. `useOpenURL` refuses a destination the
 *   navigation rule rejects (`isAcceptedHref`: `javascript:`, `vbscript:`, `data:text/html`) before any opener runs,
 *   so no caller — and no provider, the default `Linking` one included — can open it. With no LinkProvider above,
 *   an `href` opens through the host services' `links` (platform/hostServices: `Linking` unless a host fills it), and a
 *   failed open is reported through the host's logger.
 */
import React from 'react';
import {Linking} from 'react-native';
import {useHostServices, type HostLogger} from '../platform/hostServices';
import {isAcceptedHref} from './href';

export interface LinkContextValue {
  openURL: (href: string) => void | Promise<void>;
}

/** The opener LinkContext starts with: useOpenURL replaces it with the host services' `links` (see the file comment). */
export function defaultOpenURL(href: string): Promise<void> {
  return Linking.openURL(href).then(() => undefined);
}

export const LinkContext = React.createContext<LinkContextValue>({
  openURL: defaultOpenURL,
});
LinkContext.displayName = 'AstryxLinkContext';

/**
 * Returns a function that opens `href` with the nearest opener. A destination the navigation rule rejects is
 * inert: the opener is never called (silently; components also draw such an `href` as no link). A rejected open (no app handles the URL) is
 * reported as a development warning instead of an unhandled rejection; the press itself never throws.
 */
export function useOpenURL(): (href: string) => void {
  const {openURL: provided} = React.useContext(LinkContext);
  const {links, logger} = useHostServices();
  return React.useCallback(
    (href: string) => {
      if (!isAcceptedHref(href)) {
        return;
      }
      if (provided === defaultOpenURL) {
        // A host's `links` should never reject; one that does (or throws) is reported, not left unhandled.
        let opening: Promise<boolean>;
        try {
          opening = links.open(href);
        } catch (error) {
          reportOpenFailure(logger, href, error);
          return;
        }
        Promise.resolve(opening).then(
          opened => {
            if (!opened) {
              reportOpenFailure(logger, href, 'nothing handled it');
            }
          },
          error => reportOpenFailure(logger, href, error),
        );
        return;
      }
      let result: void | Promise<void>;
      try {
        result = provided(href);
      } catch (error) {
        reportOpenFailure(logger, href, error);
        return;
      }
      if (result && typeof result.then === 'function') {
        result.then(undefined, error => reportOpenFailure(logger, href, error));
      }
    },
    [provided, links, logger],
  );
}

function reportOpenFailure(
  logger: HostLogger,
  href: string,
  error: unknown,
): void {
  logger.warn(
    'astryx/link',
    `Could not open ${href}: ${error instanceof Error ? error.message : String(error)}`,
  );
}
