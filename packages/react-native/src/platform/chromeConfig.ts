// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `defineChrome(config)`: one description of an app's nav chrome, read by both render paths:
 *   drawn   the library's TabBar and AppHeader draw it, under any router (or none);
 *   system  the platform's own bars draw it. `chromeToSystemBars(config)` turns it into neutral bar data: plain values
 *           under the Astryx router's stack and tab option names (`headerLargeTitleEnabled`,
 *           `scrollEdgeEffects`, `headerLeftItems`, `tabBarMinimizeBehavior`, …), which `astryxStackOptions` /
 *           `astryxTabOptions` merge under their overrides. No navigation types here.
 * Routing stays in the router; the chrome's look stays here.
 *
 *   const chrome = defineChrome({
 *     render: 'drawn',
 *     tabBar: {layout: 'pill', accessory: {icon: 'plus', label: 'Create'}, minimize: 'never'},
 *     header: {variant: 'floating', scrollEdge: 'none'},
 *   });
 *
 * Lab code, not a stable API.
 */
import type {BarButtonItem} from '../BarButton/internal/props';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import type {HeaderScrollEdge} from '../AppHeader/AppHeader.contract';
import type {IconName} from '../icons/registry';
import type {TabBarMinimize} from '../TabBar/TabBar.contract';
import {platformSymbolName} from './capabilities/symbolNames';
import {pressHandler, requiredPress} from '../internal/pressProps';

export interface ChromeTabBarConfig {
  /** `pill` (default; the reference app's centred pill with a circle) or `system` (spanning the width). */
  readonly layout?: 'pill' | 'system';
  /** The circle beside the pill (drawn) — a system bar has no such circle; the system data leaves it out. */
  readonly accessory?: {
    readonly icon: IconName;
    readonly label: string;
    readonly edge?: 'start' | 'end';
  };
  /** Default `never`. */
  readonly minimize?: TabBarMinimize;
}

/**
 * The chrome header's search starter (the drawn AppHeader's `search`, started through `onSearch`). `accessibilityLabel` is
 * drawn chrome only: the system header's search field speaks its placeholder.
 */
export interface ChromeHeaderSearch {
  readonly placeholder: string;
  readonly accessibilityLabel?: string;
}

export interface ChromeHeaderConfig {
  /** Default `large`. */
  readonly variant?: 'large' | 'inline' | 'floating';
  /** The scroll edge under the bar. Default `soft` (`none` for floating). */
  readonly scrollEdge?: HeaderScrollEdge;
  /**
   * A search under the title that collapses into a circle: its placeholder, and its spoken name when that differs (a
   * placeholder shortened at large text sizes keeps the full name: "Search" shown, "Search artifacts" said).
   */
  readonly search?: ChromeHeaderSearch;
  /** Every screen's default bar items (a screen adds its own). */
  readonly leading?: readonly BarButtonItem[];
  readonly trailing?: readonly BarButtonItem[];
}

export interface ChromeConfig {
  /** `drawn` (the library draws the bars) or `system` (the platform's bars draw them from `chromeToSystemBars`). */
  readonly render: 'drawn' | 'system';
  readonly tabBar?: ChromeTabBarConfig;
  readonly header?: ChromeHeaderConfig;
}

/** A config with every default filled in. */
export interface ResolvedChromeConfig {
  readonly render: 'drawn' | 'system';
  readonly tabBar: Required<Pick<ChromeTabBarConfig, 'layout' | 'minimize'>> &
    Pick<ChromeTabBarConfig, 'accessory'>;
  readonly header: Required<
    Pick<ChromeHeaderConfig, 'variant' | 'scrollEdge'>
  > & {
    readonly search?: ChromeHeaderSearch;
    readonly leading: readonly BarButtonItem[];
    readonly trailing: readonly BarButtonItem[];
  };
}

