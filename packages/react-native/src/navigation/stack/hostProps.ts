// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Stack options → the native screen's props (same names where the concept is the same). Pure; tested.
 * Bar items become data with stable ids (`id ?? position`); menus cross as JSON of the AstryxSystemMenu tree. The
 * press handlers stay in JavaScript and are found again by id when the host reports a press.
 */
import {resolveIcon} from '../chrome/symbols';
import type {NavigationIconSet} from '../chrome/symbols';
import type {IconWeight} from '../../icons/glyphs';
import type {
  NativeBarItem,
  NativeSearchBarOptions,
  StackScreenNativeProps,
} from '../../../platform/src/navigation';
import type {
  BarItem,
  NavigationMenu,
  SearchBarOptions,
  TitleStyle,
} from './options';
import {formatNumber} from '../../i18n/numbers';
import {EN_US_STRINGS} from '../../i18n/strings';
import {Platform, processColor} from 'react-native';
import {isAndroid, isIOS} from '../../platform/constants';
import type {ColorValue} from 'react-native';
import {
  hasContractFeature,
  meetsRevision,
} from '../../../platform/src/revisionEpoch';
import {platformInfoHandle} from '../../../platform/src/platformInfo/handle';
import type {RouterStackOptions} from './options';
import type {Astryx} from '../../theme/useAstryx';
import {chromeAppearance} from '../chrome/color';
import {lightnessStep, opaqueOver} from '../../internal/paint';
import {AUTO_EDGE_BELOW} from '../../SearchField/internal/fill';
import {stepToContrast, TEXT_CONTRAST} from '../../theme/contrast';
import {iosDefaultTheme} from '../../theme/generated/themes';
import type {ThemeNativeDefaults} from '../../theme/themeNative';

export function itemId(item: BarItem, index: number, side: string): string {
  return item.id ?? `${side}${index}`;
}

function menuJSON(menu: NavigationMenu | undefined): string {
  if (!menu) {
    return '';
  }
  // Rows keep their fields; icons resolve like bar item icons (an Astryx glyph → its SF Symbol on iOS). No icon set: the
  // Android menu draws no row icons (AppBarData's MenuNode has none), so a row's built-in glyph goes by name alone.
  // (Chaining icons/weight for a menu row happens where the Android menu draws them, when it does.)
  const strip = (items: NavigationMenu['items']): unknown[] =>
    items.map(({items: nested, icon, ...row}) => ({
      ...row,
      ...(icon !== undefined ? {icon: resolveIcon(icon)} : null),
      ...(nested ? {items: strip(nested)} : null),
    }));
  // AstryxMenuSpec: versioned, so a later binary can read an older bundle's menus.
  return JSON.stringify({
    version: 1,
    ...(menu.title !== undefined ? {title: menu.title} : null),
    items: strip(menu.items),
  });
}

