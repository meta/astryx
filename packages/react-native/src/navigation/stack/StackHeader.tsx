// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/navigation/stack/StackHeader.tsx
 * @input A screen's composed header: `StackHeader` with its slots holding `StackHeaderTitle`, `StackHeaderLargeTitle`,
 *   `StackHeaderButton` and `StackHeaderSearch` parts
 * @output The screen's stack options (title, large title and its layout, bar items, the search field), set on its
 *   navigator; renders nothing in the content
 * @position Header composition for the native stack (Astryx: composition over configuration; slots take complete
 *   parts, as TopNav's `heading` / `startContent` / `endContent`). Which part sits in which slot decides the layout:
 *   a large title in the bar row (`heading`) sits beside the row's buttons and does not collapse; a large title under
 *   the row (`title`) collapses into it on scroll; a small title (`StackHeaderTitle`) has no large title; the search
 *   field under the title (`search`) or in the bar (`endContent`). The native bar draws the parts (UINavigationItem on
 *   iOS), so a part is a declaration read by `StackHeader`, not a view.
 */
import React, {useLayoutEffect, useRef} from 'react';
import {astryxPartOf, checkSlotChildren} from '../../internal/composition';
import {useOptionalNavigation} from '../core/hooks';
import type {
  BarItem,
  BarItemNaming,
  SearchBarOptions,
  StackHeaderInternalOptions,
  StackOptions,
} from './options';

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export interface StackHeaderTitleProps {
  title: string;
}
/**
 * A button names itself: a label, or an icon with an accessibility label (the router's BarItemNaming).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export type StackHeaderButtonProps = BarItemNaming & {
  id?: string;
  accessibilityHint?: string;
  variant?: 'plain' | 'prominent';
  badge?: string | number;
  disabled?: boolean;
  /** The press (either name; `onClick` wins when both are given). */
  onClick?: () => void;
  onPress?: () => void;
};
/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export type StackHeaderSearchProps = Omit<SearchBarOptions, 'placement'>;

const part = <P,>(
  name: string,
): ((props: P) => null) & {astryxPart: string} => {
  const Part = ((_props: P) => null) as ((props: P) => null) & {
    astryxPart: string;
    displayName?: string;
  };
  Part.astryxPart = name;
  Part.displayName = name;
  return Part;
};

/**
 * A small title in the bar row (no large title).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const StackHeaderTitle = part<StackHeaderTitleProps>('StackHeaderTitle');
/**
 * A large title: in the bar row when it is the header's `heading`, under the row (collapsing) when it is its `title`.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const StackHeaderLargeTitle = part<StackHeaderTitleProps>(
  'StackHeaderLargeTitle',
);
/**
 * A button in the bar row (`startContent` / `endContent`).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const StackHeaderButton =
  part<StackHeaderButtonProps>('StackHeaderButton');
/**
 * The search field: under the title in the header's `search` slot, in the bar row in `endContent`.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export const StackHeaderSearch =
  part<StackHeaderSearchProps>('StackHeaderSearch');

/** @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release. */
export interface StackHeaderProps {
  /** The bar row's title: `StackHeaderTitle` (small) or `StackHeaderLargeTitle` (large, in the row beside the buttons). */
  heading?: React.ReactElement;
  /** Under the bar row: a `StackHeaderLargeTitle` that collapses into the row on scroll. */
  title?: React.ReactElement;
  /** The bar row's leading buttons. */
  startContent?: React.ReactNode;
  /** The bar row's trailing buttons; a `StackHeaderSearch` here sits in the bar. */
  endContent?: React.ReactNode;
  /** Under the title: a `StackHeaderSearch`. */
  search?: React.ReactElement;
}

function elements(node: React.ReactNode): React.ReactElement[] {
  const out: React.ReactElement[] = [];
  React.Children.forEach(node, child => {
    if (!React.isValidElement(child)) {
      return;
    }
    if (child.type === React.Fragment) {
      out.push(
        ...elements((child.props as {children?: React.ReactNode}).children),
      );
    } else {
      out.push(child);
    }
  });
  return out;
}

function barItems(node: React.ReactNode): BarItem[] {
  return elements(node)
    .filter(element => astryxPartOf(element) === 'StackHeaderButton')
    .map(element => {
      const {onClick, onPress, ...rest} =
        element.props as StackHeaderButtonProps;
      const press = onClick ?? onPress;
      return (press ? {...rest, onPress: press} : rest) as BarItem;
    });
}