/** Fills the defaults and freezes the config deeply (one object for both render paths; its arrays and items too). */
export function defineChrome(config: ChromeConfig): ResolvedChromeConfig {
  const variant = config.header?.variant ?? 'large';
  const tabBar = config.tabBar ?? {};
  const header = config.header ?? {};
  return Object.freeze({
    render: config.render,
    tabBar: Object.freeze({
      layout: tabBar.layout ?? 'pill',
      minimize: tabBar.minimize ?? 'never',
      ...(tabBar.accessory !== undefined
        ? {accessory: Object.freeze({...tabBar.accessory})}
        : null),
    }),
    header: Object.freeze({
      variant,
      scrollEdge:
        header.scrollEdge ?? (variant === 'floating' ? 'none' : 'soft'),
      ...(header.search !== undefined
        ? {search: Object.freeze({...header.search})}
        : null),
      leading: freezeItems(header.leading),
      trailing: freezeItems(header.trailing),
    }),
  });
}

function freezeItems(
  items: readonly BarButtonItem[] | undefined,
): readonly BarButtonItem[] {
  return Object.freeze(
    (items ?? []).map(
      item =>
        Object.freeze(
          item.type === 'menu'
            ? {...item, menu: Object.freeze([...item.menu])}
            : {...item},
        ) as BarButtonItem,
    ),
  );
}

/** An icon as bar data: the SF Symbol, the Astryx glyph (the platform's symbol renderer draws it), or an image URI. */
export interface SystemBarIcon {
  readonly sf?: string;
  readonly glyph?: string;
  readonly image?: string;
}

/**
 * A system menu row (the router's NavigationMenu row): nested `items` make a submenu, or with `inline` a
 * divider-separated section (UIMenu displayInline). There is no divider row: dividers become inline sections.
 */
export interface SystemBarMenuRow {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly icon?: SystemBarIcon;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly checked?: boolean;
  readonly inline?: boolean;
  readonly items?: readonly SystemBarMenuRow[];
}

/** A system menu (the router's NavigationMenu): a choice comes back to `onSelect` with the row's id. */
export interface SystemBarMenu {
  readonly title?: string;
  readonly items: readonly SystemBarMenuRow[];
  readonly onSelect?: (id: string) => void;
}

/** What a button and a menu item share (the router's BarItem fields, by the same names). */
interface SystemBarItemBase {
  readonly id: string;
  readonly label?: string;
  readonly icon?: SystemBarIcon;
  readonly accessibilityLabel?: string;
  /** A count or short words. */
  readonly badge?: string | number;
  /** A dot (wins over `badge`). */
  readonly badgeIndicator?: boolean;
  /** The badge's spoken words (the item's accessibility value). */
  readonly badgeLabel?: string;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
  /** iOS 26 glass grouping (the router's default: shares its neighbours' background). */
  readonly sharesBackground?: boolean;
  readonly hidesSharedBackground?: boolean;
}

/**
 * A bar item as the system bars take it: exactly the Astryx router's `BarItem` (its stack host contract,
 * `navigation/stack/options.ts`: headerLeftItems / headerRightItems / toolbarItems), mirrored here so the library root
 * stays router-free (L1b's contract, feat/natstack-l1b-chrome 6c775ebd). The library's drawn items (`BarButtonItem`) map onto it one to one: `onClick` → `onPress`,
 * `prominent` → `variant: 'prominent'`, `isSelected` / `isDisabled` → `selected` / `disabled`, a `'dot'` badge →
 * `badgeIndicator`, a spacer → `spacing` (a numeric width has no system form: a fixed space).
 */
export type SystemBarItem =
  | (SystemBarItemBase & {
      readonly type: 'button';
      readonly variant?: 'plain' | 'prominent';
      readonly onPress?: () => void;
    })
  | (SystemBarItemBase & {readonly type: 'menu'; readonly menu: SystemBarMenu})
  | {
      readonly type: 'spacing';
      readonly id: string;
      readonly flexible?: boolean;
    };

