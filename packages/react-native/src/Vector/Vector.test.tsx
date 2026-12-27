// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import type {
  VectorSceneGroup,
  VectorSceneShape,
} from '../../platform/src/index';
import {
  mockPlatform,
  resetPlatformForTesting,
} from '../../platform/src/testing/index';
import {createRecordingPlatform} from '../../test/capabilities';
import {renderWithTheme} from '../../test/render';
import {findByTestID, queryByTestID} from '../../test/tree';
import {
  CLOSE,
  CUBIC,
  formatPath,
  LINE,
  MOVE,
  parsePath,
  pathBounds,
  QUAD,
  sector,
  smoothLine,
} from './internal/path';
import {encodeScene, wireColor} from './internal/encode';
import type {VectorNode} from './scene';
import {Vector} from './Vector';
import {resetSceneVersionWarningForTesting} from './internal/sceneVersion';

afterEach(() => {
  resetPlatformForTesting();
  resetSceneVersionWarningForTesting();
});

describe('parsePath', () => {
  it('normalises relative commands, implicit lines after M and H/V', () => {
    expect(parsePath('m10 10 5 5h5v-5z')).toEqual([
      MOVE,
      10,
      10,
      LINE,
      15,
      15,
      LINE,
      20,
      15,
      LINE,
      20,
      10,
      CLOSE,
    ]);
  });
  it('reflects control points for S and T', () => {
    expect(parsePath('M0 0C0 10 10 10 10 0S20 -10 20 0')).toEqual([
      MOVE,
      0,
      0,
      CUBIC,
      0,
      10,
      10,
      10,
      10,
      0,
      CUBIC,
      10,
      -10,
      20,
      -10,
      20,
      0,
    ]);
    expect(parsePath('M0 0Q5 10 10 0T20 0')).toEqual([
      MOVE,
      0,
      0,
      QUAD,
      5,
      10,
      10,
      0,
      QUAD,
      15,
      -10,
      20,
      0,
    ]);
  });
  it('turns arcs into cubics ending exactly at the end point, with compact flags', () => {
    const p = parsePath('M0 0a10 10 0 016 6');
    expect(p[p.length - 2]).toBe(6);
    expect(p[p.length - 1]).toBe(6);
    expect(p[3]).toBe(CUBIC);
    const half = parsePath('M-10 0A10 10 0 0 1 10 0');
    // A half circle: two quarter segments, through the top (y = -10).
    expect(half.filter(v => v === CUBIC)).toHaveLength(2);
    expect(half[3 + 6]).toBeCloseTo(-10, 5);
  });
  it('reads exponents and numbers run together', () => {
    expect(parsePath('M1e1-2.5L.5.5-1-1')).toEqual([
      MOVE,
      10,
      -2.5,
      LINE,
      0.5,
      0.5,
      LINE,
      -1,
      -1,
    ]);
  });
  it('rejects data that does not parse', () => {
    expect(() => parsePath('L10 10 x')).toThrow(
      expect.objectContaining({name: 'PathSyntaxError'}),
    );
    expect(() => parsePath('10 10')).toThrow(
      expect.objectContaining({name: 'PathSyntaxError'}),
    );
    expect(() => parsePath('M0 0L5')).toThrow(
      expect.objectContaining({name: 'PathSyntaxError'}),
    );
  });
  it('keeps the parse error message', () => {
    expect(() => parsePath('L10 10 x')).toThrow(
      expect.objectContaining({
        name: 'PathSyntaxError',
        message: 'Unexpected "x" at 7 in path data',
      }),
    );
    expect(() => parsePath('10 10')).toThrow(
      new Error('Path data must start with a command'),
    );
  });
  it('round-trips through formatPath and measures bounds', () => {
    const p = parsePath('M0 0L10 0L10 5Z');
    expect(formatPath(p)).toBe('M0 0L10 0L10 5Z');
    expect(pathBounds(p)).toEqual({x: 0, y: 0, width: 10, height: 5});
  });
});

