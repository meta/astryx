// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/describeMenu.ts
 * @input A menu's name and rows (compound parts, or `items` drawn as parts by internal/options), the app's URL opener
 * @output The rows as a SystemMenuDescription (data a system menu host turns into UIMenu) plus one handler per action id, or
 *   `null` when a row cannot be described as data (the menu then keeps its JS surface)
 * @position Read by internal/systemMenuBinding (DropdownMenu, MoreMenu, ContextMenu) and by Selector for its options. Not
 *   exported.
 * Mapping (core parts → platform menu):
 *   DropdownMenuItem          → action (label → title, description → subtitle, icon, destructive, disabled;
 *                               `hasCloseOnSelect: false` → keepsMenuPresented); its handler is onClick, then an accepted
 *                               `href` through the app's opener, as the JS row does
 *   DropdownMenuCheckboxItem  → action with state on/off; keepsMenuPresented unless hasCloseOnSelect (core default false)
 *   DropdownMenuRadioGroup    → inline single-selection group of DropdownMenuRadioItem actions (the group's
 *                               hasCloseOnSelect, core default true; its label stays the spoken group name only)
 *   DropdownMenuGroup         → inline group titled by `title` (separators around it); `layout="row"` (library
 *                               addition) → `elementSize: 'small'` (UIKit's row of icon-only elements); its rows must
 *                               be plain items (no checkbox, radio or sub-menu rows: a palette holds actions)
 *   DropdownMenuItem `glyph`  → the action's `glyph` (the host draws the characters as its image) when it has no icon
 *   DropdownMenuDivider       → splits the rows around it into inline groups (UIMenu has no separator element)
 *   DropdownMenuSubMenu       → sub-menu (`hasSpinner` → a loading placeholder as its only row); one level only
 * Not describable (the whole menu falls back to JS): any `endContent`, a sub-menu `header`/`footer`/`onOpenChange`, a
 * submenu inside a submenu (HIG › Menus: one submenu level at most), a
 * radio group child that is not a radio item, text among the rows, or any element that is not one of the parts above
 * (a wrapper component, a custom row). Rows with `isHidden` are left out, as the JS menu hides them.
 */
import React from 'react';
import type {IconName} from '../../icons/registry';
import {isAcceptedHref} from '../../internal/href';
import type {
  SystemMenuAction,
  SystemMenuDescription,
  SystemMenuElement,
  SystemMenuGroup,
} from '../../platform/systemMenu';

export interface DescribedMenu {
  readonly description: SystemMenuDescription;
  /** Action id → what choosing it does (the native menu closes itself unless the row keeps it presented). */
  readonly handlers: ReadonlyMap<string, () => void>;
  /** Whether any row is checkable (a JS look reserves a leading check column for every row then). */
  readonly hasCheckable: boolean;
}

export interface DescribeOptions {
  readonly openURL: (href: string) => void;
  /**
   * Leave disabled rows out instead of dimming them: HIG › Context menus hides unavailable items in a context menu
   * (docs review rule R23); a pull-down menu dims them.
   */
  readonly hideDisabled?: boolean;
  /** A visible menu title (DropdownMenu's `header` when it is plain text). */
  readonly heading?: string | undefined;
}

class NotDescribable extends Error {}

interface Walk {
  readonly options: DescribeOptions;
  readonly handlers: Map<string, () => void>;
  hasCheckable: boolean;
  /** Submenus around the rows being read (one level allowed: HIG › Menus, docs review rule R23). */
  depth: number;
}

type AnyProps = Readonly<Record<string, unknown>>;

function partOf(node: React.ReactElement): string | undefined {
  const type = node.type as {astryxPart?: unknown} | string;
  if (typeof type === 'string' || type === null || type === undefined) {
    return undefined;
  }
  const part = (type as {astryxPart?: unknown}).astryxPart;
  return typeof part === 'string' ? part : undefined;
}

/** Children as a flat element list: fragments and arrays opened, null/boolean holes dropped, text refused. */
function elementsOf(children: React.ReactNode): React.ReactElement<AnyProps>[] {
  const out: React.ReactElement<AnyProps>[] = [];
  const visit = (node: React.ReactNode) => {
    if (node === null || node === undefined || typeof node === 'boolean') {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!React.isValidElement(node)) {
      throw new NotDescribable('text (not a row part) among the rows');
    }
    if (node.type === React.Fragment) {
      visit((node.props as {children?: React.ReactNode}).children);
      return;
    }
    out.push(node as React.ReactElement<AnyProps>);
  };
  visit(children);
  return out;
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;
const hasContent = (value: unknown): boolean =>
  value !== undefined && value !== null && value !== false;

/**
 * The row flags as the description carries them; toNativeMenu maps either spelling to the native rows.
 */
let DISABLED: {readonly disabled?: true; readonly isDisabled?: true} = {
  isDisabled: true,
};
let DESTRUCTIVE: {readonly destructive?: true; readonly isDestructive?: true} =
  {isDestructive: true};

/** Whether a described row is disabled, by the name this flavour writes. */
const isDisabledRow = (element: object): boolean =>
  ('disabled' in element && element.disabled === true) ||
  ('isDisabled' in element && element.isDisabled === true);

function common(props: AnyProps): {
  subtitle?: string;
  icon?: IconName;
  glyph?: string;
  disabled?: true;
  isDisabled?: true;
} {
  const subtitle = text(props.description);
  const icon =
    typeof props.icon === 'string' ? (props.icon as IconName) : undefined;
  const glyph = icon === undefined ? text(props.glyph) : undefined;
  return {
    ...(subtitle !== undefined ? {subtitle} : null),
    ...(icon !== undefined ? {icon} : null),
    ...(glyph !== undefined ? {glyph} : null),
    ...(props.isDisabled === true ? DISABLED : null),
  };
}

/** How a reason names a row: its position (1-based, among its siblings) and its words. */
function rowName(props: AnyProps, index: number): string {
  const label = text(props.label) ?? text(props.title);
  return `row ${index + 1}${label !== undefined ? ` ("${label}")` : ''}`;
}

function rows(
  children: React.ReactNode,
  path: string,
  walk: Walk,
): SystemMenuElement[] {
  // Segments split by dividers; a titled group or radio group is a segment of its own.
  const segments: SystemMenuElement[][] = [[]];
  let hasSplit = false;
  const current = () => segments[segments.length - 1]!;
  elementsOf(children).forEach((node, index) => {
    const props = node.props;
    if (props.isHidden === true) {
      return;
    }
    const id = `${path}.${index}`;
    switch (partOf(node)) {
      case 'DropdownMenuDivider':
        hasSplit = true;
        if (current().length > 0) {
          segments.push([]);
        }
        return;
      case 'DropdownMenuGroup': {
        hasSplit = true;
        const isRow = props.layout === 'row';
        const grouped = rows(props.children as React.ReactNode, id, walk);
        if (
          isRow &&
          grouped.some(
            child => child.type !== 'action' || child.state !== undefined,
          )
        ) {
          throw new NotDescribable(
            `${rowName(props, index)} is a row-layout group with a checkable row or a sub-menu (a palette holds plain actions)`,
          );
        }
        const group: SystemMenuGroup = {
          type: 'menu',
          id,
          title: text(props.title) ?? '',
          inline: true,
          ...(isRow ? {elementSize: 'small' as const} : null),
          children: grouped,
        };
        if (current().length > 0) {
          segments.push([]);
        }
        current().push(group);
        segments.push([]);
        return;
      }
      case 'DropdownMenuRadioGroup': {
        hasSplit = true;
        const group = radioGroup(props, id, walk);
        if (current().length > 0) {
          segments.push([]);
        }
        current().push(group);
        segments.push([]);
        return;
      }
      default: {
        const element = row(node, id, walk, rowName(props, index));
        if (element) {
          current().push(element);
        }
      }
    }
  });
  const filled = segments.filter(segment => segment.length > 0);
  if (!hasSplit) {
    return filled.flat();
  }
  // A lone group already draws its own separators; loose rows between splits become untitled inline groups.
  return filled.map((segment, index) => {
    const only = segment.length === 1 ? segment[0]! : undefined;
    if (only && only.type === 'menu' && only.inline) {
      return only;
    }
    return {
      type: 'menu',
      id: `${path}.s${index}`,
      title: '',
      inline: true,
      children: segment,
    } satisfies SystemMenuGroup;
  });
}

function keep<T extends SystemMenuElement>(element: T, walk: Walk): T | null {
  return walk.options.hideDisabled === true && isDisabledRow(element)
    ? null
    : element;
}

function row(
  node: React.ReactElement<AnyProps>,
  id: string,
  walk: Walk,
  name: string,
): SystemMenuElement | null {
  const props = node.props;
  const part = partOf(node);
  if (part === 'DropdownMenuItem') {
    if (hasContent(props.endContent)) {
      throw new NotDescribable(
        `${name} has React endContent (a selected row takes isChecked instead of a check icon)`,
      );
    }
    // Either name of the press: onPress runs when both are given.
    const press =
      typeof props.onPress === 'function' ? props.onPress : props.onClick;
    const onClick =
      typeof press === 'function' ? (press as () => void) : undefined;
    const href =
      typeof props.href === 'string' && isAcceptedHref(props.href)
        ? props.href
        : undefined;
    const action: SystemMenuAction = {
      type: 'action',
      id,
      title: text(props.label) ?? '',
      ...common(props),
      ...(props.variant === 'destructive' ? DESTRUCTIVE : null),
      ...(props.hasCloseOnSelect === false ? {keepsMenuPresented: true} : null),
    };
    const kept = keep(action, walk);
    if (kept) {
      walk.handlers.set(id, () => {
        onClick?.();
        if (href !== undefined) {
          walk.options.openURL(href);
        }
      });
    }
    return kept;
  }
  if (part === 'DropdownMenuCheckboxItem') {
    if (hasContent(props.endContent)) {
      throw new NotDescribable(`${name} has React endContent`);
    }
    walk.hasCheckable = true;
    const checked = props.value === true;
    const onChange =
      typeof props.onChange === 'function'
        ? (props.onChange as (next: boolean) => void)
        : undefined;
    const action: SystemMenuAction = {
      type: 'action',
      id,
      title: text(props.label) ?? '',
      ...common(props),
      state: checked ? 'on' : 'off',
      ...(props.hasCloseOnSelect === true ? null : {keepsMenuPresented: true}),
    };
    const kept = keep(action, walk);
    if (kept) {
      walk.handlers.set(id, () => onChange?.(!checked));
    }
    return kept;
  }
  if (part === 'DropdownMenuSubMenu') {
    if (hasContent(props.header) || hasContent(props.footer)) {
      throw new NotDescribable(`${name} is a sub-menu with a header or footer`);
    }
    if (typeof props.onOpenChange === 'function') {
      throw new NotDescribable(
        `${name} is a sub-menu with onOpenChange (the system menu sends no open signal)`,
      );
    }
    if (walk.depth > 0) {
      throw new NotDescribable(
        `${name} is a second sub-menu level (system menus nest one level)`,
      );
    }
    walk.depth += 1;
    const children =
      props.hasSpinner === true
        ? [{type: 'loading' as const, id: `${id}.loading`}]
        : rows(props.children as React.ReactNode, id, walk);
    walk.depth -= 1;
    return keep(
      {
        type: 'menu',
        id,
        title: text(props.label) ?? '',
        ...common(props),
        inline: false,
        children,
      },
      walk,
    );
  }
  throw new NotDescribable(
    `${name} is ${part !== undefined ? `a ${part}` : 'a custom component'}, not a menu row part`,
  );
}

function radioGroup(props: AnyProps, id: string, walk: Walk): SystemMenuGroup {
  walk.hasCheckable = true;
  const value = props.value;
  const onChange =
    typeof props.onChange === 'function'
      ? (props.onChange as (next: string) => void)
      : undefined;
  const keepsOpen = props.hasCloseOnSelect === false;
  const children: SystemMenuElement[] = [];
  elementsOf(props.children as React.ReactNode).forEach((node, index) => {
    if (partOf(node) !== 'DropdownMenuRadioItem') {
      throw new NotDescribable(
        `${rowName(node.props, index)} of a radio group is not a radio item`,
      );
    }
    const item = node.props;
    if (item.isHidden === true) {
      return;
    }
    if (hasContent(item.endContent)) {
      throw new NotDescribable(
        `${rowName(item, index)} of a radio group has React endContent`,
      );
    }
    const itemId = `${id}.${index}`;
    const itemValue = item.value;
    const checked = value === itemValue;
    const action = keep<SystemMenuAction>(
      {
        type: 'action',
        id: itemId,
        title: text(item.label) ?? '',
        ...common(item),
        state: checked ? 'on' : 'off',
        ...(keepsOpen ? {keepsMenuPresented: true} : null),
      },
      walk,
    );
    if (!action) {
      return;
    }
    children.push(action);
    walk.handlers.set(itemId, () => {
      if (!checked && typeof itemValue === 'string') {
        onChange?.(itemValue);
      }
    });
  });
  return {
    type: 'menu',
    id,
    title: '',
    inline: true,
    singleSelection: true,
    children,
  };
}

/** The menu as data, or the reason a row needs the JS menu (see the file comment; the reason names the row). */
export function describeMenuOrReason(
  title: string,
  children: React.ReactNode,
  options: DescribeOptions,
):
  | {readonly described: DescribedMenu; readonly reason?: undefined}
  | {readonly described: null; readonly reason: string} {
  const walk: Walk = {
    options,
    handlers: new Map(),
    hasCheckable: false,
    depth: 0,
  };
  try {
    const described = rows(children, 'm', walk);
    const heading =
      options.heading !== undefined && options.heading !== ''
        ? {heading: options.heading}
        : null;
    return {
      described: {
        description: {title, ...heading, children: described},
        handlers: walk.handlers,
        hasCheckable: walk.hasCheckable,
      },
    };
  } catch (error) {
    if (error instanceof NotDescribable) {
      return {described: null, reason: error.message};
    }
    throw error;
  }
}

/** The menu as data, or `null` when any row needs the JS menu (see the file comment). */
export function describeMenu(
  title: string,
  children: React.ReactNode,
  options: DescribeOptions,
): DescribedMenu | null {
  return describeMenuOrReason(title, children, options).described;
}

/** Whether any row of a compound menu is checkable (walks parts only; an unknown component counts as not checkable). */
export function hasCheckableRows(children: React.ReactNode): boolean {
  let found = false;
  const visit = (node: React.ReactNode): void => {
    if (
      found ||
      node === null ||
      node === undefined ||
      typeof node === 'boolean'
    ) {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!React.isValidElement(node)) {
      return;
    }
    const props = node.props as {children?: React.ReactNode};
    if (node.type === React.Fragment) {
      visit(props.children);
      return;
    }
    const part = partOf(node);
    if (
      part === 'DropdownMenuCheckboxItem' ||
      part === 'DropdownMenuRadioGroup' ||
      part === 'DropdownMenuRadioItem'
    ) {
      found = true;
    } else if (part === 'DropdownMenuGroup') {
      visit(props.children);
    }
  };
  visit(children);
  return found;
}

/** A Selector's options as a single-selection menu; `pick(value)` is called for a chosen option. */
export function describeOptions(
  title: string,
  options: ReadonlyArray<{
    readonly value: string;
    readonly label: string;
    readonly isDisabled: boolean;
  }>,
  selected: string | undefined,
  pick: (value: string) => void,
): DescribedMenu {
  const handlers = new Map<string, () => void>();
  const children: SystemMenuAction[] = options.map((option, index) => {
    const id = `o.${index}`;
    handlers.set(id, () => pick(option.value));
    return {
      type: 'action',
      id,
      title: option.label,
      state: option.value === selected ? 'on' : 'off',
      ...(option.isDisabled ? DISABLED : null),
    };
  });
  return {
    description: {
      title,
      children: [
        {
          type: 'menu',
          id: 'o',
          title: '',
          inline: true,
          singleSelection: true,
          children,
        },
      ],
    },
    handlers,
    hasCheckable: true,
  };
}
