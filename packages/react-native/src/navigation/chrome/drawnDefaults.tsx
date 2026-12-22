// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn default chrome: what a stack or tabs navigator with no `render` prop draws when the app supplies no chrome
 * of its own (no screen `header`, no navigator `tabBar`). The library's `AppHeader.ForNavigation` and
 * `TabBar.ForNavigation` draw the route options: title, subtitle, large or inline title, bar items and menus, the title
 * menu, search, Back; tab labels, glyphs, badges, test ids, minimize and the bottom accessory. The bar colours are read
 * too: `headerTintColor` tints the bar items, `headerShadowVisible` draws the bar's divider, `tabBarActiveTintColor` /
 * `tabBarInactiveTintColor` tint the tabs. Options the drawn chrome cannot honour are listed in `DRAWN_UNSUPPORTED_*`
 * and development warns once per option when a screen sets one (never silently), except where the value is the
 * library's own default (`useNavigationOptions()`, `stackOptions`, `tabOptions`): the drawn chrome draws those from the
 * same theme itself. The README's render table lists both. `render="system"` stays the explicit opt-in to the native
 * bars.
 *
 * One rule for the options in both render modes: a plain value is the app's and is kept as given; the library's own
 * defaults are read in the theme the bar draws in. A drawn bar under a top screen with its own `appearance` draws in
 * that screen's theme and is given the options resolved in it (the theme options of `useNavigationOptions()`, their
 * `.with(…)` copies and options given as a function of the theme are read again there), so the library's defaults it
 * gets are that theme's, and it draws its own ink for them (the Back chevron and the tab tints follow the screen). A
 * plain colour is never compared with another mode's defaults: a system bar keeps it and so does a drawn bar.
 */
import React, {useEffect, useMemo, useState} from 'react';
import type {BarButtonItem} from '../../BarButton/internal/props';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import {AppHeaderForNavigation} from '../../AppHeader/AppHeader';
import type {AppHeaderInternalProps as LibraryHeaderProps} from '../../AppHeader/internal/dataProps';
import {useStrings} from '../../i18n/strings';
import {isBuiltinIconName} from '../../icons/registry';
import {BarTintContext, TabTintContext} from '../../internal/barTint';
import type {TabTint} from '../../internal/barTint';
import type {IconName} from '../../icons/registry';
import {defineChrome} from '../../platform/chromeConfig';
import type {ResolvedChromeConfig} from '../../platform/chromeConfig';
import {TabBarForNavigation} from '../../TabBar/TabBar';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import type {
  ChromeRoute,
  TabBarNavigatorProps,
  TabBarRouteSpec,
} from '../../TabBar/TabBar';
import type {
  BarItem,
  HeaderProps,
  NavigationIcon,
  NavigationMenu,
  StackOptions,
} from '../stack/options';
import type {TabBarProps} from '../tabs/TabsView';
import {DrawnTabAccessory} from '../tabs/DrawnTabAccessory';
import type {TabsOptions} from '../tabs/options';
import {stackOptions, tabOptions} from './options';
import type {LargeTitleType} from './options';
import {glyphOfSymbol} from './symbols';
import type {RouterStackOptions} from '../stack/options';
import type {AppHeaderProps} from '../../AppHeader/AppHeader';

/** The chrome the drawn defaults use: the library's defaults (large title, soft scroll edge, pill tab bar). */
export const DEFAULT_DRAWN_CHROME: ResolvedChromeConfig = defineChrome({
  render: 'drawn',
});

/**
 * Stack options the drawn default header does not draw (the native bar's styling, toolbar and React bar views). The
 * library's own defaults for the styling keys (`stackOptions`) pass silently: the drawn header draws the same theme.
 */
export const DRAWN_UNSUPPORTED_STACK_OPTIONS = [
  'headerLargeSubtitle',
  'headerTitleStyle',
  'headerLargeTitleStyle',
  'headerStyle',
  'headerTransparent',
  'headerBackTitle',
  'headerBackButtonMenuEnabled',
  'headerLeft',
  'headerRight',
  'toolbarItems',
  'toolbarShown',
  'toolbarHidesOnScroll',
  'hidesTabBarWhenPushed',
  'scrollEdgeEffects',
  'backPreview',
] as const satisfies ReadonlyArray<keyof StackOptions>;

