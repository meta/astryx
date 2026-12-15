// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppHeader/internal/content.tsx
 * @input AppHeader's content props: `startContent` / `endContent` / `controls` (elements: IconButton, Button, ButtonGroup,
 *   DropdownMenu whose `renderTrigger` draws an IconButton or a Button, or whose `button` has an icon; a dot or count
 *   badge (Badge in its anchored mode) around an IconButton or such a DropdownMenu; anything else), `search` (a `<TextInput type="search">`
 *   element), `titleMenu` (`{options, value, onChange}`) and `collapseWith`
 * @output The bar's item data (BarButtonItem: the one shape the drawn bar, the floating header and the platform's own bar
 *   all draw), the content the bar hosts as views (anything that is not one of those buttons), the search field's
 *   description and the title menu's rows. Pure: tested without a renderer.
 * @position AppHeader reads its content here, so one set of elements draws the drawn bar and the platform's bar the same
 *   way (a button in the bar is the app's own IconButton or Button; AppHeader restyles it, there is no bar-button component).
 */
import React from 'react';
import type {Animated} from 'react-native';
import type {
  BarButtonItem,
  BarButtonItemBase,
} from '../../BarButton/internal/props';
import {Button} from '../../Button/Button';
import type {ButtonProps} from '../../Button/Button';
import {Badge} from '../../Badge/Badge';
import {anchoredBadgeTypes} from '../../Badge/internal/anchored';
import {ButtonGroup} from '../../ButtonGroup/ButtonGroup';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import type {
  DropdownMenuButtonProps,
  DropdownMenuOption,
} from '../../DropdownMenu/DropdownMenu.contract';
import type {DropdownMenuTriggerRenderer} from '../../DropdownMenu/triggerRenderer';
import {IconButton} from '../../IconButton/IconButton';
import type {IconButtonProps} from '../../IconButton/IconButton';
import type {IconName} from '../../icons/registry';
import type {ChromeScroll} from '../../platform/chromeScroll';
import {TextInput} from '../../TextInput/TextInput';
import type {HeaderTitleMenu} from '../AppHeader.contract';
import type {HeaderSearchData as HeaderSearch} from './search';
import type {AppHeaderInternalProps} from './dataProps';
import type {ResolvedHeaderProps} from './screenBar';
import {renderBarButton} from './barButtonGroup';
import type {BarContent} from '../../internal/barContent';

/** What a content prop holds once read: the bar items in order, and the elements the bar hosts as views. */
export interface HeaderContent {
  readonly items: BarButtonItem[];
  /** Elements that are not a bar button (an avatar, a custom control): hosted in the bar after the items, as given. */
  readonly views: React.ReactElement[];
}

/** The elements of a content node, fragments flattened (null, booleans and strings are not content). */
export function contentElements(node: React.ReactNode): React.ReactElement[] {
  const out: React.ReactElement[] = [];
  React.Children.forEach(node, child => {
    if (!React.isValidElement(child)) {
      return;
    }
    if (child.type === React.Fragment) {
      out.push(
        ...contentElements(
          (child.props as {children?: React.ReactNode}).children,
        ),
      );
    } else {
      out.push(child);
    }
  });
  return out;
}

/** An element's own id (its `id` prop, else its React key), or the place it holds in its content. */
function idOf(element: React.ReactElement, fallback: string): string {
  const own = (element.props as {id?: unknown}).id;
  if (typeof own === 'string' && own !== '') {
    return own;
  }
  if (element.key !== null && element.key !== undefined) {
    return String(element.key).replace(/^\.\$/, '');
  }
  return fallback;
}

/** The press an element names (either name; `onPress` runs when both are given, as every Astryx press). */
function pressOf(props: {
  onClick?: () => void;
  onPress?: () => void;
}): {onClick: () => void} | null {
  const press = props.onPress ?? props.onClick;
  return press !== undefined ? {onClick: press} : null;
}

/** An IconButton as a bar item: its icon and label; `count` is the glyph's badge; a toggle's pressed state is selected. */
function iconButtonItem(
  props: IconButtonProps,
  id: string,
): BarButtonItem | null {
  if (typeof props.icon !== 'string') {
    return null;
  }
  return {
    id,
    icon: props.icon as IconName,
    label: props.label,
    ...(props.accessibilityLabel !== undefined
      ? {accessibilityLabel: props.accessibilityLabel}
      : null),
    ...(props.count !== undefined && props.count > 0
      ? {badge: props.count}
      : null),
    ...(props.count !== undefined &&
    props.count > 0 &&
    props.countLabel !== undefined
      ? {badgeLabel: props.countLabel}
      : null),
    ...(props.isPressed !== undefined ? {isSelected: props.isPressed} : null),
    ...(props.isDisabled === true ? {isDisabled: true} : null),
    ...(props.variant === 'primary' ? {prominent: true} : null),
    ...(props.isHidden === true ? {hidden: true} : null),
    ...(pressOf(props) ?? {onClick: noop}),
  };
}

/** The badge a wrapper adds to the bar button it holds: a dot, or a count above zero; the wrapper's words for it. */
interface WrapperBadge {
  readonly anchor: React.ReactElement;
  readonly badge: {badge: 'dot' | number; badgeLabel?: string};
  readonly isHidden: boolean;
}

/**
 * A badge around one bar button (Badge in its anchored mode with the button as its children,
 * `<Badge isDot><IconButton … /></Badge>`), or null. A wrapper that is a button itself (`onClick`), draws a glyph badge, or holds
 * anything but one element is not read (the bar hosts it as a view). The wrapper's `variant` and `placement` are its
 * own look: in the bar the badge takes the bar's look (the accent tone on the glyph's top-end corner), as item data's
 * badge does.
 */
function wrapperBadgeOf(element: React.ReactElement): WrapperBadge | null {
  if (element.type !== Badge && !anchoredBadgeTypes.has(element.type)) {
    return null;
  }
  const props = element.props as {
    children?: React.ReactNode;
    isDot?: boolean;
    count?: number;
    glyph?: unknown;
    badgeLabel?: string;
    onClick?: unknown;
    onPress?: unknown;
    isHidden?: boolean;
  };
  if (
    props.onClick !== undefined ||
    props.onPress !== undefined ||
    props.glyph !== undefined
  ) {
    return null;
  }
  const inner = contentElements(props.children);
  if (inner.length !== 1) {
    return null;
  }
  const badge =
    props.isDot === true
      ? ('dot' as const)
      : props.count !== undefined && props.count > 0
        ? props.count
        : undefined;
  if (badge === undefined) {
    return null;
  }
  return {
    anchor: inner[0]!,
    badge: {
      badge,
      ...(props.badgeLabel !== undefined
        ? {badgeLabel: props.badgeLabel}
        : null),
    },
    isHidden: props.isHidden === true,
  };
}

/** An item with a wrapper's badge in place of its own (a dot replaces the button's count and its words). */
function withWrapperBadge(
  item: BarButtonItem,
  wrapper: WrapperBadge,
): BarButtonItem {
  if (item.type === 'spacer') {
    return item;
  }
  const rest: Partial<BarButtonItemBase> = {...item};
  delete rest.badge;
  delete rest.badgeLabel;
  return {
    ...rest,
    ...wrapper.badge,
    ...(wrapper.isHidden ? {hidden: true} : null),
  } as BarButtonItem;
}

/** A Button as a bar item: its words in a capsule (a bar button with words draws no glyph); `primary` is the prominent one. */
function buttonItem(props: ButtonProps, id: string): BarButtonItem {
  return {
    id,
    label: props.label,
    ...(props.accessibilityLabel !== undefined
      ? {accessibilityLabel: props.accessibilityLabel}
      : null),
    ...(props.isDisabled === true ? {isDisabled: true} : null),
    ...(props.variant === 'primary' ? {prominent: true} : null),
    ...(props.isPressed !== undefined ? {isSelected: props.isPressed} : null),
    ...(props.isHidden === true ? {hidden: true} : null),
    ...(pressOf(props) ?? {onClick: noop}),
  };
}

const noop = (): void => undefined;

/** A DropdownMenu as a bar menu item: its trigger (an IconButton or Button element, or the `button` description) names it. */
function menuItem(
  props: {
    items?: ReadonlyArray<DropdownMenuOption>;
    options?: ReadonlyArray<DropdownMenuOption>;
    button?: DropdownMenuButtonProps | React.ReactElement;
    renderTrigger?: DropdownMenuTriggerRenderer;
    title?: string;
    isDisabled?: boolean;
  },
  id: string,
): BarButtonItem | null {
  const options = props.items ?? props.options ?? [];
  // The trigger: the control `renderTrigger` draws (an IconButton or a Button: read, not drawn), else `button`.
  const drawn = props.renderTrigger?.({
    onClick: noop,
    isExpanded: false,
    isDisabled: props.isDisabled === true,
    accessibilityState: {expanded: false, disabled: props.isDisabled === true},
  });
  const drawnTrigger = React.isValidElement(drawn) ? drawn : props.button;
  // A trigger with a badge around it (`renderTrigger` drawing `<Badge isDot><IconButton … /></Badge>`).
  const triggerBadge = React.isValidElement(drawnTrigger)
    ? wrapperBadgeOf(drawnTrigger)
    : null;
  const trigger = triggerBadge !== null ? triggerBadge.anchor : drawnTrigger;
  let naming: {
    icon?: IconName;
    label: string;
    accessibilityLabel?: string;
    badge?: 'dot' | number;
    badgeLabel?: string;
  } | null = null;
  if (React.isValidElement(trigger)) {
    const own = trigger.props as IconButtonProps & ButtonProps;
    if (trigger.type === IconButton && typeof own.icon === 'string') {
      naming = {
        icon: own.icon as IconName,
        label: own.label,
        ...(own.accessibilityLabel !== undefined
          ? {accessibilityLabel: own.accessibilityLabel}
          : null),
        ...(own.count !== undefined && own.count > 0
          ? {badge: own.count}
          : null),
        ...(own.count !== undefined &&
        own.count > 0 &&
        own.countLabel !== undefined
          ? {badgeLabel: own.countLabel}
          : null),
      };
    } else if (trigger.type === Button) {
      naming = {
        label: own.label,
        ...(own.accessibilityLabel !== undefined
          ? {accessibilityLabel: own.accessibilityLabel}
          : null),
      };
    }
  } else if (trigger !== undefined && typeof trigger === 'object') {
    naming = {
      label: trigger.label,
      ...(trigger.icon !== undefined ? {icon: trigger.icon} : null),
      ...(trigger.accessibilityLabel !== undefined
        ? {accessibilityLabel: trigger.accessibilityLabel}
        : null),
    };
  }
  if (naming === null) {
    return null;
  }
  if (triggerBadge !== null) {
    const named = {...naming};
    delete named.badge;
    delete named.badgeLabel;
    naming = {...named, ...triggerBadge.badge};
  }
  return {
    id,
    type: 'menu',
    ...naming,
    menu: [...options],
    ...(props.title !== undefined ? {menuTitle: props.title} : null),
    ...(props.isDisabled === true ? {isDisabled: true} : null),
  };
}

/** One element as a bar item, or null when it is not a bar button (the bar hosts it as a view). */
function itemOf(element: React.ReactElement, id: string): BarButtonItem | null {
  const wrapper = wrapperBadgeOf(element);
  if (wrapper !== null) {
    const inner =
      wrapper.anchor.type === IconButton || wrapper.anchor.type === DropdownMenu
        ? itemOf(wrapper.anchor, id)
        : null;
    return inner !== null ? withWrapperBadge(inner, wrapper) : null;
  }
  if (element.type === IconButton) {
    return iconButtonItem(element.props as IconButtonProps, id);
  }
  if (element.type === Button) {
    return buttonItem(element.props as ButtonProps, id);
  }
  if (element.type === DropdownMenu) {
    return menuItem(element.props as Parameters<typeof menuItem>[0], id);
  }
  return null;
}

/** The id of the button a badge wraps (its `id` or key), for a wrapper that names none of its own. */
function wrapperAnchorId(element: React.ReactElement): string | undefined {
  const wrapper = wrapperBadgeOf(element);
  if (wrapper === null) {
    return undefined;
  }
  const own = (wrapper.anchor.props as {id?: unknown}).id;
  if (typeof own === 'string' && own !== '') {
    return own;
  }
  return wrapper.anchor.key !== null && wrapper.anchor.key !== undefined
    ? String(wrapper.anchor.key).replace(/^\.\$/, '')
    : undefined;
}

/**
 * A content prop's bar items and hosted views (pure). Loose buttons share their neighbours' glass, as the platform's bar
 * groups neighbouring items; a ButtonGroup's buttons form one capsule of their own (a fixed gap parts it from the items
 * beside it). Anything else is hosted in the bar as a view, after the items.
 */
export function readHeaderContent(
  node: React.ReactNode,
  side: string,
): HeaderContent {
  const items: BarButtonItem[] = [];
  const views: React.ReactElement[] = [];
  const elements = contentElements(node);
  elements.forEach((element, index) => {
    const id = idOf(element, wrapperAnchorId(element) ?? `${side}-${index}`);
    if (element.type === ButtonGroup) {
      const grouped: BarButtonItem[] = [];
      contentElements(
        (element.props as {children?: React.ReactNode}).children,
      ).forEach((child, at) => {
        const item = itemOf(
          child,
          idOf(child, wrapperAnchorId(child) ?? `${id}-${at}`),
        );
        if (item !== null) {
          grouped.push(item);
        } else {
          views.push(child);
        }
      });
      if (grouped.length === 0) {
        return;
      }
      if (items.length > 0) {
        items.push({type: 'spacer', id: `${id}-before`});
      }
      items.push(...grouped);
      if (index < elements.length - 1) {
        items.push({type: 'spacer', id: `${id}-after`});
      }
      return;
    }
    const item = itemOf(element, id);
    if (item !== null) {
      items.push(item);
    } else {
      views.push(element);
    }
  });
  // A group at either end leaves no stray gap.
  while (items.length > 0 && items[items.length - 1]!.type === 'spacer') {
    items.pop();
  }
  return {items, views};
}

/** The item-array form, or content read into items. */
export function contentOrItems(
  node: React.ReactNode | readonly BarButtonItem[] | undefined,
  side: string,
): HeaderContent | undefined {
  if (node === undefined || node === null) {
    return undefined;
  }
  if (Array.isArray(node) && (node.length === 0 || isItemData(node[0]))) {
    return {items: [...(node as readonly BarButtonItem[])], views: []};
  }
  return readHeaderContent(node as React.ReactNode, side);
}

/** Bar item data (the item arrays): a plain object with an id, never a React element. */
export function isItemData(value: unknown): value is BarButtonItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    !React.isValidElement(value) &&
    typeof (value as {id?: unknown}).id === 'string'
  );
}

