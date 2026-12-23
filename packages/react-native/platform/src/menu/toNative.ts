// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's SystemMenuDescription → the JSON the iOS host parses (ios/menu/AstryxSystemMenu.mm). Icons become SF
 * Symbol names (`image`); everything else keeps its meaning:
 *   {t: 'action', id, title, subtitle?, image?, glyph?, state?: 'on'|'off', destructive?, disabled?, keepsMenuPresented?}
 *   {t: 'menu', id, title, subtitle?, image?, inline, singleSelection?, size?: 'small'|'medium', disabled?, children: [...]}
 * `glyph` (an emoji or short text) is sent only when the row has no SF Symbol: the host renders it to an image.
 *   {t: 'loading', id}
 * The root is {title, heading?, children}; `heading` is drawn as the menu title, `title` is not. Optional fields are omitted rather than sent as false or empty.
 */
import type {
  SystemMenuAction,
  SystemMenuDescription,
  SystemMenuElement,
  SystemMenuGroup,
} from './types';
import {sfSymbolFor} from './symbols';
import {reportUnknownProps} from '../warnings';

export type NativeMenuJSONElement =
  | {
      t: 'action';
      id: string;
      title: string;
      subtitle?: string;
      image?: string;
      glyph?: string;
      state?: 'on' | 'off';
      destructive?: true;
      disabled?: true;
      keepsMenuPresented?: true;
    }
  | {
      t: 'menu';
      id: string;
      title: string;
      subtitle?: string;
      image?: string;
      inline: boolean;
      singleSelection?: true;
      size?: 'small' | 'medium';
      disabled?: true;
      children: NativeMenuJSONElement[];
    }
  | {t: 'loading'; id: string};

export interface NativeMenuJSON {
  title: string;
  heading?: string;
  children: NativeMenuJSONElement[];
}

function element(
  node: SystemMenuElement,
  symbols: Readonly<Record<string, string>> | undefined,
): NativeMenuJSONElement {
  if (node.type === 'loading') {
    return {t: 'loading', id: node.id};
  }
  const image = sfSymbolFor(node.icon, symbols);
  const shared = {
    id: node.id,
    title: node.title,
    ...(node.subtitle !== undefined ? {subtitle: node.subtitle} : null),
    ...(image !== undefined ? {image} : null),
    ...(isDisabledOf(node) === true ? {disabled: true as const} : null),
  };
  if (node.type === 'menu') {
    return {
      t: 'menu',
      ...shared,
      inline: node.inline,
      ...(node.singleSelection === true
        ? {singleSelection: true as const}
        : null),
      ...(node.inline && node.elementSize !== undefined
        ? {size: node.elementSize}
        : null),
      children: node.children.map(child => element(child, symbols)),
    };
  }
  return {
    t: 'action',
    ...shared,
    ...(image === undefined && node.glyph !== undefined && node.glyph !== ''
      ? {glyph: node.glyph}
      : null),
    ...(node.state !== undefined ? {state: node.state} : null),
    ...(isDestructiveOf(node) === true ? {destructive: true as const} : null),
    ...(node.keepsMenuPresented === true
      ? {keepsMenuPresented: true as const}
      : null),
  };
}

export function toNativeMenu(
  menu: SystemMenuDescription,
  symbols?: Readonly<Record<string, string>>,
): NativeMenuJSON {
  return {
    title: menu.title,
    ...(menu.heading !== undefined ? {heading: menu.heading} : null),
    children: menu.children.map(child => element(child, symbols)),
  };
}

/** The menu node's disabled flag (`isDisabled`). */
function isDisabledOf(
  node: SystemMenuAction | SystemMenuGroup,
): boolean | undefined {
  if (__DEV__) {
    reportUnknownProps(
      node.type === 'menu' ? 'SystemMenuView menu' : 'SystemMenuView action',
      node,
    );
  }
  let value = node.isDisabled;
  return value;
}

/** The menu action's destructive flag (`isDestructive`). */
function isDestructiveOf(node: SystemMenuAction): boolean | undefined {
  let value = node.isDestructive;
  return value;
}
