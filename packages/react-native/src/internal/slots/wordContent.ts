// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Which slot content is words (or a labelled button) and which components only group content: a row (Item) moves
 * such end content under its label at accessibility sizes instead of squeezing the label until it breaks mid-word.
 * Components mark themselves (`markWordContent`, `markGroupContent`) so a reader never imports them: Item would
 * otherwise pull Button and Timestamp into every list just to compare element types.
 */
import React from 'react';
import {View} from 'react-native';

const wordComponents = new WeakSet<object>();
const groupComponents = new WeakSet<object>([View as object]);

/** A component drawn as words or a labelled button (Text, Badge, Timestamp, Button). */
export function markWordContent(component: object): void {
  wordComponents.add(component);
}

/** A component that only lays out its children (Stack): it counts as words when everything in it does. */
export function markGroupContent(component: object): void {
  groupComponents.add(component);
}

/**
 * Whether `node` is words: a marked word component, or a View, fragment or marked group holding only words (null,
 * false and undefined children dropped — a badge shown only when there is something unread). Plain strings are not.
 */
export function isWordContent(node: React.ReactNode): boolean {
  if (!React.isValidElement(node)) {
    return false;
  }
  const type = node.type as unknown;
  if (
    typeof type === 'function' ||
    (typeof type === 'object' && type !== null)
  ) {
    if (wordComponents.has(type as object)) {
      return true;
    }
    if (!groupComponents.has(type as object)) {
      return false;
    }
  } else if (type !== React.Fragment) {
    return false;
  }
  const children = React.Children.toArray(
    (node.props as {children?: React.ReactNode}).children,
  );
  return children.length > 0 && children.every(isWordContent);
}