/** `weight` is the theme's icon weight for glyph scenes; `locale` formats a count badge (1,000): the nearest InternationalizationProvider's, en-US without one. */
export function toNativeItems(
  items: readonly BarItem[] | undefined,
  side: string,
  icons?: NavigationIconSet,
  weight?: IconWeight,
  locale: string = EN_US_STRINGS.locale,
): NativeBarItem[] | undefined {
  if (!items) {
    return undefined;
  }
  return items.map((item, index): NativeBarItem => {
    const id = itemId(item, index, side);
    if (item.type === 'spacing') {
      return {id, kind: item.flexible ? 'flexibleSpacer' : 'spacer'};
    }
    // Static text in the bar (Mail's status): no glass of its own, no press. `disabled` for older binaries, which build any
    // unknown kind as a titled button: they show it as dimmed, unpressable text (the status-aware binary ignores it).
    if (item.type === 'status') {
      return {
        id,
        kind: 'status',
        title: item.label,
        ...(item.subtitle !== undefined ? {subtitle: item.subtitle} : null),
        disabled: true,
        sharesBackground: false,
        hidesSharedBackground: true,
      };
    }
    // The types require a name; JavaScript callers (and casts) still get told, once per item id.
    if (!item.label && !item.accessibilityLabel) {
      warnOnce(
        `unnamed:${id}`,
        `Navigation: bar item "${id}" has neither a label nor an accessibilityLabel; VoiceOver cannot name it.`,
      );
    }
    if (item.badgeIndicator && item.badgeLabel === undefined) {
      warnOnce(
        `dot:${id}`,
        `Navigation: bar item "${id}" shows a dot badge without a badgeLabel; give it the words VoiceOver should read (for example "New").`,
      );
    }
    const common = {
      id,
      ...(item.label !== undefined ? {title: item.label} : null),
      ...(item.icon !== undefined
        ? {icon: resolveIcon(item.icon, icons, weight)}
        : null),
      ...(item.accessibilityLabel !== undefined
        ? {accessibilityLabel: item.accessibilityLabel}
        : null),
      ...(item.accessibilityHint !== undefined
        ? {accessibilityHint: item.accessibilityHint}
        : null),
      // A count crosses as text already formatted for the locale; the native bar draws the string as given.
      ...(item.badge !== undefined
        ? {
            badge:
              typeof item.badge === 'number'
                ? formatNumber(locale, item.badge)
                : item.badge,
          }
        : null),
      ...(item.badgeIndicator !== undefined
        ? {badgeIndicator: item.badgeIndicator}
        : null),
      ...(item.badgeLabel !== undefined ? {badgeLabel: item.badgeLabel} : null),
      ...(item.selected !== undefined ? {selected: item.selected} : null),
      ...(item.disabled !== undefined ? {disabled: item.disabled} : null),
      ...(item.hidden !== undefined ? {hidden: item.hidden} : null),
      // UIKit's default is true; codegen's absent boolean is false, so it is always sent.
      sharesBackground: item.sharesBackground ?? true,
      ...(item.hidesSharedBackground !== undefined
        ? {hidesSharedBackground: item.hidesSharedBackground}
        : null),
      ...(item.axis !== undefined ? {axis: item.axis} : null),
      ...(item.visibilityPriority !== undefined
        ? {visibilityPriority: item.visibilityPriority}
        : null),
    };
    if (item.type === 'menu') {
      return {...common, kind: 'menu', menu: menuJSON(item.menu)};
    }
    return {
      ...common,
      kind: 'button',
      ...(item.variant === 'prominent' ? {prominent: true} : null),
    };
  });
}

/**
 * The menu a host-reported row belongs to: the title menu when `itemId` is '', else that bar item's menu (searching left,
 * right and toolbar items by id).
 */
export function findMenu(
  options: RouterStackOptions,
  barItemId: string,
): NavigationMenu | undefined {
  if (barItemId === '') {
    return options.headerTitleMenu;
  }
  const item = findItem(options, barItemId);
  return item?.type === 'menu' ? item.menu : undefined;
}

/** The item the host reported a press for (searching left, right and toolbar items by id). */
export function findItem(
  options: RouterStackOptions,
  id: string,
): BarItem | undefined {
  const groups: Array<[readonly BarItem[] | undefined, string]> = [
    [options.headerLeftItems, 'left'],
    [options.headerRightItems, 'right'],
    [options.toolbarItems, 'toolbar'],
  ];
  for (const [items, side] of groups) {
    const found = items?.find(
      (item, index) => itemId(item, index, side) === id,
    );
    if (found) {
      return found;
    }
  }
  return undefined;
}

const warned = new Set<string>();
/**
 * react-native-screens' `unstable_headerLeftItems` / `unstable_headerRightItems` are not read: their right items run
 * trailing → leading and their items have another shape, so honouring them would silently reverse an app's buttons.
 * Development says so once per key, naming the rename and the reversal.
 */
export function warnRemovedItemKeys(options: RouterStackOptions): void {
  const legacy = options as {
    unstable_headerLeftItems?: unknown;
    unstable_headerRightItems?: unknown;
  };
  if (legacy.unstable_headerLeftItems !== undefined) {
    warnOnce(
      'unstable_headerLeftItems',
      'Navigation: `unstable_headerLeftItems` is not supported and is ignored; use `headerLeftItems` (BarItem data, leading → trailing).',
    );
  }
  if (legacy.unstable_headerRightItems !== undefined) {
    warnOnce(
      'unstable_headerRightItems',
      'Navigation: `unstable_headerRightItems` is not supported and is ignored; use `headerRightItems` and reverse the array (it lists items leading → trailing; `unstable_headerRightItems` lists the trailing-most first).',
    );
  }
}

function warnOnce(key: string, message: string): void {
  if (!__DEV__ || warned.has(key)) {
    return;
  }
  warned.add(key);
  console.warn(message);
}

type Defined<T> = {[K in keyof T]-?: Exclude<T[K], undefined>};

