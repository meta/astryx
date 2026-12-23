// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The modal host's screen-edge gutter (visual audit G2, VA-2, manually-reported): a Dialog or AlertDialog surface keeps
 * the layout's `space.s4` gutter inside the safe area on both sides, so it never runs edge to edge. These tests check
 * the padding the content area sets around the surface (the gutter the surface is laid out in), not a device frame.
 */
import React from 'react';
import {Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../../test/render';
import {findByTestID} from '../../../test/tree';
import {AlertDialog} from '../../AlertDialog/AlertDialog';
import {InsetsProvider, type Insets4} from '../../platform/insets';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import {Dialog} from '../Dialog';
import {inlinePadding} from './ModalHost';

const s4 = neutralTheme.light.space.s4;
const PORTRAIT: Insets4 = {top: 62, right: 0, bottom: 34, left: 0};
const LANDSCAPE: Insets4 = {top: 0, right: 62, bottom: 21, left: 62};

/** The content area: the scrim's sibling that holds the surface. */
function contentArea(tree: ReactTestRenderer, id: string): ReactTestInstance {
  let node: ReactTestInstance | null = findByTestID(tree.root, id).parent;
  while (
    node &&
    !(typeof node.type === 'string' && node.props.pointerEvents === 'box-none')
  ) {
    node = node.parent;
  }
  return node!;
}

const surfaces: [string, (insets: Insets4) => React.ReactElement, string][] = [
  [
    'Dialog',
    insets => (
      <InsetsProvider insets={insets}>
        <Dialog id="d" isOpen onOpenChange={() => undefined}>
          <Text>Body</Text>
        </Dialog>
      </InsetsProvider>
    ),
    'd',
  ],
  [
    'AlertDialog',
    insets => (
      <InsetsProvider insets={insets}>
        <AlertDialog
          id="a"
          isOpen
          onOpenChange={() => undefined}
          onAction={() => undefined}
          title="Delete item?"
          description="Gone for good."
          actionLabel="Delete"
        />
      </InsetsProvider>
    ),
    'a',
  ],
];

describe('ModalHost: the safe-area inset and the layout gutter add up', () => {
  for (const [name, element, id] of surfaces) {
    it(`${name}: space.s4 inside the safe area on both sides, portrait and landscape`, () => {
      for (const insets of [
        PORTRAIT,
        LANDSCAPE,
        {top: 0, right: 0, bottom: 0, left: 0},
      ]) {
        const tree = renderWithTheme(element(insets));
        const style = flattenedStyle(contentArea(tree, id));
        expect([name, insets, style.paddingLeft, style.paddingRight]).toEqual([
          name,
          insets,
          insets.left + s4,
          insets.right + s4,
        ]);
        // Top and bottom stay the inset (the surface centres between them).
        expect([style.paddingTop, style.paddingBottom]).toEqual([
          insets.top,
          insets.bottom,
        ]);
        // No shorthand is left to fight the sides.
        expect(
          style.paddingHorizontal === undefined ||
            style.paddingHorizontal === s4,
        ).toBe(true);
        act(() => tree.unmount());
      }
    });
  }

  it('fullscreen Dialog: no gutter, only the inset (the surface fills the window)', () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={LANDSCAPE}>
        <Dialog
          id="d"
          isOpen
          variant="fullscreen"
          onOpenChange={() => undefined}>
          <Text>Body</Text>
        </Dialog>
      </InsetsProvider>,
    );
    const style = flattenedStyle(contentArea(tree, 'd'));
    expect([style.paddingLeft, style.paddingRight]).toEqual([
      LANDSCAPE.left,
      LANDSCAPE.right,
    ]);
  });

  it('inlinePadding: a side reads paddingLeft/Right, then paddingHorizontal, then padding', () => {
    expect(inlinePadding({paddingHorizontal: 16}, 10, 20)).toEqual({
      paddingLeft: 26,
      paddingRight: 36,
    });
    expect(inlinePadding([{padding: 8}, {paddingRight: 4}], 0, 0)).toEqual({
      paddingLeft: 8,
      paddingRight: 4,
    });
    expect(inlinePadding({}, 3, 5)).toEqual({paddingLeft: 3, paddingRight: 5});
  });
});
