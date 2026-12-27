// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DockChrome's paints: the top separator only on the drawn paints (the platform's glass and material views carry their
 * own rim), and solid whenever glass would meet another material (the keyboard, a sheet).
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {DockChrome} from './chrome';
import {OverMaterialContext} from '../../internal/overMaterial';
import type {
  GlassPaintOptions,
  GlassPaintState,
} from '../../platform/capabilities/GlassSurface';

let mockNextPaint: GlassPaintState = {paint: 'translucent', opaqueReason: null};
const mockAsked: GlassPaintOptions[] = [];
jest.mock('../../platform/capabilities/GlassSurface', () => {
  const actual = jest.requireActual('../../platform/capabilities/GlassSurface');
  return {
    ...actual,
    useGlassPaint: (options: GlassPaintOptions) => {
      mockAsked.push(options);
      return options.material === 'opaque'
        ? {paint: 'opaque', opaqueReason: 'choice'}
        : mockNextPaint;
    },
  };
});

function mount(node: React.ReactElement): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  return tree;
}
const edgeOf = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => node.props.testID === 'c-edge' && typeof node.type === 'string',
  );

describe('DockChrome', () => {
  beforeEach(() => {
    mockAsked.length = 0;
  });

  it('no drawn separator over the platform glass or material view (they carry their own rim); one on the drawn paints', () => {
    for (const paint of ['glass', 'native'] as const) {
      mockNextPaint = {paint, opaqueReason: null};
      const tree = mount(<DockChrome chrome="glass" testID="c" />);
      expect(edgeOf(tree)).toHaveLength(0);
      act(() => tree.unmount());
    }
    mockNextPaint = {paint: 'translucent', opaqueReason: null};
    const drawn = mount(<DockChrome chrome="glass" testID="c" />);
    expect(edgeOf(drawn)).toHaveLength(1);
    act(() => drawn.unmount());
  });

  it('solid (opaque paint, its separator) while the keyboard covers the frame, inside a sheet, or when asked', () => {
    mockNextPaint = {paint: 'glass', opaqueReason: null};
    const keyboard = mount(
      <DockChrome chrome="glass" isOverKeyboard testID="c" />,
    );
    expect(mockAsked[mockAsked.length - 1]).toMatchObject({material: 'opaque'});
    expect(edgeOf(keyboard)).toHaveLength(1);
    act(() => keyboard.unmount());
    const sheet = mount(
      <OverMaterialContext.Provider value>
        <DockChrome chrome="glass" testID="c" />
      </OverMaterialContext.Provider>,
    );
    expect(mockAsked[mockAsked.length - 1]).toMatchObject({material: 'opaque'});
    act(() => sheet.unmount());
    const atRest = mount(<DockChrome chrome="glass" testID="c" />);
    expect(mockAsked[mockAsked.length - 1]).toMatchObject({
      material: 'material',
    });
    expect(edgeOf(atRest)).toHaveLength(0);
    act(() => atRest.unmount());
  });
});