describe('builders', () => {
  it('smoothLine never overshoots monotone data', () => {
    const pts = [0, 0, 10, 10, 10, 20].map((y, x) => ({x: x * 10, y}));
    const b = pathBounds(parsePath(smoothLine(pts)));
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(20);
  });
  it('sector closes a ring slice', () => {
    expect(sector(0, 0, 5, 10, 0, Math.PI / 2).endsWith('Z')).toBe(true);
  });
});

describe('encodeScene', () => {
  it('writes version 1 with compact paths and wire colors, defaults left out', () => {
    const json = encodeScene({
      viewBox: [0, 0, 10, 10],
      fit: 'none',
      alignX: 'start',
      shapes: [
        {
          d: 'M0 0L10 10',
          stroke: '#ff0000',
          strokeWidth: 2,
          strokeCap: 'round',
          dash: [2, 2],
          nonScalingStroke: true,
        },
        {
          d: 'M0 0H10V10Z',
          fill: {
            type: 'linear',
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              {offset: 1, color: '#00f'},
              {offset: 0, color: '#0000ff00'},
            ],
          },
          fillRule: 'evenodd',
          opacity: 0.5,
        },
        {d: 'M0 0L1 1'},
      ],
    });
    expect(json).toMatchObject({
      version: 1,
      viewBox: [0, 0, 10, 10],
      fit: 'none',
      alignX: 0,
      alignY: 0.5,
    });
    expect(json.shapes).toHaveLength(2);
    expect(json.shapes[0]).toEqual({
      path: [MOVE, 0, 0, LINE, 10, 10],
      stroke: '#ff0000ff',
      strokeWidth: 2,
      strokeCap: 'round',
      dash: [2, 2],
      nonScalingStroke: true,
    });
    expect((json.shapes[1] as VectorSceneShape).fill).toEqual({
      type: 'linear',
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
      units: 'box',
      bbox: [0, 0, 10, 10],
      stops: [
        {offset: 0, color: '#0000ff00'},
        {offset: 1, color: '#0000ffff'},
      ],
    });
    expect((json.shapes[1] as VectorSceneShape).fillRule).toBe('evenodd');
    expect((json.shapes[1] as VectorSceneShape).opacity).toBe(0.5);
  });
  it('drops a shape whose path data does not parse, with a development warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      encodeScene({shapes: [{d: 'not a path', fill: '#000'}]}).shapes,
    ).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Vector: Unexpected "n"'),
    );
    warn.mockRestore();
  });
  it('writes groups (clip, mask, opacity, transform) as version 2, and flattens them for a version-1 renderer', () => {
    const scene = {
      shapes: [
        {d: 'M0 0H1', stroke: '#000'},
        {
          kind: 'group' as const,
          clip: {d: 'M0 0H10V10Z', fillRule: 'evenodd' as const},
          mask: {
            mode: 'luminance' as const,
            children: [{d: 'M0 0H5V5Z', fill: '#fff'}],
          },
          opacity: 0.5,
          transform: [1, 0, 0, 1, 3, 4] as const,
          children: [{d: 'M0 0H10V10Z', fill: '#f00'}],
        },
      ],
    };
    const v2 = encodeScene(scene);
    expect(v2.version).toBe(2);
    const g = v2.shapes[1] as VectorSceneGroup;
    expect(g).toMatchObject({
      type: 'group',
      clip: {fillRule: 'evenodd'},
      mask: {mode: 'luminance'},
      opacity: 0.5,
      transform: [1, 0, 0, 1, 3, 4],
    });
    expect(g.children).toHaveLength(1);
    expect(g.mask!.children).toHaveLength(1);
    const v1 = encodeScene(scene, 1);
    expect(v1.version).toBe(1);
    expect(v1.shapes).toHaveLength(2);
    expect('type' in v1.shapes[1]!).toBe(false);
    // No groups: version 1 even for a version-2 renderer (any renderer reads it).
    expect(encodeScene({shapes: [{d: 'M0 0H1', stroke: '#000'}]}).version).toBe(
      1,
    );
  });
  it('never writes a null: non-finite numbers drop the shape or group, a bad viewBox is ignored', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const scene = encodeScene({
      viewBox: [0, 0, NaN, 10],
      shapes: [
        {d: 'M0 0L1e999 0', stroke: '#000'},
        {d: 'M0 0H1', stroke: '#000', dash: [NaN]},
        {d: 'M0 0H1', stroke: '#000', transform: [1, 0, 0, 1, Infinity, 0]},
        {
          d: 'M0 0H10V10Z',
          fill: {
            type: 'linear',
            x1: NaN,
            y1: 0,
            x2: 1,
            y2: 0,
            stops: [{offset: 0, color: '#000'}],
          },
        },
        {
          kind: 'group',
          transform: [NaN, 0, 0, 1, 0, 0],
          children: [{d: 'M0 0H1', stroke: '#000'}],
        },
        {d: 'M0 0H1', stroke: '#000', strokeWidth: NaN, opacity: Infinity},
      ],
    });
    // No null inside any numeric array (the only null allowed is a missing viewBox).
    const json = JSON.stringify(scene.shapes);
    expect(json).not.toContain('null');
    expect(scene.viewBox).toBeNull();
    expect(scene.shapes).toEqual([
      {path: [MOVE, 0, 0, LINE, 1, 0], stroke: '#000000ff'},
    ]);
    warn.mockRestore();
  });
  it("gives box-unit gradients the curve's tight bounds after the shape transform, and drops a paint on a flat box", () => {
    // A cubic bulging to y = -7.5 between control points at -10: the tight box is 7.5 high, not 10.
    const curve = encodeScene({
      shapes: [
        {
          d: 'M0 0C0 -10 10 -10 10 0',
          fill: {
            type: 'linear',
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [{offset: 0, color: '#000'}],
          },
          transform: [1, 0, 0, 1, 5, 5],
        },
      ],
    });
    const bbox = (
      (curve.shapes[0] as VectorSceneShape).fill as unknown as {bbox: number[]}
    ).bbox;
    expect(bbox.map(v => Math.round(v * 1000) / 1000)).toEqual([
      5, -2.5, 10, 7.5,
    ]);
    const flat = encodeScene({
      shapes: [
        {
          d: 'M0 5H10',
          stroke: {
            type: 'linear',
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 0,
            stops: [{offset: 0, color: '#000'}],
          },
        },
      ],
    });
    expect(flat.shapes).toEqual([]);
  });
  it('measures the JSON nesting it writes exactly as the readers count it (masked groups included) and warns past 100', () => {
    const nesting = (text: string) => {
      let d = 0;
      let max = 0;
      for (const c of text) {
        if (c === '[' || c === '{') {
          max = Math.max(max, ++d);
        } else if (c === ']' || c === '}') {
          d--;
        }
      }
      return max;
    };
    const grad = {
      type: 'linear' as const,
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 0,
      stops: [{offset: 0, color: '#000'}],
    };
    const leaf = {d: 'M0 0H10V10Z', fill: grad};
    const nest = (n: number, masked: boolean): VectorNode =>
      n === 0
        ? leaf
        : masked
          ? {
              kind: 'group',
              mask: {mode: 'luminance', children: [nest(n - 1, masked)]},
              children: [leaf],
            }
          : {
              kind: 'group',
              clip: {d: 'M0 0H5V5Z'},
              children: [nest(n - 1, masked)],
            };
    for (const [n, masked] of [
      [0, false],
      [1, false],
      [3, true],
      [7, false],
      [9, true],
    ] as const) {
      const depth = {value: 0};
      const wire = encodeScene({shapes: [nest(n, masked)]}, 2, depth);
      expect(depth.value).toBe(nesting(JSON.stringify(wire)));
    }
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const depth = {value: 0};
    encodeScene({shapes: [nest(40, true)]}, 2, depth);
    expect(depth.value).toBeGreaterThan(100);
    expect(
      warn.mock.calls.some(c => String(c[0]).includes('reads at most 100')),
    ).toBe(true);
    warn.mockRestore();
  });
  it('normalises colors', () => {
    expect(wireColor('#abc')).toBe('#aabbccff');
    expect(wireColor('nonsense')).toBeNull();
  });
});

