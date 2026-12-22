// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppHeader/internal/screenBar.ts
 * @input A stack screen's bar registration (the router provides it around each screen's content) and whether an AppHeader
 *   renders inside a stack's header slot
 * @output The contexts an AppHeader reads to become its screen's bar instead of drawing in place, and the resolved props it
 *   hands the router (the router turns them into the platform's bar or the drawn bar)
 * @position Keeps the library root router-free: the router imports these, AppHeader never imports the router.
 */
import React from 'react';
import type {Animated} from 'react-native';
import type {BarButtonItem} from '../../BarButton/internal/props';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import type {ChromeScroll} from '../../platform/chromeScroll';
import type {RNBaseProps} from '../../contract/base';
import type {AppHeaderCoreProps} from '../AppHeader.contract';
import type {HeaderSearchData as HeaderSearch} from './search';

/**
 * An AppHeader's props once read (the shape the drawn variants take): the variant settled (`large`, `inline`, `floating`),
 * the content read into bar items plus the views the bar hosts, the search and title menu as descriptions.
 */
export type ResolvedHeaderProps = Omit<
  AppHeaderCoreProps & RNBaseProps,
  | 'variant'
  | 'titleDisplayMode'
  | 'startContent'
  | 'endContent'
  | 'controls'
  | 'searchEndContent'
  | 'search'
  | 'titleMenu'
  | 'collapseWith'
  | 'render'
  | 'leading'
  | 'trailing'
  | 'scrollSource'
  | 'scrollY'
  | 'mark'
  | 'titleMenuTitle'
  | 'collapsedTitleMenu'
> & {
  variant: 'large' | 'inline' | 'floating';
  leading?: BarButtonItem[];
  trailing?: BarButtonItem[];
  /** The buttons beside the search field (`searchEndContent`, or `controls`). */
  controls?: BarButtonItem[];
  /**
   * `v2`: the content-props header's motion (the field keeps its capsule; the buttons that take its place join the bar's
   * trailing glass at the collapse crossing, timed). Absent: the data props' scroll-linked collapse.
   */
  motion?: 'v2';
  /** Elements in the start content that are not bar buttons (hosted in the bar after the leading items). */
  leadingViews?: React.ReactElement[];
  /** Elements in the end content that are not bar buttons (hosted in the bar after the trailing items). */
  trailingViews?: React.ReactElement[];
  search?: HeaderSearch;
  /** Floating: the app's search field element, drawn editable in the controls row (`search` then names its collapsed circle). */
  searchElement?: React.ReactElement;
  titleMenu?: DropdownMenuOption[];
  scrollSource?: ChromeScroll;
  scrollY?: Animated.Value;
  /** The app's mark (floating: the top row's leading end). */
  mark?: React.ReactNode;
  titleMenuTitle?: string;
  /** Floating: items the title menu gains once collapsed. */
  collapsedTitleMenu?: DropdownMenuOption[];
};

/** What a stack screen offers an AppHeader in its content: the stack's render mode and where to declare the bar. */
export interface HeaderScreenBar {
  /** The stack's render mode: the platform's bar (`system`) or the drawn one (`drawn`). */
  readonly render: 'system' | 'drawn';
  /**
   * Declares the screen's bar from a header (or null when the header leaves). `store` holds the header's newest props;
   * `mode` says how it draws: `bar` (the stack's own bar draws it) or `inPlace` (the header draws over the screen and the
   * platform's bar is hidden).
   */
  declare(store: HeaderStore | null, mode: 'bar' | 'inPlace'): void;
}

/** A header's newest resolved props, for the router's bar (it re-reads them on each change). */
export interface HeaderStore {
  get(): ResolvedHeaderProps;
  subscribe(listener: () => void): () => void;
}

/** A stack screen's bar registration (the router's, around the screen's content); null outside a stack screen. */
export const HeaderScreenContext = React.createContext<HeaderScreenBar | null>(
  null,
);

/** Where a header draws by default when it does not say: `inline` in a sheet or a layer (it is the sheet's top). */
export const HeaderPlacementContext = React.createContext<
  'screen' | 'inline' | undefined
>(undefined);

/** True inside a stack's header slot (the header drawn there is the bar itself, never a registration). */
export const HeaderSlotContext = React.createContext(false);

/** A store of one value that tells its subscribers when it changes. */
export function createHeaderStore(
  initial: ResolvedHeaderProps,
): HeaderStore & {set(next: ResolvedHeaderProps): void} {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next) {
      if (next === current) {
        return;
      }
      current = next;
      for (const listener of [...listeners]) {
        listener();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Draws a header from its resolved props (AppHeader sets it; the stack's header slot calls it). */
export const resolvedHeaderRenderer: {
  render?: (props: ResolvedHeaderProps) => React.JSX.Element;
} = {};