/**
 * The nested ColorValue fields of the navigation host specs that the router processes before sending (spec type path →
 * where). Kept in step with the specs by navigation/nestedColors.test.ts.
 */
export const ROUTER_NESTED_COLORS: Readonly<Record<string, string>> = {
  'AstryxStackScreenNativeComponent.ts NativeProps.headerStyle.backgroundColor':
    'toNativeScreenProps',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerStyle.scrolledBackgroundColor':
    'toNativeScreenProps',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerStyle.scrolledBorderColor':
    'toNativeScreenProps',
  'AstryxStackScreenNativeComponent.ts StackTitleStyle.color':
    'toNativeScreenProps (headerTitleStyle, headerLargeTitleStyle)',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerSearchBarOptions.textColor':
    'toNativeSearchBarOptions',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerSearchBarOptions.placeholderColor':
    'toNativeSearchBarOptions',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerSearchBarOptions.tintColor':
    'toNativeSearchBarOptions',
  'AstryxStackScreenNativeComponent.ts NativeProps.headerSearchBarOptions.fieldColor':
    'toNativeSearchBarOptions',
};

/** A colour for a field inside an object prop: React Native's processed form (a number), or undefined when it isn't a colour. */
export function nativeColor(
  value: ColorValue | undefined,
): ColorValue | undefined {
  if (value === undefined) {
    return undefined;
  }
  const processed = processColor(value);
  return processed === null || processed === undefined
    ? undefined
    : (processed as unknown as ColorValue);
}

function nativeTitleStyle(style: TitleStyle): TitleStyle {
  if (style.color === undefined) {
    return style;
  }
  const {color, ...rest} = style;
  const processed = nativeColor(color);
  return processed === undefined ? rest : {...rest, color: processed};
}

/** Native screen props for a route's options (everything but routeKey/active/events). */
/**
 * `nativeSearch`: the screen's header search is the native field (`usesNativeSearch`); its options then cross, with
 * `searchColors` (the screen theme's field colours, `searchFieldColors`) when given.
 */
