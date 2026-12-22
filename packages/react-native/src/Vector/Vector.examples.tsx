// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {useAstryx} from '../theme/useAstryx';
import {VectorPath} from './shapes';

const {circle, polyline, roundedRect, sector, smoothLine} = VectorPath;
import {Vector, type VectorProps} from './Vector';

/** The color at alpha 0 (theme colors are `#rrggbb` or `#rrggbbaa`). */
const clear = (color: string) => `${color.slice(0, 7)}00`;

const POINTS = [12, 18, 15, 24, 21, 30, 27, 36, 33, 31, 40, 44].map((v, i) => ({
  x: i * 20,
  y: 60 - v,
}));

function Shapes(props: Partial<VectorProps>): React.JSX.Element {
  const {tokens} = useAstryx();
  const c = tokens.color;
  return (
    <Vector
      label="A rounded square, a circle and a triangle"
      height={96}
      viewBox={[0, 0, 300, 96]}
      shapes={[
        {d: roundedRect(8, 8, 80, 80, 16), fill: c.accent},
        {
          d: circle(150, 48, 40),
          fill: c.backgroundSurface,
          stroke: c.borderEmphasized,
          strokeWidth: 2,
        },
        {
          d:
            polyline([
              {x: 220, y: 88},
              {x: 260, y: 8},
              {x: 292, y: 88},
            ]) + 'Z',
          fill: c.success,
          strokeJoin: 'round',
        },
      ]}
      {...props}
    />
  );
}

function Line(props: Partial<VectorProps>): React.JSX.Element {
  const {tokens} = useAstryx();
  const accent = tokens.color.accent;
  const area = `${smoothLine(POINTS)}L220 60L0 60Z`;
  return (
    <Vector
      label="Sales over twelve months, rising"
      height={72}
      viewBox={[0, 0, 220, 60]}
      fit="none"
      shapes={[
        {
          d: area,
          fill: {
            type: 'linear',
            x1: 0,
            y1: 0,
            x2: 0,
            y2: 1,
            stops: [
              {offset: 0, color: accent},
              {offset: 1, color: clear(accent)},
            ],
          },
          opacity: 0.35,
        },
        {
          d: smoothLine(POINTS),
          stroke: accent,
          strokeWidth: 2,
          strokeCap: 'round',
          strokeJoin: 'round',
          nonScalingStroke: true,
        },
        {
          d: 'M0 40H220',
          stroke: tokens.color.borderEmphasized,
          strokeWidth: 1,
          dash: [4, 4],
          nonScalingStroke: true,
        },
      ]}
      {...props}
    />
  );
}

function Masks(props: Partial<VectorProps>): React.JSX.Element {
  const {tokens} = useAstryx();
  const c = tokens.color;
  return (
    <Vector
      label="Stripes clipped to a circle, bars fading out under a gradient mask, a tile with a hole near its top left corner, a tile cut to a slanted shape by a mask inside a mask, and a tile faded by a red mask"
      height={96}
      viewBox={[0, 0, 530, 96]}
      shapes={[
        {
          kind: 'group',
          clip: {d: circle(48, 48, 40)},
          children: Array.from({length: 8}, (_, i) => ({
            d: VectorPath.rect(8 + i * 10, 0, 5, 96),
            fill: i % 2 ? c.accent : c.warning,
          })),
        },
        {
          kind: 'group',
          mask: {
            mode: 'luminance',
            children: [
              {
                d: VectorPath.rect(110, 0, 110, 96),
                fill: {
                  type: 'linear',
                  x1: 0,
                  y1: 0,
                  x2: 1,
                  y2: 0,
                  stops: [
                    {offset: 0, color: c.onDark},
                    {offset: 1, color: c.onLight},
                  ],
                },
              },
            ],
          },
          children: [30, 55, 42, 70, 82, 64].map((v, i) => ({
            d: roundedRect(114 + i * 17, 92 - v, 12, v, 3),
            fill: c.textPrimary,
          })),
        },
        {
          kind: 'group',
          // Luminance after compositing: white keeps, the black circle drawn over it (off centre, top left) cuts a hole.
          mask: {
            mode: 'luminance',
            children: [
              {d: VectorPath.rect(234, 4, 88, 88), fill: c.onDark},
              {d: circle(258, 28, 14), fill: c.onLight},
            ],
          },
          children: [
            {
              d: roundedRect(234, 4, 88, 88, 14),
              fill: {
                type: 'linear',
                x1: 0,
                y1: 0,
                x2: 1,
                y2: 1,
                stops: [
                  {offset: 0, color: c.accent},
                  {offset: 1, color: c.warning},
                ],
              },
            },
          ],
        },
        {
          kind: 'group',
          // A mask inside a mask: a white triangle (top left half) kept only in the tile's upper part.
          mask: {
            mode: 'luminance',
            children: [
              {
                kind: 'group',
                mask: {
                  mode: 'luminance',
                  children: [
                    {d: VectorPath.rect(336, 4, 88, 54), fill: c.onDark},
                  ],
                },
                children: [
                  {
                    d: VectorPath.polygon([
                      {x: 336, y: 4},
                      {x: 424, y: 4},
                      {x: 336, y: 92},
                    ]),
                    fill: c.onDark,
                  },
                ],
              },
            ],
          },
          children: [{d: roundedRect(336, 4, 88, 88, 14), fill: c.accent}],
        },
        {
          kind: 'group',
          // A saturated mask color: luminance (0.2125 R + 0.7154 G + 0.0721 B) leaves the tile faint.
          mask: {
            mode: 'luminance',
            children: [{d: VectorPath.rect(438, 4, 88, 88), fill: c.error}],
          },
          children: [{d: roundedRect(438, 4, 88, 88, 14), fill: c.textPrimary}],
        },
      ]}
      {...props}
    />
  );
}

