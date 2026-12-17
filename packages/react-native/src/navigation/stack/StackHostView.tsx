// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The stack navigator over the platform's native stack host. Card routes are `AstryxStackScreen`s in
 * route order; modal presentations go through the library's sheet (the platform presentation host where it exists).
 * - A route the router removed stays mounted with `active: false` until the host reports `onScreenDismissed` (its
 *   content stays during the pop animation); routes UIKit already removed (`onNativePop`) are dropped at once and the
 *   router removes exactly those keys in one action.
 * - Inactive screens (two or more below the top): on iOS — the native stack host, in both render modes — they stay
 *   rendered and visible to React (no display:none, effects keep running), as under React Navigation's native stack;
 *   UIKit takes off-screen controllers' views out of the window itself, so a long list in a covered screen keeps its
 *   rows. Off iOS (Android until its stack host lands; tests that set another platform — Jest's default is iOS) they
 *   render under `<Activity mode="hidden">` (the screen
 *   directly under the top is never hidden; a JS pop of several screens shows its target in the same commit). Focus is
 *   the router's either way: a covered screen is unfocused and gets `blur`.
 * - Modal routes present through the platform presentation host (stack/modals.tsx), with the same leaving lifecycle,
 *   rendered as the last child of the presenting (top) screen — never beside the host.
 * - Pop-ability is published ahead of gestures: `canPop`, `swipeEnabled`, `backEnabled`.
 * - Each screen provides `useScreenInsets()` from the host's `onScreenInsetsChange` (seeded until it arrives); a drawn
 *   `header` reports its height into it.
 * - A system screen's `headerSearchBarOptions`: the native search controller where `usesNativeSearch` says so (iOS,
 *   StackScreen revision 13: the options cross, its events come back to the options' callbacks, no drawn row and so no
 *   row padding); elsewhere the router draws it (HeaderSearchField: the library's SearchField under the native bar).
 * - The shown card's `appearance` (or, when a stack nested in it tells one, the nested stack's top screen's) is told to the
 *   navigator above (core/topScreenAppearance): the tab bar of the tabs this stack sits in follows it. The shown card is
 *   the one the host reports moving to (`onWillShow` at a transition's start; a back gesture's when it commits; the top
 *   again at `onGestureCancel`), so the bar changes with the transition, not when the route enters or leaves the router's
 *   state.
 * Exiting routes are component state (derived from router state in render), never refs.
 */
import React, {Activity, useLayoutEffect, useState} from 'react';
import {StyleSheet, View, useWindowDimensions} from 'react-native';
import {isIOS} from '../../platform/constants';
import type {NativeSyntheticEvent} from 'react-native';
import type {
  ScreenInsetsEvent,
  StackHostViews,
  VerticalBarEdge,
} from '../../../platform/src/navigation';
import {StackActions, nativePop} from '../router/actions';
import type {NavigatorState, Route} from '../router/types';
import {useBackEnabled} from '../core/back';
import {
  ScreenInsetsProvider,
  useReportChromeInset,
  useScreenBaseInsets,
} from '../core/insets';
import {HeaderHeightReportContext} from '../../AppHeader/internal/heightReport';
import {ScrollTargetId} from '../chrome/scrollTarget';
import {
  attachBarEdge,
  forgetBarEdge,
  isBarEdgeDelivered,
  markBarEdgeDelivered,
} from '../chrome/barEdge';
import {setSearchActive, useSearchActiveRoutes} from '../chrome/searchActive';
import {setSearchRowInset, useSearchRowInsets} from '../chrome/searchRowInset';
import {ScreenStickyProvider} from '../chrome/stickyScroll';
import {useChromeColorScheme} from '../chrome/colorScheme';
import type {Descriptor} from '../core/types';
import type {NavigatorCore} from '../core/useNavigator';
import type {NavigationStore} from '../core/store';
import type {Insets4} from '../../platform/insets';
import {screenContentLaidOut} from '../core/performance';
import {LAUNCH_CONTENT_NATIVE_ID} from '../../../platform/src/performance/launchHold';
import {
  extendsUnderBar,
  findItem,
  findMenu,
  isModalPresentation,
  largeTitleCollapses,
  searchFieldColors,
  toNativeScreenProps,
  usesNativeSearch,
  warnRemovedItemKeys,
} from './hostProps';
import {useComponentRevision} from '../../platform/capabilities/useComponentRevision';
import {STACK_SCREEN_NAME} from '../../../platform/src/host';
import {useStrings} from '../../i18n/strings';
import {useAstryx} from '../../theme/useAstryx';
import {useAstryxContextValue} from '../../theme/internal/state';
import type {StackOptions} from './options';
import {ModalRoutes, mergeModals} from './modals';
import {renderDefaultDrawnHeader} from '../chrome/drawnDefaults';
import {HeaderScreenBarProvider} from './headerScreenBar';
import type {ModalEntry} from './modals';
import {
  HeaderSearch,
  LARGE_TITLE_TRAVEL,
  warnDrawnSearchWithoutHeader,
} from './HeaderSearchField';
import {
  nativeScreenAppearance,
  ScreenAppearanceScope,
  screenAppearanceOf,
  supportedScreenAppearance,
  useOuterStackOptions,
} from './screenAppearance';
import {
  TopScreenAppearanceContext,
  usePublishTopAppearance,
  useShownCard,
  useTopAppearanceSlots,
} from '../core/topScreenAppearance';
import type {RouterStackOptions} from './options';

export type StackHostViewProps = {
  views: StackHostViews;
  store: NavigationStore;
  render: 'system' | 'drawn';
  state: NavigatorState;
  descriptors: Readonly<Record<string, Descriptor<StackOptions>>>;
  canPop: boolean;
  swipeEnabled: boolean;
  popToRootEnabled: boolean;
  isPrevented: (routeKey: string) => boolean;
  /** The navigator's owner version as rendered (`setOptions` bumps it without a state change). */
  ownerVersion: number;
  emit: NavigatorCore<StackOptions>['emit'];
  dispatch: NavigatorCore<StackOptions>['dispatch'];
  /** The navigator has no `render` prop: drawn screens without a `header` get the library's default drawn header. */
  defaultChrome?: boolean;
  /** A descriptor's options as its inputs resolve now (NavigatorCore.optionsNow): leaving screens follow them. */
  optionsNow?: NavigatorCore<StackOptions>['optionsNow'];
};

type Entry = {
  route: Route;
  descriptor: Descriptor<StackOptions>;
  active: boolean;
};
/** `version`: the navigator's owner version the entries' descriptors were taken at (setOptions bumps it without a state change). */
type Track = {
  state: NavigatorState | undefined;
  entries: readonly Entry[];
  modals: readonly ModalEntry[];
  version: number;
};

/**
 * The options a card shows: an active card's descriptor; a LEAVING card's, its options as their inputs resolve now (the
 * navigator's `screenOptions`, its screen's `options`; with the `setOptions` overrides it left with). Theme colours are
 * read when options resolve (header and bar colours, tint, title colours, status bar), so a light/dark change that lands
 * with a pop — Android: the App's link-mode Back restores the saved mode in the commit that pops — re-themes the leaving
 * page's bar with its content, so its bar never keeps the previous mode's colours over the new content. An unchanged
 * theme resolves to the same values: the leaving screen shows what it left with.
 */
export function cardOptions(
  entry: Entry,
  optionsNow?: NavigatorCore<StackOptions>['optionsNow'],
): StackOptions {
  if (entry.active || optionsNow === undefined) {
    return entry.descriptor.options;
  }
  return optionsNow(entry.descriptor);
}

/** Whether the screen at `index` (among active cards) is hidden: two or more below the top. */
export function isInactive(index: number, top: number): boolean {
  return index < top - 1;
}

/**
 * Whether inactive cards are hidden with `<Activity>`: not on iOS, whatever the render mode (the native stack host — a
 * UINavigationController in both modes; `drawn` changes only the bar — and UIKit own what is off screen, as React
 * Navigation's native stack leaves them); yes elsewhere.
 */
export function hidesInactiveCards(ios: boolean = isIOS()): boolean {
  return !ios;
}

/** Merges the router's card routes with routes still leaving (kept where they were). Pure. */
export function mergeEntries(
  previous: readonly Entry[],
  cards: readonly Entry[],
): Entry[] {
  const activeKeys = new Set(cards.map(entry => entry.route.key));
  const result: Entry[] = [...cards];
  let insertAfter: string | undefined;
  for (const entry of previous) {
    if (activeKeys.has(entry.route.key)) {
      insertAfter = entry.route.key;
      continue;
    }
    const leaving: Entry = {...entry, active: false};
    const at =
      insertAfter === undefined
        ? 0
        : result.findIndex(e => e.route.key === insertAfter) + 1;
    result.splice(at, 0, leaving);
    insertAfter = entry.route.key;
  }
  return result;
}

/** Android's Material 3 medium collapsing bar, expanded (a large title). */
const ANDROID_LARGE_BAR_ESTIMATE = 112;

/**
 * A NATIVE BAR ESTIMATE until the host reports: iOS's navigation bar (large titles report their own height); elsewhere
 * Android's Material 3 small top app bar, or its medium collapsing bar expanded for a large title. Read at render time
 * (tests switch the platform).
 */
function barEstimate(options: StackOptions): number {
  if (isIOS()) {
    return 44;
  }
  return (options as RouterStackOptions).headerLargeTitleEnabled === true
    ? ANDROID_LARGE_BAR_ESTIMATE
    : 64;
}

export function StackHostView({
  views,
  store,
  render,
  state,
  descriptors,
  canPop,
  swipeEnabled,
  popToRootEnabled,
  isPrevented,
  ownerVersion,
  emit,
  dispatch,
  defaultChrome = false,
  optionsNow,
}: StackHostViewProps): React.JSX.Element {
  const {Host, Screen, HeaderSlot} = views;
  // The bar edge (chrome/barEdge): each native screen's onBarEdge maps onto its route's value on the native driver, through
  // a ref on the screen (React 19 passes it through the platform's StackScreen to the codegen view; a test double ignores
  // it); one stable callback per route.
  // JavaScript hears onBarEdge only until the first event (the binary emits it); the native mapping follows it after.
  const screenRefs = React.useRef(new Map<string, (node: unknown) => void>());
  const screenRef = (routeKey: string): ((node: unknown) => void) => {
    let ref = screenRefs.current.get(routeKey);
    if (ref === undefined) {
      ref = (node: unknown) => attachBarEdge(routeKey, node);
      screenRefs.current.set(routeKey, ref);
    }
    return ref;
  };
  // Screens whose drawn search field is being edited: their native bar hides (revision 7's searchActive).
  const searching = useSearchActiveRoutes(state.routes.map(route => route.key));
  // Screens whose drawn search row the native screen makes room for (revision 10's searchRowInset).
  const rowInsets = useSearchRowInsets(state.routes.map(route => route.key));
  const backEnabled = useBackEnabled(canPop);
  // The theme's icon set and stroke weight: Android's bar items draw a built-in glyph's scene at the theme's weight
  // (chrome/symbols.ts); an app-registered image rides as the theme's own mask.
  const icons = useAstryx().icons;
  const themeNative = useAstryxContextValue().inputs.theme.native;
  const iconWeight = themeNative?.iconWeight;
  // This binary's StackScreen revision: whether it builds the native search field (`usesNativeSearch`).
  const stackScreenRevision = useComponentRevision(STACK_SCREEN_NAME, {
    isEnabled: render === 'system',
  });
  const {locale} = useStrings();
  const {width, height} = useWindowDimensions();
  const colorScheme = useChromeColorScheme();
  // A screen's own `appearance`: its content draws in it and its options are resolved again in its theme
  // (screenAppearance.tsx); the outer theme's defaults, for the development check of plain colours.
  const outerStackOptions = useOuterStackOptions();
  // What a stack nested in each card tells of its own top screen's appearance (core/topScreenAppearance).
  const nestedAppearance = useTopAppearanceSlots();
  // The card the native host shows or is moving to (core/topScreenAppearance): its appearance is the one told above.
  const shownCard = useShownCard();
  const [insets, setInsets] = useState<Readonly<Record<string, Insets4>>>({});
  // Each screen's navigation-bar bottom in window coordinates (the host's `topBarBottom`; 0 / absent = none reported).
  const [barBottoms, setBarBottoms] = useState<
    Readonly<Record<string, number>>
  >({});
  // Each screen's reported width (it follows folds, rotation and sheet resizes): the content's frame width.
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});
  // Each screen's vertical bar edge (iOS 27.1; the host's `verticalBarEdge`, absent from an older binary = none).
  const [barEdges, setBarEdges] = useState<
    Readonly<Record<string, VerticalBarEdge>>
  >({});

  const cards: Entry[] = [];
  const currentModals: ModalEntry[] = [];
  for (const route of state.routes) {
    const descriptor = descriptors[route.key];
    if (!descriptor) {
      continue;
    }
    // A route pushed above a modal route is presented too (stacked over it), never as a card hidden under the sheet.
    if (isModalPresentation(descriptor.options) || currentModals.length > 0) {
      currentModals.push({route, descriptor, presented: true});
    } else {
      cards.push({route, descriptor, active: true});
    }
  }

  // Exiting cards and modals: derived from router state during render (the "previous props in state" pattern).
  const version = ownerVersion;
  const [track, setTrack] = useState<Track>({
    state: undefined,
    entries: cards,
    modals: currentModals,
    version,
  });
  let entries = track.entries;
  let modals = track.modals;
  // Each modal keeps the card that presented it (the top card when it first appeared): no re-parenting on a later popTo.
  const topCardKey = cards[cards.length - 1]?.route.key;
  for (const modal of currentModals) {
    modal.presenterKey =
      track.modals.find(previous => previous.route.key === modal.route.key)
        ?.presenterKey ?? topCardKey;
  }
  if (track.state !== state) {
    entries = mergeEntries(
      track.state === undefined ? [] : track.entries,
      cards,
    );
    modals = mergeModals(
      track.state === undefined ? [] : track.modals,
      currentModals,
    );
    setTrack({state, entries, modals, version});
  } else {
    // Same router state, new descriptors (options changed — `navigation.setOptions`, a new `options` prop): refresh the
    // current cards and modals so the host gets the new options now, not at the next navigation. Leaving entries keep
    // the descriptor they left with.
    const currentCards = new Map(cards.map(card => [card.route.key, card]));
    entries = entries.map(entry =>
      entry.active ? (currentCards.get(entry.route.key) ?? entry) : entry,
    );
    modals = modals.map(entry =>
      entry.presented
        ? (currentModals.find(
            current => current.route.key === entry.route.key,
          ) ?? entry)
        : entry,
    );
    // Write the refreshed descriptors back (once per store version), so a screen that leaves later leaves with its
    // latest options instead of reverting to the ones it had at the last navigation.
    if (track.version !== version) {
      setTrack({...track, entries, modals, version});
    }
  }

  // A screen that left takes its reported insets and bar bottom with it.
  const forget = (keys: ReadonlySet<string>) => {
    const without = <T,>(
      current: Readonly<Record<string, T>>,
    ): Readonly<Record<string, T>> =>
      Object.keys(current).some(key => keys.has(key))
        ? Object.fromEntries(
            Object.entries(current).filter(([key]) => !keys.has(key)),
          )
        : current;
    setInsets(without);
    setBarBottoms(without);
    setWidths(without);
    setBarEdges(without);
    keys.forEach(key => {
      forgetBarEdge(key);
      setSearchActive(key, false);
      setSearchRowInset(key, 0);
      screenRefs.current.delete(key);
    });
  };
  const dismissed = (routeKey: string) => {
    setTrack(current => ({
      ...current,
      entries: current.entries.filter(
        entry => entry.active || entry.route.key !== routeKey,
      ),
    }));
    forget(new Set([routeKey]));
  };
  const onNativePop = (
    event: NativeSyntheticEvent<{navigatorKey: string; keys: string[]}>,
  ) => {
    const keys = new Set(event.nativeEvent.keys);
    // UIKit already removed them: no exit to wait for.
    setTrack(current => ({
      ...current,
      entries: current.entries.filter(entry => !keys.has(entry.route.key)),
      modals: current.modals.filter(entry => !keys.has(entry.route.key)),
    }));
    forget(keys);
    dispatch(nativePop([...keys], state.key));
  };

  const activeCards = entries.filter(entry => entry.active);
  const top = activeCards.length - 1;
  // Modal routes render inside their presenting screen, as its last child: the stack host holds only screens, and a
  // stack inside a system tab must stay the tab screen's only child (the host adopts its navigation controller as
  // the tab's), so nothing may sit beside it. A modal whose presenter is gone renders after the host.
  const cardKeys = new Set(entries.map(entry => entry.route.key));
  const modalLayer = (forKey: string | undefined) => {
    const own = modals.filter(entry =>
      forKey === undefined
        ? entry.presenterKey === undefined || !cardKeys.has(entry.presenterKey)
        : entry.presenterKey === forKey,
    );
    if (own.length === 0) {
      return null;
    }
    return (
      <ModalRoutes
        entries={own}
        navigatorKey={state.key}
        isPrevented={isPrevented}
        dispatch={dispatch}
        onGone={routeKey =>
          setTrack(current => ({
            ...current,
            modals: current.modals.filter(
              entry => entry.presented || entry.route.key !== routeKey,
            ),
          }))
        }
      />
    );
  };
  // The one hidden rule (active cards only; modals and leaving screens never hidden). usePreventRemove needs no record
  // of it: a guard follows its screen's commits through insertion effects, which run under a hidden Activity too.
  const hidesInactive = hidesInactiveCards();
  // The appearance on screen, told to the navigator above (the tab bar follows it): the card the host shows or is moving
  // to (a leaving card until the pop's transition starts; the router's top until the host reports a transition); a stack
  // nested in that card tells the page that is really on screen, else the card's own.
  const shownKey = shownCard.resolve(activeCards[top]?.route.key, cardKeys);
  const shownEntry = entries.find(entry => entry.route.key === shownKey);
  const shownAppearance =
    shownEntry === undefined
      ? undefined
      : (nestedAppearance.appearanceOf(shownEntry.route.key) ??
        supportedScreenAppearance(cardOptions(shownEntry, optionsNow)));
  usePublishTopAppearance(shownAppearance);
  // Development: react-native-screens' item keys are ignored, said once per key (after commit, never during render).
  useLayoutEffect(() => {
    if (__DEV__) {
      for (const descriptor of Object.values(descriptors)) {
        warnRemovedItemKeys(descriptor.options);
      }
    }
  });

  return (
    <View style={styles.container}>
      <Host
        style={styles.container}
        navigatorKey={state.key}
        canPop={canPop}
        swipeEnabled={swipeEnabled}
        popToRootEnabled={popToRootEnabled}
        backEnabled={backEnabled}
        colorScheme={colorScheme}
        estimatedWidth={width}
        estimatedHeight={height}
        onWillShow={event => {
          shownCard.show(event.nativeEvent.routeKey);
          emit(event.nativeEvent.routeKey, 'transitionStart', {closing: false});
        }}
        onDidShow={event => {
          shownCard.show(event.nativeEvent.routeKey);
          emit(event.nativeEvent.routeKey, 'transitionEnd', {closing: false});
        }}
        onGestureCancel={event => {
          shownCard.show(event.nativeEvent.routeKey);
          emit(event.nativeEvent.routeKey, 'gestureCancel');
        }}
        onPopStart={event =>
          emit(event.nativeEvent.routeKey, 'popStart', {
            source: event.nativeEvent.source,
            routeKey: event.nativeEvent.routeKey,
          })
        }
        onNativePop={onNativePop}
        onScreenDismissed={event => dismissed(event.nativeEvent.routeKey)}
        onBackPrevented={event =>
          // A refused re-select pop-to-root goes through the veto as popToTop (the guard asks); a refused back as goBack.
          event.nativeEvent.source === 'reselect'
            ? dispatch({...StackActions.popToTop(), target: state.key})
            : dispatch({type: 'GO_BACK', source: event.nativeEvent.routeKey})
        }>
        {entries.map(entry => {
          const {route, descriptor, active} = entry;
          const options = cardOptions(entry, optionsNow);
          const activeIndex = activeCards.indexOf(entry);
          const hidden =
            hidesInactive && active && isInactive(activeIndex, top);
          // The insets guess until the host reports: content under a system bar adds the bar's estimate over the window
          // top; an opaque bar's content starts below the bar (top 0), as the host lays it out (extendsUnderBar).
          // Below an opaque bar the content's top is 0 and the bar's band (for the overlay root) is the same estimate.
          const seed =
            options.headerShown === false || render === 'drawn'
              ? undefined
              : extendsUnderBar(options)
                ? {extraTop: barEstimate(options)}
                : {top: 0, extraTop: barEstimate(options)};
          // The host's bar bottom in window coordinates, whenever it reports one: below an opaque bar the content's top inset
          // is 0 while the bar still covers the window, and inside a surface offset in the window (a namespaced runtime)
          // content-relative insets miss the offset; the window value is right in both.
          const reportedBarBottom = barBottoms[route.key] ?? 0;
          const topBarBottom =
            insets[route.key] !== undefined && reportedBarBottom > 0
              ? reportedBarBottom
              : undefined;
          // The header search: the native field (iOS, StackScreen revision 13) or the router's drawn row — the one switch.
          const nativeSearch = usesNativeSearch(
            options,
            render,
            stackScreenRevision,
          );
          // A large title that collapses into the bar row moves the bar's edge by 52 pt; one in the row (revision 17) does not.
          const collapses = largeTitleCollapses(
            options,
            render,
            state.routes[0]?.key === route.key,
            stackScreenRevision,
          );
          // The default drawn header (no `render` prop) draws the search itself; only an explicit drawn stack without a header shows none.
          if (
            __DEV__ &&
            render === 'drawn' &&
            !defaultChrome &&
            (options as RouterStackOptions).headerSearchBarOptions !==
              undefined &&
            options.header === undefined
          ) {
            warnDrawnSearchWithoutHeader(route.name);
          }
          return (
            <ScrollTargetId key={route.key} routeKey={route.key}>
              {scrollViewNativeID => (
                <ScreenAppearanceScope
                  appearance={supportedScreenAppearance(options)}
                  options={options}
                  resolve={theme =>
                    active || optionsNow === undefined
                      ? (descriptor.optionsIn?.(theme) ?? options)
                      : optionsNow(descriptor, theme)
                  }
                  outer={outerStackOptions}
                  routeName={route.name}>
                  {(shown, screenTheme) => {
                    // What the native screen and the content are given: the options resolved in the screen's appearance (as
                    // the navigator resolved them, and no `appearance` prop, where there is none or the binary lacks the feature).
                    // The native screen's style is the screen theme's chrome appearance (nativeScreenAppearance), and its
                    // native search field takes that theme's colours (searchFieldColors).
                    const nativeAppearance = nativeScreenAppearance(
                      screenAppearanceOf(shown),
                      screenTheme,
                    );
                    return (
                      <Screen
                        style={StyleSheet.absoluteFill}
                        routeKey={route.key}
                        active={active}
                        estimatedWidth={width}
                        estimatedHeight={height}
                        scrollViewNativeID={scrollViewNativeID}
                        {...{ref: screenRef(route.key)}}
                        {...toNativeScreenProps(
                          shown,
                          render,
                          icons,
                          iconWeight,
                          locale,
                          nativeSearch,
                          nativeSearch
                            ? searchFieldColors(screenTheme, themeNative)
                            : undefined,
                        )}
                        {...(nativeAppearance !== undefined
                          ? {appearance: nativeAppearance}
                          : null)}
                        {...(nativeSearch
                          ? {
                              onSearchChange: (
                                event: NativeSyntheticEvent<{text: string}>,
                              ) =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onChangeText?.(
                                  event.nativeEvent.text,
                                ),
                              onSearchFocus: () =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onFocus?.(),
                              onSearchBlur: () =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onBlur?.(),
                              onSearchCancel: () =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onCancelButtonPress?.(),
                              onSearchButtonPress: (
                                event: NativeSyntheticEvent<{text: string}>,
                              ) =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onSearchButtonPress?.(
                                  event.nativeEvent.text,
                                ),
                              onScopeChange: (
                                event: NativeSyntheticEvent<{index: number}>,
                              ) =>
                                (
                                  options as RouterStackOptions
                                ).headerSearchBarOptions?.onScopeChange?.(
                                  event.nativeEvent.index,
                                ),
                            }
                          : null)}
                        {...(searching.has(route.key)
                          ? {searchActive: true}
                          : null)}
                        {...((rowInsets.get(route.key) ?? 0) > 0
                          ? {searchRowInset: rowInsets.get(route.key) ?? 0}
                          : null)}
                        {...(rowInsets.has(route.key) &&
                        options.scrollEdgeEffects?.top === undefined
                          ? // Under bar and row, the soft edge native Settings shows (unless the screen chose its own top edge).
                            {
                              scrollEdgeEffects: {
                                ...options.scrollEdgeEffects,
                                top: 'soft' as const,
                              },
                            }
                          : null)}
                        {...(isBarEdgeDelivered(route.key)
                          ? null
                          : {
                              // Only a VALID edge places anything. The screen sends an edge only once its bar is measurable (never above the
                              // window's safe area), and 0 only for a hidden bar: a 0 is not a placement, and the handler stays attached.
                              onBarEdge: (
                                event: NativeSyntheticEvent<{
                                  barBottom: number;
                                }>,
                              ) => {
                                const barBottom = event.nativeEvent.barBottom;
                                if (barBottom > 0) {
                                  markBarEdgeDelivered(route.key, barBottom);
                                }
                              },
                            })}
                        onBarItemPress={event => {
                          const item = findItem(options, event.nativeEvent.id);
                          if (
                            item &&
                            item.type !== 'menu' &&
                            item.type !== 'spacing' &&
                            item.type !== 'status'
                          ) {
                            item.onPress?.();
                          }
                        }}
                        onMenuSelect={event =>
                          findMenu(
                            options,
                            event.nativeEvent.barItemId,
                          )?.onSelect?.(event.nativeEvent.menuItemId)
                        }
                        onScreenInsetsChange={(
                          event: NativeSyntheticEvent<ScreenInsetsEvent>,
                        ) => {
                          const next = event.nativeEvent.insets;
                          const barBottom = event.nativeEvent.topBarBottom ?? 0;
                          const reportedWidth = event.nativeEvent.width;
                          const barEdge: VerticalBarEdge =
                            event.nativeEvent.verticalBarEdge ?? 'none';
                          setWidths(current =>
                            current[route.key] === reportedWidth
                              ? current
                              : {...current, [route.key]: reportedWidth},
                          );
                          setBarEdges(current =>
                            current[route.key] === barEdge
                              ? current
                              : {...current, [route.key]: barEdge},
                          );
                          setBarBottoms(current =>
                            current[route.key] === barBottom
                              ? current
                              : {...current, [route.key]: barBottom},
                          );
                          setInsets(current => {
                            const was = current[route.key];
                            if (
                              was &&
                              was.top === next.top &&
                              was.right === next.right &&
                              was.bottom === next.bottom &&
                              was.left === next.left
                            ) {
                              return current;
                            }
                            return {...current, [route.key]: {...next}};
                          });
                        }}>
                        {render === 'system'
                          ? descriptor.withContexts(
                              <HeaderSlots slot={HeaderSlot} options={shown} />,
                            )
                          : null}
                        <Activity mode={hidden ? 'hidden' : 'visible'}>
                          <ScreenInsetsProvider
                            base={insets[route.key]}
                            extra={
                              insets[route.key] || !seed
                                ? undefined
                                : {top: seed.extraTop}
                            }
                            top={
                              insets[route.key] || !seed || !('top' in seed)
                                ? undefined
                                : seed.top
                            }
                            topBarBottom={topBarBottom}
                            paddedEdges={options.safeAreaEdges}
                            width={
                              insets[route.key] ? widths[route.key] : undefined
                            }
                            verticalBarEdge={barEdges[route.key]}
                            nativeBars
                            isFocused={active && activeIndex === top}>
                            {/* Where the screen's sticky section headers pin (chrome/stickyScroll): the native bar's edge, which a large title moves. */}
                            <ScreenStickyProvider
                              routeKey={route.key}
                              largeTravel={collapses ? LARGE_TITLE_TRAVEL : 0}>
                              <HeaderSearch
                                options={
                                  render === 'system' &&
                                  options.headerShown !== false &&
                                  !nativeSearch
                                    ? (options as RouterStackOptions)
                                        .headerSearchBarOptions
                                    : undefined
                                }
                                routeKey={route.key}
                                hasLargeTitle={collapses}
                                pageColor={
                                  StyleSheet.flatten(shown.contentStyle)
                                    ?.backgroundColor
                                }>
                                {/* Performance marks (core/performance): the content container's first layout ends the screen's first-content measure. */}
                                <View
                                  style={[styles.container, shown.contentStyle]}
                                  nativeID={LAUNCH_CONTENT_NATIVE_ID}
                                  onLayout={() =>
                                    screenContentLaidOut(store, route, 'stack')
                                  }>
                                  <TopScreenAppearanceContext.Provider
                                    value={nestedAppearance.publisherFor(
                                      route.key,
                                    )}>
                                    {/* An AppHeader in the screen's content becomes the screen's bar (stack/headerScreenBar). */}
                                    <HeaderScreenBarProvider
                                      render={render}
                                      setOptions={next =>
                                        descriptor.navigation.setOptions(
                                          next as never,
                                        )
                                      }>
                                      {descriptor.render()}
                                    </HeaderScreenBarProvider>
                                  </TopScreenAppearanceContext.Provider>
                                </View>
                              </HeaderSearch>
                            </ScreenStickyProvider>
                            {render === 'drawn' &&
                            options.headerShown !== false &&
                            (options.header || defaultChrome)
                              ? descriptor.withContexts(
                                  <DrawnHeader
                                    options={shown}
                                    route={route}
                                    canGoBack={activeIndex > 0}
                                    goBack={() =>
                                      dispatch({
                                        type: 'GO_BACK',
                                        source: route.key,
                                      })
                                    }
                                    previousTitle={
                                      activeCards[activeIndex - 1]?.descriptor
                                        .options.title
                                    }
                                  />,
                                )
                              : null}
                          </ScreenInsetsProvider>
                        </Activity>
                        {/* A presented route does not change what the tab bar sits under: nothing in it tells the navigator above. */}
                        <TopScreenAppearanceContext.Provider value={null}>
                          {modalLayer(route.key)}
                        </TopScreenAppearanceContext.Provider>
                      </Screen>
                    );
                  }}
                </ScreenAppearanceScope>
              )}
            </ScrollTargetId>
          );
        })}
      </Host>
      <TopScreenAppearanceContext.Provider value={null}>
        {modalLayer(undefined)}
      </TopScreenAppearanceContext.Provider>
    </View>
  );
}