export function toNativeScreenProps(
  options: RouterStackOptions,
  render: 'system' | 'drawn',
  icons?: NavigationIconSet,
  weight?: IconWeight,
  locale: string = EN_US_STRINGS.locale,
  nativeSearch = false,
  searchColors?: SearchFieldColors,
): Partial<Defined<StackScreenNativeProps>> {
  const props: Partial<Record<keyof StackScreenNativeProps, unknown>> = {};
  const copy = <
    K extends keyof RouterStackOptions & keyof StackScreenNativeProps,
  >(
    key: K,
  ) => {
    if (options[key] !== undefined) {
      props[key] = options[key];
    }
  };
  for (const key of [
    'title',
    'headerTransparent',
    'headerLargeTitleEnabled',
    'headerSubtitle',
    'headerLargeSubtitle',
    'headerTintColor',
    'headerShadowVisible',
    'headerBackTitle',
    'headerBackButtonDisplayMode',
    'headerBackVisible',
    'animationTypeForReplace',
    'backPreview',
    'headerBackButtonMenuEnabled',
    'toolbarShown',
    'toolbarHidesOnScroll',
    'hidesTabBarWhenPushed',
    'scrollEdgeEffects',
    'gestureEnabled',
    'fullScreenGestureEnabled',
    // the screen's own light/dark (an older binary ignores it).
    'appearance',
    'statusBarStyle',
    'statusBarHidden',
    'statusBarAnimation',
    'autoHideHomeIndicator',
    'verticalBarBehavior',
    'verticalBarCompression',
    'safeAreaEdges',
  ] as const) {
    copy(key);
  }
  // Drawn stacks show no native bar; the screen's `header` draws it.
  props.headerShown =
    render === 'drawn' ? false : options.headerShown !== false;
  if (typeof options.headerTitle === 'string') {
    props.title = options.headerTitle;
  }
  // Colours inside object props reach native only processed: React Native processes a top-level ColorValue prop for
  // the view config, never one nested in an object (a raw string there arrives as 0, clear). ROUTER_NESTED_COLORS lists
  // them; a guard test walks the specs for nested ColorValue fields.
  if (options.headerTitleStyle) {
    props.headerTitleStyle = nativeTitleStyle(options.headerTitleStyle);
  }
  const headerStyle = options.headerStyle;
  if (headerStyle !== undefined) {
    // `scrolledBackgroundColor`: StackScreen revision 18 (Android); an older binary ignores the field.
    const backgroundColor =
      headerStyle.backgroundColor === undefined
        ? undefined
        : nativeColor(headerStyle.backgroundColor);
    const scrolledBackgroundColor =
      headerStyle.scrolledBackgroundColor === undefined
        ? undefined
        : nativeColor(headerStyle.scrolledBackgroundColor);
    const scrolledBorderColor =
      headerStyle.scrolledBorderColor === undefined
        ? undefined
        : nativeColor(headerStyle.scrolledBorderColor);
    if (
      backgroundColor !== undefined ||
      scrolledBackgroundColor !== undefined ||
      scrolledBorderColor !== undefined
    ) {
      props.headerStyle = {
        ...(backgroundColor !== undefined ? {backgroundColor} : null),
        ...(scrolledBackgroundColor !== undefined
          ? {scrolledBackgroundColor}
          : null),
        ...(scrolledBorderColor !== undefined ? {scrolledBorderColor} : null),
      };
    }
  }
  if (options.headerLargeTitleStyle) {
    props.headerLargeTitleStyle = nativeTitleStyle(
      options.headerLargeTitleStyle,
    );
  }
  // The composed header's in-row large title (StackHeader; StackScreen revision 17 — an older binary ignores the key).
  if (options.headerLargeTitleInRow === true) {
    props.headerLargeTitleInRow = true;
  }
  // v1 push animations; the host has no `slide_from_bottom` yet: it pushes with the default animation (said once in
  // development, never silently).
  if (options.animation !== undefined) {
    if (options.animation === 'slide_from_bottom') {
      warnOnce(
        'slide_from_bottom',
        "Navigation: animation 'slide_from_bottom' is not built by the native stack yet; the screen pushes with the default animation (use presentation: 'formSheet' for a sheet).",
      );
      props.animation = 'default';
    } else {
      props.animation = options.animation;
    }
  }
  const left = toNativeItems(
    options.headerLeftItems,
    'left',
    icons,
    weight,
    locale,
  );
  const right = toNativeItems(
    options.headerRightItems,
    'right',
    icons,
    weight,
    locale,
  );
  const toolbar = toNativeItems(
    options.toolbarItems,
    'toolbar',
    icons,
    weight,
    locale,
  );
  if (left) {
    props.headerLeftItems = left;
  }
  if (right) {
    props.headerRightItems = right;
  }
  if (toolbar) {
    props.toolbarItems = toolbar;
  }
  if (options.headerTitleMenu) {
    props.headerTitleMenu = menuJSON(options.headerTitleMenu);
  }
  // The header search: the native search controller where `usesNativeSearch` says so; otherwise nothing crosses and the
  // router draws its own field (HeaderSearchField).
  if (nativeSearch && options.headerSearchBarOptions) {
    props.headerSearchBarOptions = toNativeSearchBarOptions(
      options.headerSearchBarOptions,
      searchColors,
    );
  }
  return props as Partial<Defined<StackScreenNativeProps>>;
}

/** The StackScreen revision whose binary builds the native search controller (iOS). */
export const NATIVE_SEARCH_REVISION = 13;

/**
 * THE switch between the native search field and the router's drawn row (one place, so the drawn row's later removal is
 * one cut): native on iOS under render="system" with a shown header, search options, and a StackScreen at
 * NATIVE_SEARCH_REVISION or later (`stackScreenRevision`: this binary's, null while unknown). Otherwise the router
 * draws its field (HeaderSearchField under the bar; the drawn header's own search under render="drawn"; Android
 * keeps the drawn row until its native search is scoped). Pure.
 */
/** StackScreen revision that reads `headerLargeTitleInRow` (iOS and Android): the composed header's in-row large title. */
export const LARGE_TITLE_IN_ROW_REVISION = 17;

/**
 * Whether the native bar's large title collapses into the bar row on scroll (so sticky headers and the drawn search row
 * follow its 52 pt of travel): a large title under the row does; one in the row (the composed header's `heading`:
 * `headerLargeTitleInRow`, StackScreen revision 17: iOS 17+, or Android's small bar) does not — unless, on iOS, a back
 * button makes UIKit show it below the row again (Android keeps it in the row beside the back arrow).
 */