/** The system bars' options for a config (and a screen's own title and items), as neutral data. */
export interface SystemBars {
  readonly stack: {
    readonly title?: string;
    readonly headerShown: boolean;
    readonly headerTransparent: boolean;
    readonly headerLargeTitleEnabled: boolean;
    readonly headerSubtitle?: string;
    readonly headerLargeSubtitle?: string;
    readonly headerTitleMenu?: SystemBarMenu;
    readonly scrollEdgeEffects: {
      readonly top: 'soft' | 'hard' | 'hidden';
      readonly bottom: 'soft' | 'hard' | 'hidden';
    };
    readonly headerLeftItems: readonly SystemBarItem[];
    readonly headerRightItems: readonly SystemBarItem[];
    readonly toolbarItems?: readonly SystemBarItem[];
    readonly toolbarShown?: boolean;
    readonly headerSearchBarOptions?: {readonly placeholder: string};
  };
  readonly tabs: {
    readonly tabBarMinimizeBehavior: TabBarMinimize;
  };
}

/** A glyph as bar icon data: the Astryx glyph and its SF Symbol name where the platform has one. */
function systemIcon(icon: IconName): {sf?: string; glyph: string} {
  const sf = platformSymbolName(icon)?.ios?.name;
  return {glyph: icon, ...(sf !== undefined ? {sf} : null)};
}

/**
 * A DropdownMenu's options as a system menu: action rows with ids, sections and divider-separated runs as inline
 * sections, nested items as submenus; a choice calls the option's `onClick`. A row's id is the option's `id`, else its
 * position (`#` and its index, a nested option's indexes joined by `.`: the `#` keeps a positional id apart from an
 * app's own): pass `id` on options whose list reorders or filters, so a choice reaches the right one. The system menu
 * does not carry a section's `selection` (radio groups read as checkable rows), an `href` (a row with only a link
 * chooses nothing), a `glyph` (emoji) or `endContent`, or a row `layout`.
 */
export function systemBarMenu(
  options: readonly DropdownMenuOption[],
  title?: string,
): SystemBarMenu {
  const presses = new Map<string, () => void>();
  const rows = (
    entries: readonly DropdownMenuOption[],
    prefix: string,
  ): SystemBarMenuRow[] => {
    const out: SystemBarMenuRow[] = [];
    let run: SystemBarMenuRow[] = [];
    let hasDivider = false;
    const flush = () => {
      if (run.length > 0) {
        out.push({
          id: `${prefix === '' ? '#' : prefix}run${out.length}`,
          title: '',
          inline: true,
          items: run,
        });
      }
      run = [];
    };
    entries.forEach((option, index) => {
      const id =
        option.id ?? (prefix === '' ? `#${index}` : `${prefix}${index}`);
      if (option.type === 'divider') {
        hasDivider = true;
        flush();
        return;
      }
      let row: SystemBarMenuRow;
      if (option.type === 'section') {
        row = {
          id,
          title: option.title ?? '',
          inline: true,
          items: rows(option.items ?? [], `${id}.`),
        };
      } else {
        const press = pressHandler(option.onPress, option.onClick);
        if (press !== undefined) {
          presses.set(id, press);
        }
        row = {
          id,
          title: option.label ?? '',
          ...(option.description !== undefined
            ? {subtitle: option.description}
            : null),
          ...(option.icon !== undefined
            ? {icon: systemIcon(option.icon)}
            : null),
          ...(option.variant === 'destructive' ? {destructive: true} : null),
          ...(option.isDisabled !== undefined
            ? {disabled: option.isDisabled}
            : null),
          ...(option.isChecked !== undefined
            ? {checked: option.isChecked}
            : null),
          ...(option.items !== undefined
            ? {items: rows(option.items, `${id}.`)}
            : null),
        };
      }
      run.push(row);
    });
    // Dividers split the menu into inline sections; with none the rows stay as they are.
    if (hasDivider) {
      flush();
    } else {
      out.push(...run);
    }
    return out;
  };
  const items = rows(options, '');
  return {
    ...(title !== undefined ? {title} : null),
    items,
    onSelect: id => presses.get(id)?.(),
  };
}

