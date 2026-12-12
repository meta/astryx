// Copyright (c) Meta Platforms, Inc. and affiliates.
/** React contexts of the Astryx router. Internal; the hooks in hooks.ts are the public way in. */
import React from 'react';
import type {NavigatorState, Route} from '../router/types';
import type {RouterStatePublisher} from '../routerState';
import type {NavigationStore} from './store';
import type {AnyNavigationProp} from './types';

export type RootContextValue = {
  store: NavigationStore;
  /** How many roots enclose this one (0 = outermost): Android back asks deeper roots first. */
  depth: number;
  /** Navigation for code outside any screen (dispatches to the focused navigator). */
  rootNavigation: AnyNavigationProp;
  /** The root's router state API (routerState.ts; `useRouterState` reads it). */
  routerState: RouterStatePublisher;
};

export const RootContext = React.createContext<RootContextValue | null>(null);

/**
 * What a navigator gives the navigators nested in its screens: stable for the navigator's lifetime, so a push or pop
 * re-renders no scene through it. A nested navigator reads its node from the tree, else from its screen's route object
 * (`RouteContext`, the parent's rendered route) until the parent's first write.
 */
export type ParentNavigatorContextValue = {
  /** Writes a nested navigator's state into route `routeKey` (composed into the parent's latest state). */
  setChildState(routeKey: string, state: NavigatorState): void;
};

export const ParentNavigatorContext =
  React.createContext<ParentNavigatorContextValue | null>(null);

/** The screen being rendered: its route and navigation. */
export const RouteContext = React.createContext<Route | null>(null);
export const NavigationContext = React.createContext<AnyNavigationProp | null>(
  null,
);

/** The key of the navigator rendering the current screen. */
export const NavigatorKeyContext = React.createContext<string | null>(null);