/** A search element (a search field: `<SearchInput>` or `<TextInput type="search">`, read by their shared field props) as the header's search field. */
export function searchFromElement(element: React.ReactElement): HeaderSearch {
  const props = element.props as {
    label?: string;
    placeholder?: string;
    value?: string;
    onChange?: (value: string) => void;
    onEnter?: () => void;
    onSubmit?: (value: string) => void;
    onCancel?: () => void;
    onFocus?: () => void;
    onBlur?: () => void;
    autoCapitalize?: HeaderSearch['autoCapitalize'];
    hasAutoFocus?: boolean;
    cancelLabel?: string;
  };
  const label = props.label ?? props.placeholder ?? '';
  return {
    placeholder: props.placeholder ?? label,
    ...(props.placeholder !== undefined &&
    props.label !== undefined &&
    props.label !== props.placeholder
      ? {accessibilityLabel: props.label}
      : null),
    ...(props.value !== undefined ? {value: props.value} : null),
    ...(props.onChange !== undefined ? {onChange: props.onChange} : null),
    // The keyboard's Search key (TextInput's `onEnter`; the field's text is the app's `value`).
    ...(props.onSubmit !== undefined
      ? {onSubmit: props.onSubmit}
      : props.onEnter !== undefined
        ? {onSubmit: props.onEnter}
        : null),
    ...(props.onCancel !== undefined ? {onCancel: props.onCancel} : null),
    ...(props.onFocus !== undefined ? {onFocus: props.onFocus} : null),
    ...(props.onBlur !== undefined ? {onBlur: props.onBlur} : null),
    ...(props.autoCapitalize !== undefined
      ? {autoCapitalize: props.autoCapitalize}
      : null),
    ...(props.hasAutoFocus === true ? {hasAutoFocus: true} : null),
    ...(props.cancelLabel !== undefined
      ? {cancelLabel: props.cancelLabel}
      : null),
  };
}