/**
 * Search bar options the drawn header's search field does not honour: none. Every option reaches AppHeader's search
 * (`hideWhenScrolling` is AppHeader's collapse into the bar's circle; false keeps the row below the bar). One `placement`
 * is drawn differently: the drawn header has one search position, the row under the title, so `integrated` (the bar's
 * own search circle) is told once in development, as on the system path.
 */
export const DRAWN_UNSUPPORTED_SEARCH_OPTIONS: ReadonlyArray<string> = [];

/** Tab options the drawn default tab bar does not honour (the system bar's styles and iPad modes). */
export const DRAWN_UNSUPPORTED_TABS_OPTIONS = [
  'tabBarRole',
  'tabBarControllerMode',
  'tabBarStyle',
  'tabBarItemStyle',
  'tabBarLabelStyle',
  'tabBarBackground',
] as const satisfies ReadonlyArray<keyof TabsOptions>;

const warned = new Set<string>();
function warnUnsupported(scope: string, key: string): void {
  const id = `${scope}:${key}`;
  if (!__DEV__ || warned.has(id)) {
    return;
  }
  warned.add(id);
  console.warn(
    `Navigation: \`${key}\` is not drawn by the default drawn ${scope} (the navigator has no \`render\` prop); pass render="system" for the native bar, or draw your own (${scope === 'header' ? 'a screen `header`' : "the navigator's `tabBar`"}).`,
  );
}

/** The drawn header's one search position: `integrated` is drawn as the row (the system path's note, said once). */
function warnIntegratedPlacement(): void {
  if (!__DEV__ || warned.has('header:placement')) {
    return;
  }
  warned.add('header:placement');
  console.warn(
    "Navigation: headerSearchBarOptions.placement 'integrated' is drawn as the row under the title by the default drawn header (it has no bar search circle of its own to start in); 'stacked' says the same without this note.",
  );
}

/** Equal option values: the same primitive, or records (styles) with the same keys and equal values. */
function sameOption(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false;
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      key =>
        Object.prototype.hasOwnProperty.call(right, key) &&
        sameOption(left[key], right[key]),
    )
  );
}

const LARGE_TITLE_TYPES: readonly LargeTitleType[] = [
  'display-1',
  'display-2',
  'display-3',
  {heading: 1},
];

/**
 * Whether a stack option holds the library's own default for this theme: what `stackOptions(theme)` (and so
 * `useNavigationOptions().stack`) sets, the large title in any of its display types. The drawn header draws the same
 * theme itself, so such a value needs no note.
 */
export function isLibraryStackDefault(
  key: keyof StackOptions,
  value: unknown,
  defaults: StackOptions,
  a: Astryx,
): boolean {
  if (sameOption(value, defaults[key])) {
    return true;
  }
  if (key === 'headerLargeTitleStyle') {
    return LARGE_TITLE_TYPES.some(type =>
      sameOption(
        value,
        stackOptions(a, {largeTitleType: type}).headerLargeTitleStyle,
      ),
    );
  }
  return false;
}

/** A colour option the app set itself (not the library's default for the theme), else undefined. */
function ownColor<T>(
  value: T | undefined,
  libraryDefault: unknown,
): T | undefined {
  return value === undefined || sameOption(value, libraryDefault)
    ? undefined
    : value;
}

/** An icon given by an SF Symbol the library has no glyph for: told once per symbol, never drawn as a silent blank. */
function warnUndrawableSymbol(sf: string, where: string): void {
  const id = `sf:${sf}`;
  if (!__DEV__ || warned.has(id)) {
    return;
  }
  warned.add(id);
  console.warn(
    `Navigation: the icon {sf: '${sf}'} has no Astryx glyph, so the default drawn ${where} draws ${where === 'tab bar' ? 'a neutral glyph' : "the item's label"} in its place; give the icon a \`glyph\` too ({sf: '${sf}', glyph: '<name>'}).`,
  );
}

/** For tests: forget which unsupported options were reported. */
export function resetDrawnDefaultWarningsForTesting(): void {
  warned.clear();
}

/**
 * A route option glyph as the library's icon name: an Astryx glyph (or a namespaced app icon); an SF Symbol alone, the
 * built-in glyph drawn for that symbol (`xmark` → `close`), as the system bars on Android do. An image, a name the library
 * has no glyph for, or a symbol with no glyph (told once in development) draws the item's label instead.
 */
