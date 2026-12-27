// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The top screen's own `appearance`, told up to the chrome around it. A stack screen with an `appearance` draws its page
 * and its bar in that mode; the tab bar of the tabs it sits in follows it while it is the top screen. The tab bar's
 * colours are the tabs navigator's (its theme, its options), so the tabs need to know which appearance is on top:
 *
 * - every stack tells the navigator above it the appearance its top screen shows (`usePublishTopAppearance`): the top
 *   card's own, or what a stack nested in that card tells it (the page on screen is the innermost top screen);
 * - the tabs keep what each tab's content told them (`useTopAppearanceSlots`) and resolve the bar's colours and the tabs'
 *   options in the focused tab's value (`useAppearanceTheme`), so a tab switch picks up the newly focused tab's top
 *   screen in the same render.
 *
 * A stack tells the card its native host shows (`useShownCard`), not the router's top: a push or a pop enters the
 * router's state before the native transition runs (on Android the pages can stay still for several frames while the
 * incoming page is built), so the chrome changes when the host reports the transition's start for the incoming screen
 * (`onWillShow`, the screens' `transitionStart`): a push, a Back, a router pop, and a back gesture when it commits (the
 * hosts send an interactive pop's transition start then, with its chrome, and none for a cancelled one), so the tab bar
 * keeps the top's while the finger is down. Until the host has reported a transition (a
 * host that reports none) the router's top card is told. The value is told
 * from a layout effect, so the tabs render it in the commit that changed it. A modal presented over a screen tells
 * nothing: it does not change what the tab bar sits under.
 */
import React, {
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {InternationalizationContext} from '../../i18n/context';
import {PlatformAppearanceBridge} from '../../platform/hosts/appearance';
import {useProviderValue} from '../../theme/AstryxProvider';
import {AstryxContext, useAstryxContextValue} from '../../theme/internal/state';
import type {AstryxContextValue} from '../../theme/internal/state';
import type {Astryx} from '../../theme/useAstryx';

export type TopAppearance = 'light' | 'dark' | undefined;

/** Tells the navigator above which appearance the top screen below it shows (undefined: none of its own). */
export type TopAppearancePublisher = (appearance: TopAppearance) => void;

/** The publisher of the route a subtree renders in (null: nothing above listens, or a modal layer). */
export const TopScreenAppearanceContext =
  React.createContext<TopAppearancePublisher | null>(null);

/** Tells the navigator above `appearance` while this component is mounted (undefined when it unmounts). */
export function usePublishTopAppearance(appearance: TopAppearance): void {
  const publish = useContext(TopScreenAppearanceContext);
  useLayoutEffect(() => {
    publish?.(appearance);
  }, [publish, appearance]);
  useLayoutEffect(() => () => publish?.(undefined), [publish]);
}

/**
 * The card a native stack shows, as its host reports it: the incoming screen from the start of a transition
 * (`willShow`; a back gesture's destination when it commits), the same at its end (`didShow`), the top again after a
 * cancelled gesture (`gestureCancel`). `resolve` gives that card while it is still one of the stack's cards (a leaving
 * card included), else the router's top; and the top until the host reports anything.
 */
export type ShownCard = {
  resolve(
    top: string | undefined,
    cards: ReadonlySet<string>,
  ): string | undefined;
  /** The host reported `routeKey` as the card it shows or is moving to. */
  show(routeKey: string): void;
};

export function useShownCard(): ShownCard {
  const [shown, setShown] = useState<string | undefined>(undefined);
  return useMemo<ShownCard>(
    () => ({
      show: setShown,
      resolve: (top, cards) =>
        shown !== undefined && cards.has(shown) ? shown : top,
    }),
    [shown],
  );
}

export type TopAppearanceSlots = {
  /** What the content of `routeKey` told (undefined: nothing, or no appearance of its own). */
  appearanceOf(routeKey: string | undefined): TopAppearance;
  /** The publisher for the content of `routeKey` (the same function for the route's lifetime). */
  publisherFor(routeKey: string): TopAppearancePublisher;
};

/** A navigator's per-route record of what its routes' content tells it. */
export function useTopAppearanceSlots(): TopAppearanceSlots {
  const [told, setTold] = useState<Readonly<Record<string, 'light' | 'dark'>>>(
    {},
  );
  const publishers = useRef(new Map<string, TopAppearancePublisher>());
  const publisherFor = useCallback(
    (routeKey: string): TopAppearancePublisher => {
      let publisher = publishers.current.get(routeKey);
      if (publisher === undefined) {
        publisher = (appearance: TopAppearance) =>
          setTold(current => {
            if (current[routeKey] === appearance) {
              return current;
            }
            if (appearance === undefined) {
              const next: Record<string, 'light' | 'dark'> = {...current};
              delete next[routeKey];
              return next;
            }
            return {...current, [routeKey]: appearance};
          });
        publishers.current.set(routeKey, publisher);
      }
      return publisher;
    },
    [],
  );
  return useMemo(
    () => ({
      appearanceOf: (routeKey: string | undefined) =>
        routeKey === undefined ? undefined : told[routeKey],
      publisherFor,
    }),
    [told, publisherFor],
  );
}

/**
 * The theme of the chrome that follows the top screen: the provider's value in `appearance` (every other theme input
 * kept), or the current one without it. `astryx` is what `useAstryx()` reads inside `ThemeValueScope` with that value.
 */
export function useAppearanceTheme(appearance: TopAppearance): {
  value: AstryxContextValue;
  astryx: Astryx;
} {
  const current = useAstryxContextValue();
  const scoped = useProviderValue({mode: appearance});
  const value = appearance === undefined ? current : scoped;
  const direction = useContext(InternationalizationContext)?.direction;
  const astryx = useMemo(() => {
    const base = value.astryx;
    if (direction === undefined || (direction === 'rtl') === base.isRTL) {
      return base;
    }
    return {...base, isRTL: direction === 'rtl'};
  }, [value, direction]);
  return {value, astryx};
}

/**
 * Its children in `value`'s theme: the context `useAstryx()` reads and the platform appearance native controls draw in.
 * Renders no view, and the same elements with or without an appearance (a change never remounts what is under it).
 */
export function ThemeValueScope({
  value,
  children,
}: {
  value: AstryxContextValue;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <AstryxContext.Provider value={value}>
      <PlatformAppearanceBridge>{children}</PlatformAppearanceBridge>
    </AstryxContext.Provider>
  );
}