/** Whether an element is the search slot's field (a TextInput: its `type="search"` is the web field's own). */
export function isSearchElement(value: unknown): value is React.ReactElement {
  return (
    React.isValidElement(value) &&
    (value.type === TextInput ||
      typeof (value.props as {value?: unknown}).value === 'string' ||
      typeof (value.props as {onChange?: unknown}).onChange === 'function')
  );
}

/** The search slot, element or description. */
export function searchOf(
  search: React.ReactElement | HeaderSearch | undefined,
): HeaderSearch | undefined {
  if (search === undefined || search === null) {
    return undefined;
  }
  return React.isValidElement(search)
    ? searchFromElement(search)
    : (search as HeaderSearch);
}

/** The title menu's rows: rows as given, or `{options, value, onChange}` as single-choice rows. */
export function titleMenuOf(
  menu: readonly DropdownMenuOption[] | HeaderTitleMenu | undefined,
): {rows: DropdownMenuOption[]; title?: string} | undefined {
  if (menu === undefined) {
    return undefined;
  }
  if (Array.isArray(menu)) {
    return {rows: [...(menu as readonly DropdownMenuOption[])]};
  }
  const {options, value, onChange, title} = menu as HeaderTitleMenu;
  const rows: DropdownMenuOption[] = options.map(option => ({
    id: option.value,
    label: option.label,
    ...(option.icon !== undefined ? {icon: option.icon} : null),
    ...(option.isDisabled === true ? {isDisabled: true} : null),
    selection: 'single' as const,
    isChecked: option.value === value,
    onClick: () => onChange?.(option.value),
  }));
  return {rows, ...(title !== undefined ? {title} : null)};
}

