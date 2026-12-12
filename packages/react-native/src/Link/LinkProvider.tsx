// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LinkProvider — routes every link in its subtree through the app's own navigation (core LinkProvider).
 * @input component (the app's opener: receives each accepted href; may return a promise), children; id/isHidden
 * @output no view of its own (a boundary View only when id/isHidden is given); Link, Item, Button, IconButton and
 *   later link-rendering parts open their `href` through `component` instead of the system opener
 * @position at the app root (inside AstryxProvider), or around a subtree that navigates differently; the nearest wins
 * RN/system control: none fits — a context boundary. Without a provider, links open with React Native `Linking`.
 * Composition: the public provider over B01's LinkContext. core's `component` is a web link
 *   component; here it is a function (type override, upstream-gaps G9). Rejected destinations (javascript:,
 *   vbscript:, data:text/html) never reach it.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {LinkContext, type LinkContextValue} from '../internal/link';
import {ProviderBoundary} from '../theme/internal/base';
import {isAcceptedHref} from '../internal/href';
import type {LinkProviderCoreProps} from './LinkProvider.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type LinkProviderProps = LinkProviderCoreProps & RNBaseProps;

export function LinkProvider({
  component,
  children,
  ...base
}: LinkProviderProps): React.JSX.Element {
  useInspectable('LinkProvider', base);
  const value = React.useMemo<LinkContextValue>(
    () => ({
      // The app's function may return a promise; it is passed through so a failed open is reported, not thrown.
      openURL: href =>
        isAcceptedHref(href)
          ? (component(href) as void | Promise<void>)
          : undefined,
    }),
    [component],
  );
  return (
    <LinkContext.Provider value={value}>
      <ProviderBoundary {...base}>{children}</ProviderBoundary>
    </LinkContext.Provider>
  );
}
