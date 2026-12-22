// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/composition.tsx
 * @input A parent's slot children
 * @output Per-child position context (`withPositions`, `usePosition`) and the development slot check (known non-parts
 *   only: an app's own wrapper component passes)
 * @position Composition mechanics for compound components (rn-library.md section 3.2, A §2.2): a parent passes
 *   position through a per-child context provider, never by cloning children with injected props.
 */
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  SectionList,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

export interface Position {
  readonly index: number;
  readonly count: number;
}

export const PositionContext = React.createContext<Position | null>(null);
PositionContext.displayName = 'AstryxPositionContext';

/**
 * A collection's rows (List, TreeList) get their position apart from a group's, in two parts, so a row renders again
 * only for what it reads: its index from `RowIndexContext` (one provider per row, a number) and the row count from
 * `RowCountContext` (one provider per collection). `useRowIndex()` reads the index alone, so a row part that draws from
 * its index (ListItem's divider) is not drawn again when rows are added or removed after it; `useRowPosition()` joins
 * both. A row resets `PositionContext`, so an owner group's position does not reach the parts inside it, and a group
 * inside a row provides its own.
 */
export const RowIndexContext = React.createContext<number | null>(null);
RowIndexContext.displayName = 'AstryxRowIndexContext';
export const RowCountContext = React.createContext<number>(0);
RowCountContext.displayName = 'AstryxRowCountContext';

/** The position the nearest `withPositions` parent gave this part, or null outside one (a collection row is not a group). */
export function usePosition(): Position | null {
  return React.useContext(PositionContext);
}

/** The index of the collection row this part sits in (List, TreeList), or null outside one; reads no count. */
export function useRowIndex(): number | null {
  return React.useContext(RowIndexContext);
}

/** The collection row's index and the collection's row count, or null outside a row. */
export function useRowPosition(): Position | null {
  const index = React.useContext(RowIndexContext);
  const count = React.useContext(RowCountContext);
  return React.useMemo(
    () => (index === null ? null : {index, count}),
    [index, count],
  );
}

/**
 * Wraps each child of a slot in a `PositionContext` provider. `count` is the number of children
 * `React.Children.toArray` keeps (null, undefined and booleans are dropped); keys are preserved.
 */
export function withPositions(children: React.ReactNode): React.ReactNode {
  const items = React.Children.toArray(children);
  const count = items.length;
  return items.map((child, index) => {
    const key =
      React.isValidElement(child) && child.key != null
        ? child.key
        : `position-${index}`;
    return (
      <PositionContext.Provider key={key} value={{index, count}}>
        {child}
      </PositionContext.Provider>
    );
  });
}

/** Static marker a part sets: `DropdownMenuItem.astryxPart = 'DropdownMenuItem'`. */
export type WithAstryxPart<T> = T & {astryxPart: string};

/** The `astryxPart` marker of an element's type, if it has one. */
export function astryxPartOf(element: React.ReactElement): string | undefined {
  const type = element.type as unknown;
  if (
    (typeof type === 'function' ||
      (typeof type === 'object' && type !== null)) &&
    'astryxPart' in type
  ) {
    const part = (type as {astryxPart?: unknown}).astryxPart;
    return typeof part === 'string' ? part : undefined;
  }
  return undefined;
}

const warnedSlots = new Set<string>();

/** Test helper: forgets which owner/slot pairs already warned. */
export function resetSlotWarnings(): void {
  warnedSlots.clear();
}

/**
 * React Native's own primitives: never a library part, so a slot that holds one directly is known to be wrong. Leaves out
 * exports React Native marks deprecated (reading them logs a warning in the app).
 */
let primitives: ReadonlySet<unknown> | undefined;

/**
 * React Native primitives the library itself may not import (repository policy: press targets go through
 * platform/Pressable, React Native's Modal only in the listed covering surfaces), so they are known by the name React
 * Native gives them instead of by identity: the `displayName` set on Pressable (a memo), Modal, TouchableOpacity and
 * TouchableHighlight, and the function name of TouchableWithoutFeedback (none). The library's own Pressable sets no
 * `displayName`, so it still passes as a component that may render a part.
 */
const UNIMPORTED_PRIMITIVES: ReadonlySet<string> = new Set([
  'Modal',
  'Pressable',
  'TouchableHighlight',
  'TouchableOpacity',
  'TouchableWithoutFeedback',
]);

function primitiveName(type: unknown): string | undefined {
  if (
    typeof type !== 'function' &&
    (typeof type !== 'object' || type === null)
  ) {
    return undefined;
  }
  const displayName = (type as {displayName?: unknown}).displayName;
  if (typeof displayName === 'string') {
    return displayName;
  }
  const name =
    typeof type === 'function' ? (type as {name?: unknown}).name : undefined;
  return typeof name === 'string' && name.startsWith('Touchable')
    ? name
    : undefined;
}

function isPrimitive(type: unknown): boolean {
  if (typeof type === 'string') {
    return true;
  }
  primitives ??= new Set<unknown>([
    ActivityIndicator,
    FlatList,
    Image,
    KeyboardAvoidingView,
    ScrollView,
    SectionList,
    Switch,
    Text,
    TextInput,
    View,
  ]);
  if (primitives.has(type)) {
    return true;
  }
  const name = primitiveName(type);
  return name !== undefined && UNIMPORTED_PRIMITIVES.has(name);
}

type SlotEntry =
  {kind: 'element'; element: React.ReactElement} | {kind: 'text'};

function collectEntries(
  children: React.ReactNode,
  into: SlotEntry[],
): SlotEntry[] {
  React.Children.forEach(children, child => {
    if (typeof child === 'string' || typeof child === 'number') {
      if (String(child).trim() !== '') {
        into.push({kind: 'text'});
      }
      return;
    }
    if (!React.isValidElement(child)) {
      return;
    }
    if (child.type === React.Fragment) {
      collectEntries(
        (child.props as {children?: React.ReactNode}).children,
        into,
      );
    } else {
      into.push({kind: 'element', element: child});
    }
  });
  return into;
}

export interface SlotCheckOptions {
  /**
   * `'accept'` (default): an element whose type the library does not know (an app's own component, which may render a
   * documented part) passes. `'reject'`: only documented parts pass, for a slot the owner reads statically from the
   * elements' props (StackHeader), where a wrapper's parts never arrive.
   */
  readonly wrappers?: 'accept' | 'reject';
}

/**
 * The `astryxComponent` marker of an element's type: a library component that is not a compound part (Item). Read only
 * by the development slot checks, never for behaviour.
 */
function astryxComponentOf(element: React.ReactElement): string | undefined {
  const type = element.type as unknown;
  if (
    (typeof type === 'function' ||
      (typeof type === 'object' && type !== null)) &&
    'astryxComponent' in type
  ) {
    const name = (type as {astryxComponent?: unknown}).astryxComponent;
    return typeof name === 'string' ? name : undefined;
  }
  return undefined;
}

/**
 * `__DEV__` only: warns once per owner and slot when a content slot holds something known not to be one of its
 * documented parts: raw text, a host element or React Native primitive (View, Text, Pressable…), or another library
 * part or component (an `astryxPart` not in `parts`, or an `astryxComponent` marker such as Item's). An app's own component passes silently, since it may render a documented
 * part (`function PastOrderRow() { return <ListItem … /> }`), unless `wrappers: 'reject'`. Fragments are looked
 * through. A warning, not a throw: React platforms may accept the wider form, which other platforms cannot express.
 */
export function checkSlotChildren(
  owner: string,
  slot: string,
  children: React.ReactNode,
  parts: readonly string[],
  options?: SlotCheckOptions,
): void {
  if (!__DEV__) {
    return;
  }
  const id = `${owner}.${slot}`;
  if (warnedSlots.has(id)) {
    return;
  }
  const names: string[] = [];
  for (const entry of collectEntries(children, [])) {
    if (entry.kind === 'text') {
      names.push('text');
      continue;
    }
    const {element} = entry;
    const part = astryxPartOf(element);
    if (part !== undefined) {
      if (!parts.includes(part)) {
        names.push(part);
      }
    } else if (astryxComponentOf(element) !== undefined) {
      names.push(astryxComponentOf(element) as string);
    } else if (isPrimitive(element.type) || options?.wrappers === 'reject') {
      names.push(describeType(element.type));
    }
  }
  if (names.length === 0) {
    return;
  }
  warnedSlots.add(id);
  console.warn(
    `${owner}: the ${slot} slot holds ${[...new Set(names)].join(', ')}; it is documented to hold ${parts.join(', ')}.`,
  );
}

/**
 * `__DEV__` only: whether a slot child is known not to be a documented member, by the rule `checkSlotChildren`
 * follows (for an owner whose members are matched by type, not only by `astryxPart`).
 */
export function isKnownNonMember(
  element: React.ReactElement,
  isMember: (element: React.ReactElement) => boolean,
): boolean {
  if (isMember(element)) {
    return false;
  }
  return (
    astryxPartOf(element) !== undefined ||
    astryxComponentOf(element) !== undefined ||
    isPrimitive(element.type)
  );
}

function describeType(type: unknown): string {
  if (typeof type === 'string') {
    return `<${type}>`;
  }
  if (typeof type === 'function') {
    return (
      (type as {displayName?: string; name?: string}).displayName ??
      (type as {name?: string}).name ??
      'an unnamed component'
    );
  }
  if (typeof type === 'object' && type !== null && 'displayName' in type) {
    return String((type as {displayName?: unknown}).displayName);
  }
  return 'an unknown element';
}