export function largeTitleCollapses(
  options: RouterStackOptions,
  render: 'system' | 'drawn',
  isRoot: boolean,
  stackScreenRevision: number | null,
  ios: boolean = isIOS(),
  iosMajor: number = Number.parseInt(String(Platform.Version), 10),
): boolean {
  if (
    render !== 'system' ||
    options.headerShown === false ||
    options.headerLargeTitleEnabled !== true
  ) {
    return false;
  }
  const inRow = options.headerLargeTitleInRow === true;
  if (
    !inRow ||
    !meetsRevision(stackScreenRevision, LARGE_TITLE_IN_ROW_REVISION)
  ) {
    return true;
  }
  if (!ios) {
    return false;
  }
  if (!(iosMajor >= 17)) {
    return true;
  }
  return !isRoot && options.headerBackVisible !== false;
}

export function usesNativeSearch(
  options: RouterStackOptions,
  render: 'system' | 'drawn',
  stackScreenRevision: number | null,
): boolean {
  return (
    isIOS() &&
    render === 'system' &&
    options.headerShown !== false &&
    options.headerSearchBarOptions !== undefined &&
    meetsRevision(stackScreenRevision, NATIVE_SEARCH_REVISION)
  );
}

/** The native search field's colours: the typed text, the placeholder (and magnifier), the tint, the field's fill. */
export type SearchFieldColors = Readonly<{
  textColor: ColorValue;
  placeholderColor: ColorValue;
  tintColor: ColorValue;
  /** Absent: UIKit's own fill stays (the theme's muted fill would not show on its page). */
  fieldColor?: ColorValue;
}>;

/**
 * The native search field's colours in a theme (read in the theme the screen draws in), so the field reads on the
 * theme's page in every appearance, whatever UIKit's trait would draw:
 * - the fill: the theme's muted background, sent only when it shows on the page — its CIE L* step from the page reaches
 *   the drawn search field's floor for the field's interface style (`AUTO_EDGE_BELOW`: three quarters of the step of
 *   iOS's own field on its page). Below it (a theme whose muted background is its page colour) none is sent and UIKit's
 *   own translucent fill stays (`IOS_SEARCH_FIELD_FILL`), which shows on any page;
 * - the placeholder and magnifier: the theme's secondary text, stepped in lightness (hue kept) to 4.5:1 on that fill
 *   where it falls short (`stepToContrast`), else the primary text;
 * - the typed text: the primary text; the tint: the accent.
 * Undefined (UIKit's own colours) for a theme that asks for the system's own field fill (`native.textFieldFill:
 * 'system'`, iOS Default), which mirrors the platform. Pure.
 */
export function searchFieldColors(
  a: Astryx,
  themeNative?: Pick<ThemeNativeDefaults, 'textFieldFill'>,
): SearchFieldColors | undefined {
  if (themeNative?.textFieldFill === 'system') {
    return undefined;
  }
  const c = a.tokens.color;
  const style = chromeAppearance(a);
  const page = c.backgroundBody;
  const ownFill =
    lightnessStep(c.backgroundMuted, page) >= AUTO_EDGE_BELOW[style];
  const fills = (ownFill ? [c.backgroundMuted] : uikitFieldFills(style))
    .map(fill => opaqueOver(fill, page))
    .filter((fill): fill is string => fill !== null);
  return {
    textColor: c.textPrimary,
    placeholderColor:
      fills.length === 0
        ? c.textSecondary
        : stepToContrast(c.textSecondary, fills, TEXT_CONTRAST, c.textPrimary),
    tintColor: c.accent,
    ...(ownFill ? {fieldColor: c.backgroundMuted} : null),
  };
}

/**
 * UIKit's own search field fill (tertiarySystemFillColor) in an interface style, in the default and the Increase
 * Contrast setting: the iOS Default theme's `overlayPressed`, which maps that system colour.
 */
function uikitFieldFills(style: 'light' | 'dark'): ColorValue[] {
  const fills: ColorValue[] = [];
  for (const fill of [
    iosDefaultTheme[style].color?.overlayPressed,
    iosDefaultTheme.increasedContrast?.[style]?.color?.overlayPressed,
  ]) {
    if (fill !== undefined) {
      fills.push(fill);
    }
  }
  return fills;
}

/**
 * Whether this binary's native search field takes the colours (the named contract feature `search-field-colors` of
 * AstryxStackScreen, iOS). A binary without it is sent none and draws UIKit's own field, as before. Without a platform
 * info module (a test without one) it is taken as carried.
 */
