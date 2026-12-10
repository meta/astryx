// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Vector (rn-library.md section 4). No runtime.
import type {VectorProps} from './Vector';

export const accepted: VectorProps[] = [
  {shapes: [{d: 'M0 0L10 10', stroke: 'black'}]},
  {
    shapes: [
      {
        d: 'M0 0H10V10Z',
        fill: {
          type: 'linear',
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            {offset: 0, color: 'blue'},
            {offset: 1, color: 'transparent'},
          ],
        },
        fillRule: 'evenodd',
      },
      {
        d: 'M0 5H10',
        stroke: 'red',
        strokeWidth: 2,
        strokeCap: 'round',
        strokeJoin: 'bevel',
        dash: [4, 2],
        dashOffset: 1,
        nonScalingStroke: true,
        opacity: 0.5,
        transform: [1, 0, 0, 1, 2, 2],
      },
    ],
    viewBox: [0, 0, 10, 10],
    fit: 'none',
    alignX: 'start',
    alignY: 'end',
    width: 120,
    height: 40,
    label: 'Sales, rising',
    id: 'chart',
    isHidden: false,
  },
];

export const rejected: VectorProps[] = [
  // prettier-ignore
  // @ts-expect-error shapes are required
  {},
  // prettier-ignore
  // @ts-expect-error fit is meet, slice or none
  {shapes: [], fit: 'contain'},
  // prettier-ignore
  // @ts-expect-error a shape needs path data
  {shapes: [{fill: 'black'}]},
  // prettier-ignore
  // @ts-expect-error a gradient needs stops
  {shapes: [{d: 'M0 0', fill: {type: 'radial', cx: 0.5, cy: 0.5, r: 0.5}}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {shapes: [], style: {}},
];