/**
 * The stack options a composed header declares (only the keys it decides; the rest stay the screen's).
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function stackHeaderOptions({
  heading,
  title,
  startContent,
  endContent,
  search,
}: StackHeaderProps): Partial<StackOptions & StackHeaderInternalOptions> {
  const options: Partial<StackOptions & StackHeaderInternalOptions> = {};
  const below =
    title !== undefined && astryxPartOf(title) === 'StackHeaderLargeTitle'
      ? title
      : undefined;
  const row = heading !== undefined ? astryxPartOf(heading) : undefined;
  if (below) {
    options.title = (below.props as StackHeaderTitleProps).title;
    options.headerLargeTitleEnabled = true;
    options.headerLargeTitleInRow = false;
  } else if (heading && row === 'StackHeaderLargeTitle') {
    options.title = (heading.props as StackHeaderTitleProps).title;
    options.headerLargeTitleEnabled = true;
    options.headerLargeTitleInRow = true;
  } else if (heading && row === 'StackHeaderTitle') {
    options.title = (heading.props as StackHeaderTitleProps).title;
    options.headerLargeTitleEnabled = false;
    options.headerLargeTitleInRow = false;
  }
  // A slot left out leaves the screen's own items (its options, a navigator wrapper) alone.
  if (startContent !== undefined) {
    options.headerLeftItems = barItems(startContent);
  }
  if (endContent !== undefined) {
    options.headerRightItems = barItems(endContent);
  }
  const inBar = elements(endContent).find(
    element => astryxPartOf(element) === 'StackHeaderSearch',
  );
  const field =
    search !== undefined && astryxPartOf(search) === 'StackHeaderSearch'
      ? search
      : inBar;
  if (field) {
    options.headerSearchBarOptions = {
      ...(field.props as StackHeaderSearchProps),
      placement: field === inBar ? 'integrated' : 'stacked',
    };
  }
  return options;
}

/** StackHeader reads its parts' props without rendering them, so a wrapper component's parts never arrive. */
const STATIC_SLOT = {wrappers: 'reject'} as const;

/**
 * The screen's header, composed from parts. Renders nothing in the content; sets its navigator's options for this
 * screen whenever the parts change.
 * @experimental In `./unstable/navigation` until the web's `NavigationStack` leaves Lab; may change in any release.
 */
export function StackHeader(props: StackHeaderProps): null {
  const navigation = useOptionalNavigation();
  if (__DEV__) {
    checkSlotChildren(
      'StackHeader',
      'heading',
      props.heading,
      ['StackHeaderTitle', 'StackHeaderLargeTitle'],
      STATIC_SLOT,
    );
    checkSlotChildren(
      'StackHeader',
      'title',
      props.title,
      ['StackHeaderLargeTitle'],
      STATIC_SLOT,
    );
    checkSlotChildren(
      'StackHeader',
      'startContent',
      props.startContent,
      ['StackHeaderButton'],
      STATIC_SLOT,
    );
    checkSlotChildren(
      'StackHeader',
      'endContent',
      props.endContent,
      ['StackHeaderButton', 'StackHeaderSearch'],
      STATIC_SLOT,
    );
    checkSlotChildren(
      'StackHeader',
      'search',
      props.search,
      ['StackHeaderSearch'],
      STATIC_SLOT,
    );
  }
  const options = stackHeaderOptions(props);
  // Set again only when what the parts declare changes (callbacks aside): a part's callbacks go through `latest`, so a
  // screen that re-renders with new closures does not set its options on every render.
  const latest = useRef(options);
  latest.current = options;
  const declared = useRef<Set<string>>(new Set());
  const key = JSON.stringify(options);
  useLayoutEffect(() => {
    // A part dropped since the last render (setOptions merges): its keys are sent as undefined so it leaves the bar.
    const now = withLatestCallbacks(latest) as Record<string, unknown>;
    for (const name of declared.current) {
      if (!(name in now)) {
        now[name] = undefined;
      }
    }
    declared.current = new Set(Object.keys(latest.current));
    navigation?.setOptions(now as never);
  }, [navigation, key]);
  useLayoutEffect(
    () => () => {
      // Unmounted: every key the header declared goes back to the screen's own options.
      const cleared: Record<string, undefined> = {};
      for (const name of declared.current) {
        cleared[name] = undefined;
      }
      if (Object.keys(cleared).length > 0) {
        navigation?.setOptions(cleared as never);
      }
    },
    [navigation],
  );
  return null;
}

/** The options with each callback forwarding to the newest render's (bar items by side and position; search by name). */
function withLatestCallbacks(
  latest: React.MutableRefObject<
    Partial<StackOptions & StackHeaderInternalOptions>
  >,
): Partial<StackOptions & StackHeaderInternalOptions> {
  const now = latest.current;
  const items = (side: 'headerLeftItems' | 'headerRightItems') =>
    now[side]?.map((item, index) =>
      'onPress' in item && typeof item.onPress === 'function'
        ? {
            ...item,
            onPress: () =>
              (
                latest.current[side]?.[index] as
                  {onPress?: () => void} | undefined
              )?.onPress?.(),
          }
        : item,
    );
  const search = now.headerSearchBarOptions;
  const forwarded = search
    ? (Object.fromEntries(
        Object.entries(search).map(([name, value]) =>
          typeof value === 'function'
            ? [
                name,
                (...args: unknown[]) =>
                  (
                    (
                      latest.current.headerSearchBarOptions as
                        Record<string, unknown> | undefined
                    )?.[name] as ((...a: unknown[]) => unknown) | undefined
                  )?.(...args),
              ]
            : [name, value],
        ),
      ) as SearchBarOptions)
    : undefined;
  return {
    ...now,
    ...('headerLeftItems' in now
      ? {headerLeftItems: items('headerLeftItems') ?? []}
      : null),
    ...('headerRightItems' in now
      ? {headerRightItems: items('headerRightItems') ?? []}
      : null),
    ...(forwarded ? {headerSearchBarOptions: forwarded} : null),
  };
}
StackHeader.astryxPart = 'StackHeader';