function glyphOf(
  icon: NavigationIcon | undefined,
  where: string = 'header',
): IconName | undefined {
  const name = icon?.glyph;
  if (name !== undefined && name !== '') {
    return isBuiltinIconName(name) || name.includes(':')
      ? (name as IconName)
      : undefined;
  }
  const sf = icon?.sf;
  if (sf === undefined || sf === '' || icon?.image !== undefined) {
    return undefined;
  }
  const glyph = glyphOfSymbol(sf);
  if (glyph !== undefined && isBuiltinIconName(glyph)) {
    return glyph as IconName;
  }
  warnUndrawableSymbol(sf, where);
  return undefined;
}

/**
 * A native menu as DropdownMenu rows. A submenu (or an inline section) becomes a titled section of its rows: the drawn
 * menu has no nested menus (an approximation). `checked` draws a checkmark: as UIMenu, once one row of a group carries a
 * state, every row of that group is a checkable row (checked or not), so the words line up. The menu's own `title` is
 * the drawn menu's title line (the bar item's `menuTitle`, the header's `titleMenuTitle`), as UIMenu's title.
 */
export function menuRows(menu: NavigationMenu): DropdownMenuOption[] {
  const rows = (items: NavigationMenu['items']): DropdownMenuOption[] => {
    const checkable = items.some(
      row => !row.items && row.checked !== undefined,
    );
    return items.flatMap((row): DropdownMenuOption[] => {
      const icon = glyphOf(row.icon, 'menu');
      return row.items
        ? [{type: 'section', title: row.title}, ...rows(row.items)]
        : [
            {
              label: row.title,
              onClick: () => menu.onSelect?.(row.id),
              ...(icon !== undefined ? {icon} : null),
              ...(checkable ? {isChecked: row.checked === true} : null),
              ...(row.disabled ? {isDisabled: true} : null),
              ...(row.destructive ? {variant: 'destructive' as const} : null),
              ...(row.subtitle !== undefined
                ? {description: row.subtitle}
                : null),
            },
          ];
    });
  };
  return rows(menu.items);
}

/** A bar item as the drawn header's item (pure). Items keep their order, leading → trailing. */
export function barButtonItem(
  item: BarItem,
  index: number,
  side: 'left' | 'right',
): BarButtonItem {
  const id = item.id ?? `${side}${index}`;
  if (item.type === 'spacing') {
    return {
      type: 'spacer',
      id,
      ...(item.flexible ? {width: 'flexible' as const} : null),
    };
  }
  // Static status text is the system bar's (a toolbar item); the drawn header keeps its place empty.
  if (item.type === 'status') {
    return {type: 'spacer', id};
  }
  const label = item.label ?? item.accessibilityLabel ?? id;
  const icon = glyphOf(item.icon);
  const badge = item.badgeIndicator
    ? ('dot' as const)
    : typeof item.badge === 'number'
      ? item.badge
      : typeof item.badge === 'string' && item.badge !== ''
        ? ('dot' as const)
        : undefined;
  const badgeLabel =
    item.badgeLabel ??
    (typeof item.badge === 'string' && item.badge !== ''
      ? item.badge
      : undefined);
  const common = {
    id,
    label,
    ...(icon !== undefined ? {icon} : null),
    ...(item.accessibilityLabel !== undefined
      ? {accessibilityLabel: item.accessibilityLabel}
      : null),
    ...(badge !== undefined ? {badge} : null),
    ...(badgeLabel !== undefined ? {badgeLabel} : null),
    ...(item.selected ? {isSelected: true} : null),
    ...(item.disabled ? {isDisabled: true} : null),
    ...(item.hidden ? {hidden: true} : null),
    ...(item.sharesBackground !== undefined
      ? {sharesBackground: item.sharesBackground}
      : null),
    ...(item.hidesSharedBackground !== undefined
      ? {hidesSharedBackground: item.hidesSharedBackground}
      : null),
  };
  if (item.type === 'menu') {
    return {
      ...common,
      type: 'menu',
      menu: menuRows(item.menu),
      ...(item.menu.title !== undefined ? {menuTitle: item.menu.title} : null),
    };
  }
  return {
    ...common,
    ...(item.variant === 'prominent' ? {prominent: true} : null),
    onClick: item.onPress ?? (() => {}),
  };
}

