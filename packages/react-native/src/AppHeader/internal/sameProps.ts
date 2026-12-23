// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Structural equality of a component's props, for `React.memo` (AppHeader's variants): primitives by value (`Object.is`),
 * functions and class instances (Animated values, refs, scroll sources) by identity, plain arrays and objects member by
 * member, React elements by type, key and props. An app that re-renders with new arrays or objects of the same items
 * (a store update re-rendering the screen: `search={{…}}`, `mark={<Mark />}`, item arrays rebuilt) then does not re-render
 * the header, whose every part otherwise redoes its work. Past MAX_DEPTH levels values compare by identity, so a cyclic
 * or very deep value never recurses without end (it just re-renders). A `ref` (a prop, or an element's) compares by
 * identity at any level: a new ref object must be attached even when it holds what the old one held. As with
 * `React.memo`'s own comparison, a plain object the app mutates in place, or swaps for an equal one it later mutates,
 * is not seen: hand the header a new value when its content changes.
 */
import React from 'react';

const MAX_DEPTH = 8;

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function same(a: unknown, b: unknown, depth: number): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    a === null ||
    b === null ||
    depth >= MAX_DEPTH
  ) {
    return false;
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (!same(a[i], b[i], depth + 1)) {
        return false;
      }
    }
    return true;
  }
  if (Array.isArray(b)) {
    return false;
  }
  if (React.isValidElement(a) || React.isValidElement(b)) {
    if (!React.isValidElement(a) || !React.isValidElement(b)) {
      return false;
    }
    return (
      a.type === b.type && a.key === b.key && same(a.props, b.props, depth + 1)
    );
  }
  if (!isPlainObject(a) || !isPlainObject(b)) {
    return false;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) {
      return false;
    }
    const left = (a as Record<string, unknown>)[key];
    const right = (b as Record<string, unknown>)[key];
    if (
      key === 'ref' ? !Object.is(left, right) : !same(left, right, depth + 1)
    ) {
      return false;
    }
  }
  return true;
}

/** Whether two props objects are structurally the same (the `React.memo` comparator). */
export function sameProps<P extends object>(
  previous: Readonly<P>,
  next: Readonly<P>,
): boolean {
  return same(previous, next, 0);
}