const warnedSlots = new Set<string>();

/**
 * `headerTitle` / `headerLeft` / `headerRight` React subtrees in the native bar's slots: absolutely positioned with no
 * size of their own, so each slot is its content's size (fit-content), the size the bar shows it at. A binary that does
 * not host slots (before AstryxHeaderSlot revision 2) gets none, and development says so once per option (never
 * silently).
 */
function HeaderSlots({
  slot: Slot,
  options,
}: {
  slot: StackHostViews['HeaderSlot'];
  options: StackOptions;
}) {
  const wanted: Array<
    ['title' | 'left' | 'right', (() => React.ReactNode) | undefined, string]
  > = [
    [
      'title',
      typeof options.headerTitle === 'function'
        ? options.headerTitle
        : undefined,
      'headerTitle',
    ],
    ['left', options.headerLeft, 'headerLeft'],
    ['right', options.headerRight, 'headerRight'],
  ];
  if (!Slot) {
    for (const [, render, name] of wanted) {
      if (render && __DEV__ && !warnedSlots.has(name)) {
        warnedSlots.add(name);
        console.warn(
          `Navigation: this build's native bar does not host ${name} views yet; it is not shown. Use ${name === 'headerTitle' ? 'a string title or headerTitleMenu' : name === 'headerLeft' ? 'headerLeftItems' : 'headerRightItems'} (data items), or render="drawn".`,
        );
      }
    }
    return null;
  }
  return (
    <>
      {wanted.map(([slot, render]) =>
        render ? (
          <Slot key={slot} slot={slot} style={styles.slot}>
            {render()}
          </Slot>
        ) : null,
      )}
    </>
  );
}

