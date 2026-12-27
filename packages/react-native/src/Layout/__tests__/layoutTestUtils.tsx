// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/__tests__/layoutTestUtils.tsx
 * @input A B05 element rendered under the test theme
 * @output The resolved theme, a host by test id and its flattened style; checks shared by the B05 tests
 * @position Test helper for the B05 layout family (imported by *.test.tsx only; a `__tests__` path, so the barrel skips it).
 */
import React from 'react';
import {Dimensions, Keyboard, StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {focusableNodes} from '../../../test/a11y';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
  type RenderWithThemeOptions,
} from '../../../test/render';
import {findByTestID, findByText} from '../../../test/tree';
import {resetKeyboardFrameForTesting} from '../../platform/keyboard';
import {Text} from '../../Text/Text';
import {useAstryx, type Astryx} from '../../theme/useAstryx';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** The host Text showing exactly these words, or null. */
export function queryByText(
  root: ReactTestInstance,
  text: string,
): ReactTestInstance | null {
  try {
    return findByText(root, text);
  } catch {
    return null;
  }
}

/** The nearest host (string-typed) descendants of a node, skipping composite wrappers. */
export function hostChildren(node: ReactTestInstance): ReactTestInstance[] {
  const out: ReactTestInstance[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') {
      continue;
    }
    if (typeof child.type === 'string') {
      out.push(child);
    } else {
      out.push(...hostChildren(child));
    }
  }
  return out;
}

/** The nearest host ancestor of a node. */
export function hostParent(node: ReactTestInstance): ReactTestInstance {
  let parent = node.parent;
  while (parent && typeof parent.type !== 'string') {
    parent = parent.parent;
  }
  if (!parent) {
    throw new Error('hostParent: no host ancestor');
  }
  return parent;
}

export interface Rendered {
  tree: ReactTestRenderer;
  a: Astryx;
  host(id?: string): ReactTestInstance;
  style(id?: string): Record<string, unknown>;
  /** A ScrollView host's content container style, flattened. */
  contentStyle(id?: string): Record<string, unknown>;
}

export function render(
  node: React.ReactElement,
  options: RenderWithThemeOptions = {},
): Rendered {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  const host = (id = 'x') => findByTestID(tree.root, id);
  return {
    tree,
    a: a as Astryx,
    host,
    style: id => flattenedStyle(host(id)),
    contentStyle: id =>
      (StyleSheet.flatten(host(id).props.contentContainerStyle) ??
        {}) as Record<string, unknown>,
  };
}

/** `id` → testID + nativeID on the base target; `isHidden` hides it and its subtree without unmounting. */
export function expectBaseProps(
  make: (
    base: {id: string; isHidden?: boolean},
    child: React.ReactElement,
  ) => React.ReactElement,
): void {
  const shown = render(make({id: 'x'}, <Text>Kept</Text>));
  expect(shown.host().props.nativeID).toBe('x');
  expect(shown.style().display).toBeUndefined();
  const hidden = render(make({id: 'x', isHidden: true}, <Text>Kept</Text>));
  expect(hidden.style().display).toBe('none');
  expect(hidden.host().props.accessibilityElementsHidden).toBe(true);
  expect(hidden.host().props.importantForAccessibility).toBe(
    'no-hide-descendants',
  );
  expect(findByText(hidden.tree.root, 'Kept')).toBeTruthy();
}

/** A layout container: not an element, no role, no label; its children stay separate elements. */
export function expectLayoutOnly(node: React.ReactElement, id = 'x'): void {
  const {host, tree} = render(node);
  expect(host(id).props.accessible).not.toBe(true);
  expect(host(id).props.accessibilityRole).toBeUndefined();
  expect(host(id).props.accessibilityLabel).toBeUndefined();
  expect(focusableNodes(tree.root)).toHaveLength(0);
}

/** Re-rendering with other props announces nothing. */
export function expectNoAnnouncement(
  first: React.ReactElement,
  second: React.ReactElement,
): void {
  const tree = renderWithTheme(first);
  act(() => tree.update(themedElement(second)));
  expect(fakeAccessibilityInfo.announcements).toEqual([]);
}

/** Renders with no AstryxProvider at all. */
export function expectRendersWithoutProvider(
  node: React.ReactElement,
  id = 'x',
): void {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  expect(findByTestID(tree!.root, id)).toBeTruthy();
  act(() => tree!.unmount());
}

/** Replaces Keyboard.addListener with a recorder; `emit` sends an event to every current listener of that name. */
/**
 * A fake software keyboard: captures the shared keyboard frame's `Keyboard` listeners (platform/keyboard: one
 * subscription for the whole app, started by the first subscriber after this spy; `resetKeyboardFrameForTesting` drops
 * trees earlier tests left mounted) and emits docked frames — a keyboard `height` tall sitting on the window's bottom.
 */
export function fakeKeyboard(): {
  emit(name: string, height?: number): void;
  count(): number;
  restore(): void;
} {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    name: string,
    listener: (event: unknown) => void,
  ) => {
    const set = listeners.get(name) ?? new Set();
    set.add(listener);
    listeners.set(name, set);
    return {remove: () => set.delete(listener)};
  }) as unknown as typeof Keyboard.addListener);
  resetKeyboardFrameForTesting();
  const windowHeight = Dimensions.get('window').height;
  return {
    emit(name, height = 0) {
      act(() => {
        for (const listener of listeners.get(name) ?? []) {
          listener({
            endCoordinates: {
              height,
              screenX: 0,
              screenY: windowHeight - height,
              width: Dimensions.get('window').width,
            },
            duration: 0,
          });
        }
      });
    },
    count: () =>
      [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
    restore: () => {
      spy.mockRestore();
      resetKeyboardFrameForTesting();
    },
  };
}