/** The drawn header's own props from a screen's stack options (pure, but for the search field's state). */
export function headerPropsFromOptions(
  options: RouterStackOptions,
  search:
    | {value: string; onChange: (text: string) => void; onCancel: () => void}
    | undefined,
  searchWord: string,
): Partial<LibraryHeaderProps> {
  const left = options.headerLeftItems;
  const right = options.headerRightItems;
  const searchOptions = options.headerSearchBarOptions;
  return {
    ...(options.headerLargeTitleEnabled !== undefined
      ? {
          titleDisplayMode: options.headerLargeTitleEnabled
            ? ('large' as const)
            : ('inline' as const),
        }
      : null),
    ...(options.headerSubtitle !== undefined
      ? {subtitle: options.headerSubtitle}
      : null),
    // The bar's shadow is its divider: a hard edge under the bar (false keeps the soft scroll edge).
    ...(options.headerShadowVisible === true
      ? {scrollEdge: 'hard' as const}
      : null),
    ...(options.headerTitleMenu
      ? {
          titleMenu: menuRows(options.headerTitleMenu),
          ...(options.headerTitleMenu.title !== undefined
            ? {titleMenuTitle: options.headerTitleMenu.title}
            : null),
        }
      : null),
    ...(left
      ? {leading: left.map((item, index) => barButtonItem(item, index, 'left'))}
      : null),
    ...(right
      ? {
          trailing: right.map((item, index) =>
            barButtonItem(item, index, 'right'),
          ),
        }
      : null),
    ...(searchOptions && search
      ? {
          search: {
            placeholder: searchOptions.placeholder ?? searchWord,
            value: search.value,
            onChange: search.onChange,
            ...(searchOptions.onFocus !== undefined
              ? {onFocus: searchOptions.onFocus}
              : null),
            ...(searchOptions.onBlur !== undefined
              ? {onBlur: searchOptions.onBlur}
              : null),
            // The keyboard's Search key, with the current text.
            ...(searchOptions.onSearchButtonPress !== undefined
              ? {
                  onSubmit: (text: string) =>
                    searchOptions.onSearchButtonPress?.(text),
                }
              : null),
            // Cancel is always offered while the field has focus (the system search bar's Cancel): it clears the text.
            onCancel: search.onCancel,
            // The system row's defaults: sentence capitalization (UISearchBar's), the content dimmed while editing, pinned
            // below the bar as the screen scrolls (hideWhenScrolling true collapses it into the bar's circle).
            autoCapitalize: searchOptions.autoCapitalize ?? 'sentences',
            ...(searchOptions.cancelButtonText !== undefined
              ? {cancelLabel: searchOptions.cancelButtonText}
              : null),
            ...(searchOptions.autoFocus === true ? {hasAutoFocus: true} : null),
            hidesWhenScrolling: searchOptions.hideWhenScrolling === true,
            obscuresBackground: searchOptions.obscureBackground !== false,
          },
        }
      : null),
  };
}

/** The default drawn header of one screen (`AppHeader.ForNavigation` over the route options). */
export function DefaultDrawnHeader({
  route,
  options,
  back,
  navigation,
}: HeaderProps): React.JSX.Element {
  const strings = useStrings();
  const a = useAstryx();
  const defaults = useMemo(() => stackOptions(a), [a]);
  const isDefault = (key: keyof StackOptions): boolean =>
    isLibraryStackDefault(key, options[key], defaults, a);
  const searchOptions = (options as RouterStackOptions).headerSearchBarOptions;
  const [text, setText] = useState('');
  const value = searchOptions?.text ?? text;
  const onChange = (next: string) => {
    setText(next);
    searchOptions?.onChangeText?.(next);
  };
  // The system search bar's Cancel: AppHeader clears the text (onChange('')), then the screen hears the cancel.
  const onCancel = () => {
    searchOptions?.onCancelButtonPress?.();
  };
  useEffect(() => {
    for (const key of DRAWN_UNSUPPORTED_STACK_OPTIONS) {
      if (options[key] !== undefined && !isDefault(key)) {
        warnUnsupported('header', key);
      }
    }
    if (typeof options.headerTitle === 'function') {
      warnUnsupported('header', 'headerTitle (a view)');
    }
    // The drawn Back is always minimal (the platform's glyph: iOS's chevron, Android's arrow; named by the previous title); the library's default mode passes.
    if (
      options.headerBackButtonDisplayMode !== undefined &&
      options.headerBackButtonDisplayMode !== 'minimal' &&
      !isDefault('headerBackButtonDisplayMode')
    ) {
      warnUnsupported(
        'header',
        `headerBackButtonDisplayMode '${options.headerBackButtonDisplayMode}'`,
      );
    }
    if (searchOptions) {
      for (const key of DRAWN_UNSUPPORTED_SEARCH_OPTIONS) {
        if ((searchOptions as Record<string, unknown>)[key] !== undefined) {
          warnUnsupported('header', `headerSearchBarOptions.${key}`);
        }
      }
    }
    if (
      searchOptions?.placement === 'integrated' ||
      searchOptions?.placement === 'integratedButton'
    ) {
      warnIntegratedPlacement();
    }
  });
  const own = headerPropsFromOptions(
    options,
    searchOptions ? {value, onChange, onCancel} : undefined,
    strings.searchPlaceholder,
  );
  // The app's own tint colours the bar items (UIKit's bar tintColor); the library's default tint is the theme's accent,
  // which the drawn header keeps for prominent and selected items while plain items take the theme's ink.
  const tint = ownColor(options.headerTintColor, defaults.headerTintColor);
  const header = (
    <AppHeaderForNavigation
      navigation={navigation}
      route={route}
      options={{
        ...(options.title !== undefined ? {title: options.title} : null),
        ...(typeof options.headerTitle === 'string'
          ? {headerTitle: options.headerTitle}
          : null),
        // The item data and search description ride through (AppHeader.ForNavigation reads them: internal/dataProps.ts).
        astryxHeader: own as Partial<AppHeaderProps>,
      }}
      back={options.headerBackVisible === false ? undefined : back}
      chrome={DEFAULT_DRAWN_CHROME}
    />
  );
  return tint !== undefined ? (
    <BarTintContext.Provider value={tint}>{header}</BarTintContext.Provider>
  ) : (
    header
  );
}