describe('Vector', () => {
  const SHAPES = [{d: 'M0 0L40 20', stroke: '#000'}];
  it("draws through the platform's vector view, one image for screen readers when labelled", () => {
    const {scenes} = createRecordingPlatform().vector;
    const tree = renderWithTheme(
      <Vector id="v" label="A line" width={40} height={20} shapes={SHAPES} />,
    );
    expect(scenes[scenes.length - 1]!.shapes).toHaveLength(1);
    const root = findByTestID(tree.root, 'v');
    expect(root.props.accessibilityLabel).toBe('A line');
    expect(root.props.accessibilityRole).toBe('image');
    expect(root.props.pointerEvents).toBe('none');
  });
  it("writes no scene newer than the binary reads (AstryxVectorInfo's version)", () => {
    const {last} = createRecordingPlatform().vector;
    mockPlatform({vectorInfo: {getConstants: () => ({version: 1})}});
    renderWithTheme(
      <Vector
        width={10}
        height={10}
        shapes={[
          {
            kind: 'group',
            opacity: 0.5,
            children: [{d: 'M0 0L1 1', stroke: '#000'}],
          },
        ]}
      />,
    );
    expect(last().version).toBe(1);
    expect(last().shapes.some(node => node.type === 'group')).toBe(false);
  });
  it('a registered view whose report has no readable version (a host that leaves it empty) draws scene version 1 and warns once, never a blank', () => {
    const {last, scenes} = createRecordingPlatform().vector;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      for (const constants of [
        {},
        {version: null},
        {version: 'two'},
        {version: 0},
      ]) {
        mockPlatform({vectorInfo: {getConstants: () => constants as never}});
        renderWithTheme(
          <Vector
            width={10}
            height={10}
            shapes={[
              {
                kind: 'group',
                opacity: 0.5,
                children: [{d: 'M0 0L1 1', stroke: '#000'}],
              },
            ]}
          />,
        );
        expect(last().version).toBe(1);
        // Groups flattened for a version-1 renderer: the chart still draws.
        expect(last().shapes.some(node => node.type === 'group')).toBe(false);
      }
      expect(scenes).toHaveLength(4);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('AstryxVectorInfo reports no scene version'),
      );
    } finally {
      warn.mockRestore();
    }
  });
  it('a registered view with a version draws at that version (no warning)', () => {
    const {last} = createRecordingPlatform().vector;
    mockPlatform({vectorInfo: {getConstants: () => ({version: 2})}});
    renderWithTheme(
      <Vector
        width={10}
        height={10}
        shapes={[
          {
            kind: 'group',
            opacity: 0.5,
            children: [{d: 'M0 0L1 1', stroke: '#000'}],
          },
        ]}
      />,
    );
    expect(last().version).toBe(2);
  });
  it('is decorative without a label and draws nothing without the native view, its report, or with the platform off', () => {
    const tree = renderWithTheme(
      <View>
        <Vector
          id="v"
          width={10}
          height={10}
          shapes={[{d: 'M0 0L1 1', stroke: '#000'}]}
        />
      </View>,
    );
    expect(queryByTestID(tree.root, 'vector-view')).toBeNull();
    expect(findByTestID(tree.root, 'v').props.accessibilityElementsHidden).toBe(
      true,
    );
    const recording = createRecordingPlatform();
    renderWithTheme(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <Vector width={10} height={10} shapes={SHAPES} />
      </AstryxCapabilitiesProvider>,
    );
    expect(recording.vector.scenes).toHaveLength(0);
    // The view registered without any report module (an older binary): nothing drawn.
    mockPlatform({vectorInfo: 'absent'});
    renderWithTheme(<Vector width={10} height={10} shapes={SHAPES} />);
    expect(recording.vector.scenes).toHaveLength(0);
    recording.available.vector = false;
    mockPlatform({vectorInfo: 'current'});
    renderWithTheme(<Vector width={10} height={10} shapes={SHAPES} />);
    expect(recording.vector.scenes).toHaveLength(0);
  });
});
