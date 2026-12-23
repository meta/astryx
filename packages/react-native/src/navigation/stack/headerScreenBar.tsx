// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/navigation/stack/headerScreenBar.tsx
 * @input A stack screen's render mode and navigation; the AppHeader a screen renders in its content (HeaderScreenContext:
 *   it declares a store of its newest props and whether the stack's bar or the header itself draws)
 * @output The screen's options: under `render="system"` the platform's bar from the header's title, subtitle, large
 *   title, title menu, bar items (its IconButton / Button / ButtonGroup / DropdownMenu content), hosted views and search
 *   field; under `render="drawn"` a `header` that draws that same AppHeader in the stack's header slot with Back; for a
 *   header that draws in place (floating, or `render="drawn"` over platform bars) the title alone and the platform's bar
 *   hidden. Back's words are the previous screen's title, so the previous screen's AppHeader title names it.
 * @position Between the library's AppHeader and the stack's options: the screen's options stay the shorthand;
 *   an AppHeader in the screen sets the keys it decides (the ones it drops go back to the screen's own).
 */
import React, {useMemo, useRef, useSyncExternalStore} from 'react';
import type {BarButtonItem} from '../../BarButton/internal/props';
import {headerLeadingItems} from '../../AppHeader/AppHeader';
import {
  HeaderScreenContext,
  HeaderSlotContext,
  resolvedHeaderRenderer,
  type HeaderScreenBar,
  type HeaderStore,
  type ResolvedHeaderProps,
} from '../../AppHeader/internal/screenBar';
import {useStrings} from '../../i18n/strings';
import {requiredPress} from '../../internal/pressProps';
import {systemBarItem, systemBarMenu} from '../../platform/chromeConfig';
import {useChromeScroll} from '../../platform/chromeScroll';
import type {
  BarItem,
  HeaderProps,
  NavigationMenu,
  SearchBarOptions,
} from './options';
import type {RouterStackOptions} from './options';

type Side = 'leading' | 'trailing';

/** The item a press reaches: the header's newest item at that side and place (presses never run a stale closure). */
function latestItem(
  store: HeaderStore,
  side: Side,
  index: number,
): BarButtonItem | undefined {
  return store.get()[side]?.[index];
}

/** A side's items as the platform's bar items, each press and menu forwarding to the header's newest props. */
function systemItems(store: HeaderStore, side: Side): BarItem[] | undefined {
  const items = store.get()[side];
  if (items === undefined) {
    return undefined;
  }
  return items.map((item, index) => {
    const system = systemBarItem(item) as unknown as BarItem & {
      onPress?: () => void;
      menu?: NavigationMenu;
    };
    if (system.type === 'menu' && system.menu !== undefined) {
      return {
        ...system,
        menu: {
          ...system.menu,
          onSelect: (id: string) => {
            const now = latestItem(store, side, index);
            if (now !== undefined && now.type === 'menu') {
              systemBarMenu(now.menu, now.menuTitle).onSelect?.(id);
            }
          },
        },
      } as BarItem;
    }
    if (system.type === 'spacing') {
      return system;
    }
    return {
      ...system,
      onPress: () => {
        const now = latestItem(store, side, index);
        if (now !== undefined && now.type !== 'menu' && now.type !== 'spacer') {
          requiredPress(now)();
        }
      },
    } as BarItem;
  });
}

/** The header's hosted views in the platform's bar slot (the newest ones). */
function SlotViews({
  store,
  side,
}: {
  store: HeaderStore;
  side: 'leadingViews' | 'trailingViews';
}): React.JSX.Element {
  const resolved = useSyncExternalStore(store.subscribe, store.get, store.get);
  return <>{resolved[side] ?? null}</>;
}

/** The search field as the platform's bar search options, every callback forwarding to the header's newest search. */
function systemSearch(store: HeaderStore): SearchBarOptions | undefined {
  const search = store.get().search;
  if (search === undefined) {
    return undefined;
  }
  const now = () => store.get().search;
  return {
    placeholder: search.placeholder,
    ...(search.value !== undefined ? {text: search.value} : null),
    ...(search.autoCapitalize !== undefined
      ? {autoCapitalize: search.autoCapitalize}
      : null),
    ...(search.cancelLabel !== undefined
      ? {cancelButtonText: search.cancelLabel}
      : null),
    ...(search.hasAutoFocus === true ? {autoFocus: true} : null),
    // The header's search collapses into the bar's circle unless told to stay (UISearchController's hidesSearchBarWhenScrolling).
    hideWhenScrolling: search.hidesWhenScrolling !== false,
    ...(search.obscuresBackground !== undefined
      ? {obscureBackground: search.obscuresBackground}
      : null),
    onChangeText: (text: string) => now()?.onChange?.(text),
    onFocus: () => now()?.onFocus?.(),
    onBlur: () => now()?.onBlur?.(),
    // Cancel ends the search as the drawn header's does: the query clears, then the owner hears the cancel.
    onCancelButtonPress: () => {
      const field = now();
      if (field?.value !== undefined && field.value !== '') {
        field.onChange?.('');
      }
      field?.onCancel?.();
    },
    onSearchButtonPress: (text: string) => now()?.onSubmit?.(text),
  };
}

/** The title menu as the platform's menu, its choice forwarding to the header's newest rows. */
function systemTitleMenu(store: HeaderStore): NavigationMenu | undefined {
  const {titleMenu, titleMenuTitle} = store.get();
  if (titleMenu === undefined || titleMenu.length === 0) {
    return undefined;
  }
  const menu = systemBarMenu(titleMenu, titleMenuTitle);
  return {
    ...(menu as unknown as NavigationMenu),
    onSelect: (id: string) => {
      const latest = store.get();
      if (latest.titleMenu !== undefined) {
        systemBarMenu(latest.titleMenu, latest.titleMenuTitle).onSelect?.(id);
      }
    },
  };
}

/** The header drawn in a drawn stack's header slot: the newest props, Back first (named by the previous screen's title). */
function SlotHeader({
  store,
  route,
  back,
  navigation,
}: {store: HeaderStore} & HeaderProps): React.JSX.Element {
  const resolved = useSyncExternalStore(store.subscribe, store.get, store.get);
  const strings = useStrings();
  const scroll = useChromeScroll({key: route.key});
  const leading =
    resolved.variant === 'floating'
      ? resolved.leading
      : headerLeadingItems(
          back,
          () => navigation.goBack(),
          strings.back,
          [],
          resolved.leading ?? [],
        );
  return (
    <HeaderSlotContext.Provider value>
      {resolvedHeaderRenderer.render?.({
        ...resolved,
        ...(leading !== undefined ? {leading} : null),
        ...(resolved.scrollSource === undefined &&
        resolved.scrollY === undefined
          ? {scrollSource: scroll}
          : null),
      }) ?? null}
    </HeaderSlotContext.Provider>
  );
}

const slotRenderers = new WeakMap<
  HeaderStore,
  (props: HeaderProps) => React.ReactNode
>();
/** One `header` render function per store, so the screen's options keep the same function while the header lives. */
function slotRenderer(
  store: HeaderStore,
): (props: HeaderProps) => React.ReactNode {
  let render = slotRenderers.get(store);
  if (render === undefined) {
    render = props => <SlotHeader store={store} {...props} />;
    slotRenderers.set(store, render);
  }
  return render;
}

const viewRenderers = new WeakMap<
  HeaderStore,
  {left: () => React.ReactNode; right: () => React.ReactNode}
>();
function viewRenderer(store: HeaderStore): {
  left: () => React.ReactNode;
  right: () => React.ReactNode;
} {
  let render = viewRenderers.get(store);
  if (render === undefined) {
    render = {
      left: () => <SlotViews store={store} side="leadingViews" />,
      right: () => <SlotViews store={store} side="trailingViews" />,
    };
    viewRenderers.set(store, render);
  }
  return render;
}

/** The options a header declares for its screen (pure but for its store's newest props). */
export function headerScreenOptions(
  store: HeaderStore,
  mode: 'bar' | 'inPlace',
  render: 'system' | 'drawn',
): Partial<RouterStackOptions> {
  const resolved: ResolvedHeaderProps = store.get();
  // A header drawn over the screen: the platform's bar is hidden; the title still names the next screen's Back.
  if (mode === 'inPlace') {
    return {title: resolved.title, headerShown: false};
  }
  if (render === 'drawn') {
    return {
      title: resolved.title,
      headerShown: true,
      header: slotRenderer(store),
    };
  }
  const options: Partial<RouterStackOptions> = {
    title: resolved.title,
    headerShown: true,
  };
  if (resolved.subtitle !== undefined) {
    options.headerSubtitle = resolved.subtitle;
  }
  const left = systemItems(store, 'leading');
  const right = systemItems(store, 'trailing');
  if (left !== undefined) {
    options.headerLeftItems = left;
  }
  if (right !== undefined) {
    options.headerRightItems = right;
  }
  const views = viewRenderer(store);
  if (resolved.leadingViews !== undefined && resolved.leadingViews.length > 0) {
    options.headerLeft = views.left;
  }
  if (
    resolved.trailingViews !== undefined &&
    resolved.trailingViews.length > 0
  ) {
    options.headerRight = views.right;
  }
  const menu = systemTitleMenu(store);
  if (menu !== undefined) {
    options.headerTitleMenu = menu;
  }
  const search = systemSearch(store);
  if (search !== undefined) {
    options.headerSearchBarOptions = search;
  }
  if (resolved.scrollEdge === 'hard') {
    options.headerShadowVisible = true;
  }
  return options;
}

/** What decides whether the options must be set again: their data (functions and React elements by kind only). */
function optionsKey(options: Partial<RouterStackOptions>): string {
  return JSON.stringify(options, (_key, value: unknown) =>
    typeof value === 'function'
      ? '[fn]'
      : React.isValidElement(value)
        ? '[element]'
        : value,
  );
}

/**
 * Around a stack screen's content: lets an AppHeader there declare itself the screen's bar. The options are set again only
 * when what the header declares changes (its callbacks forward to its newest props); keys it no longer declares go back
 * to the screen's own options.
 */
export function HeaderScreenBarProvider({
  render,
  setOptions,
  children,
}: {
  render: 'system' | 'drawn';
  setOptions: (options: Partial<RouterStackOptions>) => void;
  children: React.ReactNode;
}): React.JSX.Element {
  const declared = useRef<Set<string>>(new Set());
  const lastKey = useRef<string | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const latestSet = useRef(setOptions);
  latestSet.current = setOptions;
  const value = useMemo<HeaderScreenBar>(
    () => ({
      render,
      declare(store, mode) {
        unsubscribe.current?.();
        unsubscribe.current = null;
        const apply = (options: Partial<RouterStackOptions>) => {
          const key = optionsKey(options);
          if (key === lastKey.current) {
            return;
          }
          lastKey.current = key;
          const now: Record<string, unknown> = {...options};
          for (const name of declared.current) {
            if (!(name in now)) {
              now[name] = undefined;
            }
          }
          declared.current = new Set(Object.keys(options));
          latestSet.current(now as Partial<RouterStackOptions>);
        };
        if (store === null) {
          if (declared.current.size > 0) {
            apply({});
          }
          lastKey.current = null;
          return;
        }
        apply(headerScreenOptions(store, mode, render));
        unsubscribe.current = store.subscribe(() =>
          apply(headerScreenOptions(store, mode, render)),
        );
      },
    }),
    [render],
  );
  return (
    <HeaderScreenContext.Provider value={value}>
      {children}
    </HeaderScreenContext.Provider>
  );
}