/** The glyph of a tab whose icon has no drawn glyph (an SF Symbol, an image, none): neutral, never a menu glyph. */
export const NEUTRAL_TAB_GLYPH: IconName = 'shapes';

/** Tab routes' glyphs, test ids and spoken names for the drawn bar, from their options (pure). */
export function tabSpecs(
  state: TabBarProps['state'],
  descriptors: TabBarProps['descriptors'],
): Record<string, TabBarRouteSpec> {
  const specs: Record<string, TabBarRouteSpec> = {};
  for (const route of state.routes) {
    const options = descriptors[route.key]?.options ?? {};
    const icon =
      typeof options.tabBarIcon === 'object'
        ? glyphOf(options.tabBarIcon, 'tab bar')
        : undefined;
    specs[route.name] = {
      icon: icon ?? NEUTRAL_TAB_GLYPH,
      ...(options.tabBarButtonTestID !== undefined
        ? {id: options.tabBarButtonTestID}
        : null),
      ...(options.tabBarAccessibilityLabel !== undefined
        ? {accessibilityLabel: options.tabBarAccessibilityLabel}
        : null),
    };
  }
  return specs;
}

/** The router's state as the bar's route shape (keys, names, params and nested states only). */
type RouterRoute = TabBarProps['state']['routes'][number];
function chromeState(
  state: TabBarProps['state'],
): TabBarNavigatorProps['state'] {
  const route = (each: RouterRoute): ChromeRoute => ({
    key: each.key,
    name: each.name,
    ...(each.params !== undefined ? {params: each.params} : null),
    ...(each.state !== undefined && 'routes' in each.state
      ? {
          state: {
            ...(each.state.index !== undefined
              ? {index: each.state.index}
              : null),
            routes: each.state.routes.map(child => route(child as RouterRoute)),
          },
        }
      : null),
  });
  return {key: state.key, index: state.index, routes: state.routes.map(route)};
}

/** A badge as the drawn bar reads it: a number, or digits as a number ("3" is a count); other words stay words. */
function badgeOf(
  badge: number | string | undefined,
): number | string | undefined {
  return typeof badge === 'string' && /^\d+$/.test(badge)
    ? Number(badge)
    : badge;
}

/** The route options the drawn bar reads (its words, badge and spoken name). */
function chromeDescriptors(
  descriptors: TabBarProps['descriptors'],
): TabBarNavigatorProps['descriptors'] {
  return Object.fromEntries(
    Object.entries(descriptors).map(([key, descriptor]) => {
      const {
        title,
        tabBarLabel,
        tabBarBadge,
        tabBarBadgeColor,
        tabBarBadgeTextColor,
        tabBarAccessibilityLabel,
      } = descriptor.options;
      const badge = badgeOf(tabBarBadge);
      return [
        key,
        {
          options: {
            ...(title !== undefined ? {title} : null),
            ...(tabBarLabel !== undefined ? {tabBarLabel} : null),
            ...(badge !== undefined ? {tabBarBadge: badge} : null),
            ...(tabBarBadgeColor !== undefined ? {tabBarBadgeColor} : null),
            ...(tabBarBadgeTextColor !== undefined
              ? {tabBarBadgeTextColor}
              : null),
            ...(tabBarAccessibilityLabel !== undefined
              ? {tabBarAccessibilityLabel}
              : null),
          },
        },
      ];
    }),
  );
}

