// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativeCapsule: the pieces' geometry (round caps, a middle spanning between them, never shorter than one circle) and
 * its paint (a translucent colour's alpha once, on the box, as the pieces overlap; opaque and unreadable colours as
 * given; the box itself never painted).
 */
import React from 'react';
import {Animated, StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {capsuleGeometry, middleSpansCaps} from '../../test/capsule';
import {NativeCapsule, splitAlpha} from './nativeCapsule';

const mount = (color: string, length = 40) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <NativeCapsule
        axis="x"
        offset={new Animated.Value(10)}
        length={new Animated.Value(length)}
        thickness={8}
        color={color}
        style={{backgroundColor: '#ff0000ff'}}
        testID="cap"
      />,
    );
  });
  const box = tree.root.findAll(
    node => typeof node.type === 'string' && node.props.testID === 'cap',
  )[0]!;
  return {tree, box, pieces: box.children as ReactTestInstance[]};
};
const flat = (node: ReactTestInstance) =>
  StyleSheet.flatten(node.props.style) as Record<string, unknown>;

describe('NativeCapsule', () => {
  it('splitAlpha reads hex (3, 4, 6, 8 digits) and rgb()/rgba(); anything else is null', () => {
    expect(splitAlpha('#1111127f')).toEqual({
      opaque: '#111112',
      alpha: 0x7f / 255,
    });
    expect(splitAlpha('#abc')).toEqual({opaque: '#aabbcc', alpha: 1});
    expect(splitAlpha('#abc8')).toEqual({opaque: '#aabbcc', alpha: 0x88 / 255});
    expect(splitAlpha('rgba(10, 20, 30, 0.25)')).toEqual({
      opaque: '#0a141e',
      alpha: 0.25,
    });
    expect(splitAlpha('red')).toBeNull();
  });

  it('a translucent colour: the pieces get its opaque RGB, the box its alpha (composited once: Android offscreen)', () => {
    const {box, pieces} = mount('#1111127f');
    expect(pieces.map(piece => flat(piece).backgroundColor)).toEqual([
      '#111112',
      '#111112',
      '#111112',
    ]);
    expect(flat(box).opacity).toBeCloseTo(0x7f / 255, 5);
    expect(box.props.needsOffscreenAlphaCompositing).toBe(true);
  });

  it('an opaque colour is painted as given, no box opacity; the box itself is never painted (a style background is ignored)', () => {
    const {box, pieces} = mount('#1b1b1bff');
    expect(pieces.map(piece => flat(piece).backgroundColor)).toEqual([
      '#1b1b1bff',
      '#1b1b1bff',
      '#1b1b1bff',
    ]);
    expect(flat(box).opacity).toBeUndefined();
    expect(box.props.needsOffscreenAlphaCompositing).toBeUndefined();
    expect(flat(box).backgroundColor).toBe('transparent');
  });

  it('geometry: round caps at both ends, the middle spanning between their centres', () => {
    const {box} = mount('#000000ff', 40);
    const at = capsuleGeometry(box, 8);
    expect([at.offset, at.length]).toEqual([10, 40]);
    expect(middleSpansCaps(at, 8)).toBe(true);
  });

  it('a length below the thickness draws one circle (the end cap stays on the start cap: no 2t blob)', () => {
    const {box} = mount('#000000ff', 0);
    const at = capsuleGeometry(box, 8);
    expect([at.offset, at.length]).toEqual([10, 8]);
    expect(at.middle.scale).toBeLessThan(0.01);
  });
});
