// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Vector",
  displayName: "Vector",
  import: "@astryxdesign/react-native",
  usage: {
    description: "Vector: paths and shapes drawn natively by the platform's path view (CoreGraphics on iOS, Canvas on Android).\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core has no drawing primitive. Shapes are drawn by the platform vector view (`NativeVectorView`: CoreGraphics on iOS, Canvas on Android); without it or with the platform off nothing is drawn.\n- Paths, fills, strokes, dashes, linear/radial gradients, and groups with clips, masks, opacity and transforms: no text, filters, shadows, images, path animation or hit testing.",
  },
  props: [
    {
      name: "shapes",
      type: "readonly VectorNode[]",
      description: "What to draw, back to front: shapes, and groups that clip, mask, fade or move them together.",
      required: true,
    },
    {
      name: "viewBox",
      type: "readonly [number, number, number, number]",
      description: "The user coordinate space `[x, y, width, height]` the shapes are in; absent: the view's own points.",
    },
    {
      name: "fit",
      type: "VectorFit",
      description: "How the box fits the view: `meet` (default: all of it, centred), `slice` (fills, cropped), `none` (stretched).",
      default: "'meet'",
    },
    {
      name: "alignX",
      type: "VectorAlign",
      description: "Where the box sits horizontally when `meet` or `slice` leave room.",
      default: "'center'",
    },
    {
      name: "alignY",
      type: "VectorAlign",
      description: "Where the box sits vertically when `meet` or `slice` leave room.",
      default: "'center'",
    },
    {
      name: "width",
      type: "number",
      description: "Width in points; absent: the parent's width.",
    },
    {
      name: "height",
      type: "number",
      description: "Height in points; absent: the parent's height.",
    },
    {
      name: "label",
      type: "string",
      description: "The drawing's name for screen readers (an image); absent: decorative, hidden from them.",
    },
  ],
  examples: [
    {
      label: "Shapes",
      code: `
import {Vector} from '@astryxdesign/react-native';

<Vector
  label="A rounded square, a circle and a triangle"
  viewBox={[0, 0, 300, 96]}
  shapes={[{d: roundedRect(8, 8, 80, 80, 16), fill: accent}]}
/>
`,
    },
    {
      label: "A smooth line over a gradient",
      code: `
import {Vector} from '@astryxdesign/react-native';

<Vector
  viewBox={[0, 0, 220, 60]}
  fit="none"
  shapes={[{d: area, fill: fade}, {d: smoothLine(points), stroke: accent, nonScalingStroke: true}]}
/>
`,
    },
    {
      label: "Clips and masks",
      code: `
import {Vector, VectorNode} from '@astryxdesign/react-native';

const groups: VectorNode[] = [
  {kind: 'group', clip: {d: circle(48, 48, 40)}, children: stripes},
  {kind: 'group', mask: {mode: 'luminance', children: [fade]}, children: bars},
  {kind: 'group', mask: {mode: 'luminance', children: [whiteTile, blackCircle]}, children: [tile]},
  {kind: 'group', mask: {mode: 'luminance', children: [{kind: 'group', mask: {mode: 'luminance', children: [upperPart]}, children: [triangle]}]}, children: [tile]},
];
<Vector label="Clipped and masked shapes" height={96} viewBox={[0, 0, 530, 96]} shapes={groups} />
`,
    },
    {
      label: "Ring sectors",
      code: `
import {Vector} from '@astryxdesign/react-native';

<Vector width={120} height={120} viewBox={[0, 0, 120, 120]}
  shapes={parts.map((p: {start: number; end: number; color: string}) => ({d: sector(60, 60, 34, 56, p.start, p.end), fill: p.color}))} />
`,
    },
  ],
};