/** `collapseWith`: a chrome scroll source (`useChromeScroll`, `createChromeScroll`) or a scroll offset. */
export function collapseOf(
  collapseWith: ChromeScroll | Animated.Value | undefined,
): {scrollSource?: ChromeScroll; scrollY?: Animated.Value} {
  if (collapseWith === undefined) {
    return {};
  }
  if (
    typeof (collapseWith as ChromeScroll).scrollToTop === 'function' &&
    (collapseWith as ChromeScroll).scrollY !== undefined
  ) {
    return {scrollSource: collapseWith as ChromeScroll};
  }
  return {scrollY: collapseWith as Animated.Value};
}

/**
 * The bar's look for the buttons an app's own component renders inside the bar (BarContentContext): an IconButton as a
 * glass circle, a Button as words in a capsule, each with its own glass.
 */
export const BAR_CONTENT: BarContent = {
  iconButton(props) {
    const id = props.id ?? 'bar-icon-button';
    const item =
      iconButtonItem(props, id) ??
      buttonItem(props as unknown as ButtonProps, id);
    return renderBarButton(item as Exclude<BarButtonItem, {type: 'spacer'}>);
  },
  button(props) {
    return renderBarButton(
      buttonItem(props, props.id ?? 'bar-button') as Exclude<
        BarButtonItem,
        {type: 'spacer'}
      >,
    );
  },
};

