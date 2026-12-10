// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconButton keeps its square in a wrapping row (visual audit G7, VA-15): the "variants and sizes" example's HStack
 * wrap="wrap" collapsed every icon-only button to its 16 pt glyph while the height kept the element size. These tests
 * check the press host's resolved box (fixed width = height = the scaled element size, never shrunk), not a device
 * frame.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {HStack} from '../HStack/HStack';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {IconButton} from './IconButton';
import {examples} from './IconButton.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement, textScale = 1) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    {textScale},
  );
  return {tree, a: a as Astryx};
}

const buttons = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button',
  );
const SIDE = {sm: 'elementSm', md: 'elementMd', lg: 'elementLg'} as const;

describe('IconButton: a fixed square that no row can shrink (VA-15)', () => {
  for (const textScale of [1, 3.1]) {
    it(`sm/md/lg in a wrapping HStack: width = height = the scaled element size, flexShrink 0 (text scale ${textScale})`, () => {
      const {tree, a} = render(
        <HStack gap={2} vAlign="center" wrap="wrap">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <IconButton
              key={size}
              id={`b-${size}`}
              label="Approve"
              icon="check"
              size={size}
            />
          ))}
        </HStack>,
        textScale,
      );
      for (const size of ['sm', 'md', 'lg'] as const) {
        const host = buttons(tree.root).find(
          node => node.props.testID === `b-${size}`,
        )!;
        const style = flattenedStyle(host);
        const side = a.scaled(a.tokens.size[SIDE[size]]);
        expect([
          size,
          style.width,
          style.height,
          style.minWidth,
          style.minHeight,
          style.flexShrink,
        ]).toEqual([size, side, side, side, side, 0]);
      }
    });
  }

  it('the "variants and sizes" example: every button is square', () => {
    const example = examples.examples.find(
      item => item.id === 'variants-and-sizes',
    )!;
    const {tree} = render(
      <>{example.render({...example.props} as never, {} as never)}</>,
    );
    const found = buttons(tree.root);
    expect(found).toHaveLength(7);
    for (const host of found) {
      const style = flattenedStyle(host);
      expect(style.width).toBe(style.height);
      expect(style.flexShrink).toBe(0);
    }
  });

  it('with a count: a pill at least as wide as tall that never shrinks', () => {
    const {tree, a} = render(
      <HStack wrap="wrap">
        <IconButton id="c" label="Likes" icon="heart" count={12} />
      </HStack>,
    );
    const style = flattenedStyle(buttons(tree.root)[0]!);
    expect([style.minWidth, style.minHeight, style.flexShrink]).toEqual([
      a.scaled(a.tokens.size.elementMd),
      a.scaled(a.tokens.size.elementMd),
      0,
    ]);
    expect(style.width).toBeUndefined();
  });
});
