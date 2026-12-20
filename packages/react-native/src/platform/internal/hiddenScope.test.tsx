// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The hidden scope: the library's Pressable takes no keyboard focus inside a hidden library subtree, and an inner scope
 * that is not hidden does not undo an outer one. These tests check the props the view tree sets, not a device's focus
 * order.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {HiddenScope, hiddenSubtreeProps} from './hiddenScope';
import {Pressable} from '../Pressable';

/** The press target's focusable and accessible props (on Android an accessible view is focusable). */
function focusableOf(tree: ReactTestRenderer): unknown {
  const host = tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onResponderRelease === 'function',
  )[0]!;
  return host.props.focusable === false && host.props.accessible === false
    ? false
    : true;
}

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

describe('hiddenScope', () => {
  it('outside a scope, and in one that is not hidden, the Pressable keeps its own focusable', () => {
    expect(
      focusableOf(render(<Pressable onPress={() => undefined} />)),
    ).not.toBe(false);
    expect(
      focusableOf(
        render(
          <HiddenScope isHidden={false}>
            <Pressable onPress={() => undefined} />
          </HiddenScope>,
        ),
      ),
    ).not.toBe(false);
  });

  it('in a hidden scope the Pressable is not focusable, also under an inner scope that is not hidden', () => {
    expect(
      focusableOf(
        render(
          <HiddenScope isHidden>
            <Pressable onPress={() => undefined} />
          </HiddenScope>,
        ),
      ),
    ).toBe(false);
    expect(
      focusableOf(
        render(
          <HiddenScope isHidden>
            <HiddenScope isHidden={false}>
              <Pressable onPress={() => undefined} />
            </HiddenScope>
          </HiddenScope>,
        ),
      ),
    ).toBe(false);
  });

  it('hiddenSubtreeProps hides from VoiceOver and TalkBack only while hidden', () => {
    expect(hiddenSubtreeProps(true)).toEqual({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    expect(hiddenSubtreeProps(false)).toEqual({
      accessibilityElementsHidden: false,
      importantForAccessibility: 'auto',
    });
  });
});