/**
 * Reads an AppHeader's props into the variants' shape (pure): the variant from `variant` and `titleDisplayMode`, the
 * content props into bar items and hosted views, `search` and `titleMenu` into their descriptions, `collapseWith` into
 * the scroll to follow. The data props read as given; a content prop wins over its data counterpart.
 */
export function resolveHeaderProps(
  props: AppHeaderInternalProps,
): ResolvedHeaderProps {
  const {
    variant,
    titleDisplayMode,
    startContent,
    endContent,
    leading,
    trailing,
    controls,
    searchEndContent,
    mark,
    search,
    titleMenu,
    titleMenuTitle,
    collapseWith,
    scrollSource,
    scrollY,
    ...rest
  } = props;
  delete (rest as {render?: unknown}).render;
  // `titleDisplayMode` defaults to inline; a header written with the data props keeps their large default.
  let kind: 'floating' | 'large' | 'inline' =
    variant === 'floating'
      ? 'floating'
      : (titleDisplayMode ?? (usesDeprecatedProps(props) ? 'large' : 'inline'));
  const floating = kind === 'floating';
  const start =
    !floating && startContent !== undefined
      ? readHeaderContent(startContent, 'start')
      : undefined;
  const end =
    endContent !== undefined ? readHeaderContent(endContent, 'end') : undefined;
  // `searchEndContent` wins over `controls`.
  const ownControls =
    searchEndContent !== undefined && searchEndContent !== null
      ? readHeaderContent(searchEndContent, 'controls')
      : contentOrItems(
          controls as React.ReactNode | BarButtonItem[] | undefined,
          'controls',
        );
  const menu = titleMenuOf(titleMenu);
  const own = searchOf(search);
  // Floating: a field element (`<SearchInput>`) is drawn in the controls row as given, editable there; the header's
  // search then names its collapsed circle (whose press the variant wires to the field). A description
  // keeps its starter: a field description (no `onPress`) starts the search through its own focus callback.
  const isFieldElement =
    floating &&
    React.isValidElement(search) &&
    own !== undefined &&
    own.onPress === undefined &&
    own.value !== undefined;
  const field =
    floating &&
    own !== undefined &&
    own.onPress === undefined &&
    own.value !== undefined
      ? {...own, onPress: own.onFocus ?? noop}
      : own;
  const collapse = collapseOf(collapseWith);
  const leadingItems = start?.items ?? leading;
  const trailingItems = end?.items ?? trailing;
  const markNode = mark ?? (floating ? startContent : undefined);
  const source = collapse.scrollSource ?? scrollSource;
  const offset = collapse.scrollY ?? scrollY;
  const menuTitle = menu?.title ?? titleMenuTitle;
  return {
    ...rest,
    variant: kind,
    // The content props draw the new motion; a header written with the data props keeps its scroll-linked collapse.
    ...(usesDeprecatedProps(props) ? null : {motion: 'v2' as const}),
    ...(leadingItems !== undefined ? {leading: leadingItems} : null),
    ...(trailingItems !== undefined ? {trailing: trailingItems} : null),
    ...(start !== undefined && start.views.length > 0
      ? {leadingViews: start.views}
      : null),
    ...(end !== undefined && end.views.length > 0
      ? {trailingViews: end.views}
      : null),
    ...(ownControls !== undefined ? {controls: ownControls.items} : null),
    ...(markNode !== undefined ? {mark: markNode} : null),
    ...(field !== undefined ? {search: field} : null),
    ...(isFieldElement ? {searchElement: search} : null),
    ...(menu !== undefined ? {titleMenu: menu.rows} : null),
    ...(menuTitle !== undefined ? {titleMenuTitle: menuTitle} : null),
    ...(source !== undefined ? {scrollSource: source} : null),
    ...(offset !== undefined ? {scrollY: offset} : null),
  } as ResolvedHeaderProps;
}

/**
 * Whether a header is written with the data props (item data, a search description, the large / inline variants,
 * a scroll source or offset, the title menu's separate title) or names where it draws (`placement`): it then draws in
 * place, with a large title by default.
 */
export function usesDeprecatedProps(props: AppHeaderInternalProps): boolean {
  if (
    props.placement !== undefined ||
    props.scrollSource !== undefined ||
    props.scrollY !== undefined
  ) {
    return true;
  }
  if (
    props.leading !== undefined ||
    props.trailing !== undefined ||
    props.mark !== undefined ||
    props.titleMenuTitle !== undefined
  ) {
    return true;
  }
  if (props.search !== undefined && !React.isValidElement(props.search)) {
    return true;
  }
  return (
    Array.isArray(props.controls) &&
    props.controls.length > 0 &&
    isItemData(props.controls[0])
  );
}

/**
 * Whether a header inside a stack screen becomes the screen's bar: one written with the content props. One that names
 * where it draws (`placement`, `collapseWith`) or uses the data props draws in place.
 */
export function becomesScreenBar(props: AppHeaderInternalProps): boolean {
  return props.collapseWith === undefined && !usesDeprecatedProps(props);
}