/** One bar item as system bar data (the router's BarItem; see `SystemBarItem`). */
export function systemBarItem(item: BarButtonItem): SystemBarItem {
  if (item.type === 'spacer') {
    return {
      type: 'spacing',
      id: item.id,
      ...(item.width === 'flexible' ? {flexible: true} : null),
    };
  }
  const base = {
    id: item.id,
    label: item.label,
    ...(item.icon !== undefined ? {icon: systemIcon(item.icon)} : null),
    ...(item.accessibilityLabel !== undefined
      ? {accessibilityLabel: item.accessibilityLabel}
      : null),
    ...(item.badge === 'dot'
      ? {badgeIndicator: true}
      : item.badge !== undefined
        ? {badge: item.badge}
        : null),
    ...(item.badgeLabel !== undefined ? {badgeLabel: item.badgeLabel} : null),
    ...(item.isSelected !== undefined ? {selected: item.isSelected} : null),
    ...(item.isDisabled !== undefined ? {disabled: item.isDisabled} : null),
    ...(item.hidden !== undefined ? {hidden: item.hidden} : null),
    ...(item.sharesBackground !== undefined
      ? {sharesBackground: item.sharesBackground}
      : null),
    ...(item.hidesSharedBackground !== undefined
      ? {hidesSharedBackground: item.hidesSharedBackground}
      : null),
  };
  if (item.type === 'menu') {
    return {
      ...base,
      type: 'menu',
      menu: systemBarMenu(item.menu, item.menuTitle),
    };
  }
  return {
    ...base,
    type: 'button',
    ...(item.prominent !== undefined
      ? {variant: item.prominent ? 'prominent' : 'plain'}
      : null),
    // Either name of the press: onPress runs when both are given.
    onPress: requiredPress(item),
  };
}

/** A screen's own part of the system bars (after the config's). */
export interface SystemBarsScreen {
  readonly title?: string;
  /** Under the title (inline) and under the large title (large). */
  readonly subtitle?: string;
  /** The title's menu (DropdownMenu's options). */
  readonly titleMenu?: readonly DropdownMenuOption[];
  readonly titleMenuTitle?: string;
  readonly leading?: readonly BarButtonItem[];
  readonly trailing?: readonly BarButtonItem[];
  /** Items of the bottom toolbar (shown when there are any). */
  readonly toolbar?: readonly BarButtonItem[];
}

/**
 * The system bars' data for a config, with a screen's own title and items (after the config's). The header is
 * transparent (the content scrolls under it, as drawn); a floating header has no system form, so it maps to the large
 * title with no scroll edge (the closest system bar). The title's tint and fonts are not chrome config: the router's
 * own options (headerTintColor, headerTitleStyle…) set them.
 */
export function chromeToSystemBars(
  config: ChromeConfig,
  screen: SystemBarsScreen = {},
): SystemBars {
  // A resolved config is a config too: resolving it again changes nothing.
  const chrome = defineChrome(config);
  const {header, tabBar} = chrome;
  const top = header.scrollEdge === 'none' ? 'hidden' : header.scrollEdge;
  const large = header.variant !== 'inline';
  const toolbar = (screen.toolbar ?? []).map(systemBarItem);
  return {
    stack: {
      ...(screen.title !== undefined ? {title: screen.title} : null),
      headerShown: true,
      headerTransparent: true,
      headerLargeTitleEnabled: large,
      ...(screen.subtitle !== undefined
        ? {
            headerSubtitle: screen.subtitle,
            ...(large ? {headerLargeSubtitle: screen.subtitle} : null),
          }
        : null),
      ...(screen.titleMenu !== undefined && screen.titleMenu.length > 0
        ? {
            headerTitleMenu: systemBarMenu(
              screen.titleMenu,
              screen.titleMenuTitle,
            ),
          }
        : null),
      scrollEdgeEffects: {top, bottom: 'soft'},
      headerLeftItems: [...header.leading, ...(screen.leading ?? [])].map(
        systemBarItem,
      ),
      headerRightItems: [...header.trailing, ...(screen.trailing ?? [])].map(
        systemBarItem,
      ),
      ...(toolbar.length > 0
        ? {toolbarItems: toolbar, toolbarShown: true}
        : null),
      ...(header.search !== undefined
        ? {headerSearchBarOptions: {placeholder: header.search.placeholder}}
        : null),
    },
    // The bottom accessory's content is the app's (the `bottomAccessory` option's render function), so it is not data here.
    tabs: {tabBarMinimizeBehavior: tabBar.minimize},
  };
}