function DrawnHeader({
  options,
  route,
  canGoBack,
  goBack,
  previousTitle,
}: {
  options: StackOptions;
  route: Route;
  canGoBack: boolean;
  goBack: () => void;
  previousTitle: string | undefined;
}) {
  // The slot sits at the screen's top, so the header's bottom is its height: the slot's own layout, or what a
  // screen-placed library AppHeader reports (it lays out absolutely, so the slot measures 0). The screen's inset counts
  // what lies below the screen's base top (the safe area the header pads is already in it).
  const [laidOut, setLaidOut] = useState(0);
  const [reported, setReported] = useState(0);
  const baseTop = useScreenBaseInsets().top;
  useReportChromeInset(
    'top',
    Math.max(0, Math.max(laidOut, reported) - baseTop),
  );
  return (
    <HeaderHeightReportContext.Provider value={setReported}>
      <View
        style={styles.header}
        onLayout={event => setLaidOut(event.nativeEvent.layout.height)}>
        {(options.header ?? renderDefaultDrawnHeader)({
          route,
          options,
          back: canGoBack ? {title: previousTitle} : undefined,
          navigation: {goBack},
        })}
      </View>
    </HeaderHeightReportContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  header: {position: 'absolute', top: 0, left: 0, right: 0},
  slot: {position: 'absolute', top: 0, left: 0},
});