function Donut(props: Partial<VectorProps>): React.JSX.Element {
  const {tokens} = useAstryx();
  const c = tokens.color;
  const parts = [0.45, 0.3, 0.25];
  const colors = [c.accent, c.warning, c.success];
  let at = -Math.PI / 2;
  const shapes = parts.map((share, i) => {
    const end = at + share * Math.PI * 2;
    const shape = {
      d: sector(60, 60, 34, 56, at + 0.02, end - 0.02),
      fill: colors[i]!,
    };
    at = end;
    return shape;
  });
  return (
    <Vector
      label="Plan mix: 45% Pro, 30% Team, 25% Free"
      width={120}
      height={120}
      viewBox={[0, 0, 120, 120]}
      shapes={shapes}
      {...props}
    />
  );
}

export const examples = defineExamples<VectorProps>({
  name: 'Vector',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no drawing primitive. Shapes are drawn by the platform vector view (`NativeVectorView`: CoreGraphics on iOS, Canvas on Android); without it or with the platform off nothing is drawn.',
    },
    {
      kind: 'missing',
      text: 'Paths, fills, strokes, dashes, linear/radial gradients, and groups with clips, masks, opacity and transforms: no text, filters, shadows, images, path animation or hit testing.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Shapes',
      description:
        'Builders for common shapes, filled and stroked with theme colors.',
      props: {},
      source: [
        '<Vector',
        '  label="A rounded square, a circle and a triangle"',
        '  viewBox={[0, 0, 300, 96]}',
        '  shapes={[{d: roundedRect(8, 8, 80, 80, 16), fill: accent}, …]}',
        '/>',
      ].join('\n'),
      render: props => <Shapes {...props} />,
    },
    {
      id: 'line',
      title: 'A smooth line over a gradient',
      description:
        'A monotone curve, its area filled with a fading gradient, and a dashed reference line.',
      props: {},
      source: [
        '<Vector',
        '  viewBox={[0, 0, 220, 60]}',
        '  fit="none"',
        '  shapes={[{d: area, fill: fade}, {d: smoothLine(points), stroke: accent, nonScalingStroke: true}]}',
        '/>',
      ].join('\n'),
      render: props => <Line {...props} />,
    },
    {
      id: 'masks',
      title: 'Clips and masks',
      description:
        'Groups clip their shapes to a path, or mask them with other shapes (alpha or luminance).',
      props: {},
      source: [
        'const groups: VectorNode[] = [',
        "  {kind: 'group', clip: {d: circle(48, 48, 40)}, children: stripes},",
        "  {kind: 'group', mask: {mode: 'luminance', children: [fade]}, children: bars},",
        "  {kind: 'group', mask: {mode: 'luminance', children: [whiteTile, blackCircle]}, children: [tile]},",
        "  {kind: 'group', mask: {mode: 'luminance', children: [{kind: 'group', mask: {mode: 'luminance', children: [upperPart]}, children: [triangle]}]}, children: [tile]},",
        '];',
        '<Vector label="Clipped and masked shapes" height={96} viewBox={[0, 0, 530, 96]} shapes={groups} />',
      ].join('\n'),
      render: props => <Masks {...props} />,
    },
    {
      id: 'donut',
      title: 'Ring sectors',
      description: 'Donut slices from `sector`, sized by share.',
      props: {},
      source: [
        '<Vector width={120} height={120} viewBox={[0, 0, 120, 120]}',
        '  shapes={parts.map((p: {start: number; end: number; color: string}) => ({d: sector(60, 60, 34, 56, p.start, p.end), fill: p.color}))} />',
      ].join('\n'),
      render: props => <Donut {...props} />,
    },
  ],
});