/** The default drawn tab bar (`TabBar.ForNavigation` over the tab options). Presses go through the navigator's own tab press. */
export function DefaultDrawnTabBar({
  state,
  descriptors,
  navigation,
}: TabBarProps): React.JSX.Element {
  const strings = useStrings();
  const a = useAstryx();
  const defaults = useMemo(() => tabOptions(a), [a]);
  const focused =
    descriptors[state.routes[state.index]?.key ?? '']?.options ?? {};
  // The app's own tab tints (UITabBar's tintColor / unselectedItemTintColor); the library's defaults (the accent, the
  // secondary text) are the system bar's, and the drawn bar keeps its own theme ink for them.
  const active = ownColor(
    focused.tabBarActiveTintColor,
    defaults.tabBarActiveTintColor,
  );
  const inactive = ownColor(
    focused.tabBarInactiveTintColor,
    defaults.tabBarInactiveTintColor,
  );
  const tint = useMemo<TabTint | undefined>(
    () =>
      active === undefined && inactive === undefined
        ? undefined
        : {
            ...(active !== undefined ? {active} : null),
            ...(inactive !== undefined ? {inactive} : null),
          },
    [active, inactive],
  );
  useEffect(() => {
    for (const route of state.routes) {
      const options = descriptors[route.key]?.options;
      if (!options) {
        continue;
      }
      for (const key of DRAWN_UNSUPPORTED_TABS_OPTIONS) {
        if (options[key] !== undefined) {
          warnUnsupported('tab bar', key);
        }
      }
      if (typeof options.tabBarIcon === 'function') {
        warnUnsupported('tab bar', 'tabBarIcon (a view)');
      }
    }
  });
  const minimize = focused.tabBarMinimizeBehavior;
  const chrome: ResolvedChromeConfig =
    minimize !== undefined && minimize !== 'automatic'
      ? {
          ...DEFAULT_DRAWN_CHROME,
          tabBar: {...DEFAULT_DRAWN_CHROME.tabBar, minimize},
        }
      : DEFAULT_DRAWN_CHROME;
  // The bar is the accessory's one owner here (above the bar, beside it when minimized), on the drawn accessory chrome.
  const accessory =
    focused.bottomAccessory !== undefined ? (
      <DrawnTabAccessory
        render={focused.bottomAccessory}
        chromeHidden={focused.bottomAccessoryChromeHidden}
      />
    ) : undefined;
  const bar = (
    <TabBarForNavigation
      state={chromeState(state)}
      descriptors={chromeDescriptors(descriptors)}
      navigation={{
        // The navigator's own press (tabPress, then the jump unless focused or `tabBarSelectionEnabled: false`);
        // reported as handled so the bar does not navigate a second time.
        emit: event => {
          if (event.type === 'tabPress') {
            navigation.pressTab(event.target);
          } else {
            navigation.longPressTab(event.target);
          }
          return {defaultPrevented: true};
        },
        navigate: (name, params) =>
          navigation.navigate(
            name,
            params as Parameters<typeof navigation.navigate>[1],
          ),
      }}
      chrome={chrome}
      tabs={tabSpecs(state, descriptors)}
      label={strings.navigation}
      {...(accessory !== undefined ? {bottomAccessory: accessory} : null)}
    />
  );
  return tint !== undefined ? (
    <TabTintContext.Provider value={tint}>{bar}</TabTintContext.Provider>
  ) : (
    bar
  );
}

/** The default header as an element (its hooks are its own, never the stack view's), for `options.header ?? …`. */
export const renderDefaultDrawnHeader = (
  props: HeaderProps,
): React.ReactNode => <DefaultDrawnHeader {...props} />;

/** The default tab bar as an element (its hooks are its own, never the tabs view's), for the navigator's default `tabBar`. */
export const renderDefaultDrawnTabBar = (
  props: TabBarProps,
): React.ReactNode => <DefaultDrawnTabBar {...props} />;