export function searchFieldColorsSupported(): boolean {
  if (!isIOS()) {
    return false;
  }
  if (platformInfoHandle() === null) {
    return true;
  }
  return hasContractFeature('AstryxStackScreen', 'search-field-colors');
}

/**
 * The router's search options as the native controller takes them (the library's defaults where the options leave a
 * field out), with the field's colours (`searchFieldColors`) processed for the object prop when given.
 */
export function toNativeSearchBarOptions(
  search: SearchBarOptions,
  colors?: SearchFieldColors,
): NativeSearchBarOptions {
  const out: {
    -readonly [K in keyof NativeSearchBarOptions]: NativeSearchBarOptions[K];
  } = {
    enabled: true,
    // The library's default: pinned under the title (true opts in to UIKit's hidesSearchBarWhenScrolling).
    hidesWhenScrolling: search.hideWhenScrolling ?? false,
    obscuresBackground: search.obscureBackground ?? true,
    // The documented default (UISearchBar's; the drawn row's too).
    autoCapitalize: search.autoCapitalize ?? 'sentences',
  };
  // `integratedButton` (StackScreen revision 15): the native `integrated` placement plus `integratedAsButton`, which an
  // older binary ignores (it shows `integrated`).
  if (search.placement === 'integratedButton') {
    out.placement = 'integrated';
    out.integratedAsButton = true;
  } else if (search.placement !== undefined) {
    out.placement = search.placement;
  }
  if (search.placeholder !== undefined) {
    out.placeholder = search.placeholder;
  }
  if (search.text !== undefined) {
    out.text = search.text;
  }
  if (search.cancelButtonText !== undefined) {
    out.cancelButtonText = search.cancelButtonText;
  }
  if (search.autoFocus !== undefined) {
    out.autoFocus = search.autoFocus;
  }
  if (search.scopeTitles !== undefined && search.scopeTitles.length > 0) {
    out.scopeTitles = search.scopeTitles;
  }
  // A binary before StackScreen revision 14 ignores the key.
  if (search.textRevision !== undefined) {
    out.textRevision = search.textRevision;
  }
  if (search.selectedScopeIndex !== undefined) {
    out.selectedScopeIndex = search.selectedScopeIndex;
  }
  if (colors !== undefined) {
    // Colours inside an object prop cross only processed (ROUTER_NESTED_COLORS); one that isn't a colour is left out.
    const textColor = nativeColor(colors.textColor);
    const placeholderColor = nativeColor(colors.placeholderColor);
    const tintColor = nativeColor(colors.tintColor);
    const fieldColor =
      colors.fieldColor === undefined
        ? undefined
        : nativeColor(colors.fieldColor);
    if (textColor !== undefined) {
      out.textColor = textColor;
    }
    if (placeholderColor !== undefined) {
      out.placeholderColor = placeholderColor;
    }
    if (tintColor !== undefined) {
      out.tintColor = tintColor;
    }
    if (fieldColor !== undefined) {
      out.fieldColor = fieldColor;
    }
  }
  return out;
}

export function isModalPresentation(options: RouterStackOptions): boolean {
  return options.presentation !== undefined && options.presentation !== 'card';
}

/**
 * Whether a screen's content lays out under the native bar (the router's mirror of the hosts' rule: iOS's
 * AstryxScreenExtendsUnderBar, platform/ios/navigation/AstryxScreenLayoutRule.h; Android's AstryxScreenContainer). iOS:
 * a shown, non-transparent header with an opaque `headerStyle.backgroundColor` and no large title starts the content
 * below the bar, as react-native-screens does. Android: Material's app bar is opaque whatever its colour, so any shown,
 * non-transparent header without a large title starts the content below it. Used for the insets guess before the host
 * reports them; the host's report wins. A platform or dynamic colour counts as opaque (the system's backgrounds are), as
 * the host resolves it.
 */
export function extendsUnderBar(options: RouterStackOptions): boolean {
  if (isAndroid()) {
    return (
      options.headerShown === false ||
      options.headerTransparent === true ||
      options.headerLargeTitleEnabled === true
    );
  }
  const background = options.headerStyle?.backgroundColor;
  let opaque = false;
  if (background !== undefined) {
    const processed = processColor(background);
    opaque =
      typeof processed === 'number'
        ? ((processed >>> 24) & 0xff) === 0xff
        : processed !== null && processed !== undefined;
  }
  return (
    options.headerShown === false ||
    options.headerTransparent === true ||
    !opaque ||
    options.headerLargeTitleEnabled === true
  );
}
