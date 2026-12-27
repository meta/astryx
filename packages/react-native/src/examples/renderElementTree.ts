// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
// eslint-disable-next-line @astryx/no-internal-barrel-import -- an element tree names any public component by its exported name, so it resolves names against the whole public surface
import * as library from '../index';
import type {ElementRegistry, ElementTreeNode} from './types';

export function isElementTreeNode(value: unknown): value is ElementTreeNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as {__element?: unknown}).__element === 'string'
  );
}

/** Every `__element` name inside a value, depth-first. */
export function elementNames(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(elementNames);
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  const names = isElementTreeNode(value) ? [value.__element] : [];
  return [...names, ...Object.values(value).flatMap(elementNames)];
}

function convertValue(
  value: unknown,
  registry: ElementRegistry,
  key?: React.Key,
): unknown {
  if (isElementTreeNode(value)) {
    const type = registry[value.__element];
    if (
      typeof type !== 'function' &&
      (typeof type !== 'object' || type === null)
    ) {
      throw new Error(
        `renderElementTree: unknown element "${value.__element}" (not exported by @astryxdesign/react-native)`,
      );
    }
    const props: Record<string, unknown> = {};
    for (const [name, prop] of Object.entries(value.props ?? {})) {
      props[name] = convertValue(prop, registry);
    }
    if (key !== undefined) {
      props.key = key;
    }
    const children =
      value.children === undefined
        ? []
        : [renderElementTree(value.children, registry)];
    return React.createElement(type as React.ElementType, props, ...children);
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => convertValue(item, registry, index));
  }
  return value;
}

/**
 * Converts a manifest `demoDefaults` element tree (`{__element, props, children}`, arrays, strings,
 * numbers) into React nodes. Names resolve against the library's root barrel; an unknown name throws.
 * `registry` replaces the barrel (tests, or a doc-site composition with extra parts).
 */
export function renderElementTree(
  node: unknown,
  registry: ElementRegistry = library as ElementRegistry,
): React.ReactNode {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return null;
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((item, index) =>
      convertValue(item, registry, index),
    ) as React.ReactNode;
  }
  if (isElementTreeNode(node)) {
    return convertValue(node, registry) as React.ReactNode;
  }
  throw new Error(
    `renderElementTree: unsupported node ${JSON.stringify(node)}`,
  );
}
