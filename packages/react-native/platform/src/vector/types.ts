// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The vector scene `NativeVectorView` draws. The platform owns this format; the library's `Vector` writes it with
 * these types. Every renderer (iOS,
 * Android, an engine) follows these rules; `conformance.json` beside this file holds the shared cases.
 *
 * - `version`: the integer 1, or 2 when the scene uses groups. A renderer draws nothing for a version it does not read
 *   (and reports `unsupported-version`); the binary's highest version is AstryxVectorInfo's `version`.
 * - `viewBox`: the user coordinate space `[x, y, width, height]`, or null for the view's own points. `fit` (`meet`,
 *   `slice`, `none`; anything else reads as `meet`) and `alignX`/`alignY` (0, 0.5, 1) place it in the view, as SVG's
 *   preserveAspectRatio.
 * - `shapes`, back to front. A shape is `type` absent or `'shape'`; a group is `type: 'group'`; a node of any other
 *   type is skipped (a newer kind an older binary does not know). `path`: absolute commands in one flat array —
 *   `0 x y` move, `1 x y` line, `2 x1 y1 x2 y2 x y` cubic, `3 x1 y1 x y` quadratic, `4` close.
 * - Numbers must be finite, and a renderer never crashes on any input. In a shape or group, a non-number in `path`,
 *   `transform`, `dash`, a paint's `bbox` or a gradient's coordinates makes that node unreadable: it is skipped. A gradient
 *   stop without a number offset and a color is skipped. An optional scalar (`strokeWidth`, `opacity`,
 *   `strokeMiterLimit`, `dashOffset`, `alignX`, `alignY`) that is not a finite number takes its default. A `viewBox`
 *   that is neither null nor four numbers makes the scene `unreadable`; one with a zero or negative size is ignored.
 * - Paints: `#RRGGBBAA`, or a linear/radial gradient whose coordinates are 0–1 of the shape's bounding box
 *   (`units: 'box'`, the default) or user space (`units: 'user'`), pad spread. Box units use the paint's `bbox`
 *   (`[x, y, width, height]` in user space, after the shape's transform), which the writer computes from the curve's
 *   own extent; without one a renderer measures the path itself. A box of zero width or height draws no paint (SVG).
 * - Strokes: points map to the view before stroking; width and dashes scale by `sqrt(|sx·sy|)` of the viewBox mapping
 *   only, or not at all with `nonScalingStroke`. Shape and group `transform`s move geometry but never scale strokes
 *   (unlike SVG; deliberate: a chart's lines keep their width whatever the data transform). Opacity below 1 applies to
 *   the shape as a group (a stroke does not show through its fill).
 * - Version 2 groups (`type: 'group'`): `children` drawn together, optionally clipped to a path (`clip`, in the
 *   group's coordinates, `fillRule` nonzero or evenodd), masked (`mask.children` drawn into their own layer over
 *   transparent black: `alpha` uses its alpha, `luminance` its luminance × alpha, per pixel after compositing), faded as
 *   one (`opacity`) and moved (`transform`, applied to the clip, the mask and the children). Groups nest.
 * - Nesting ceiling: a scene whose JSON nests deeper than VECTOR_MAX_NESTING (100) levels is not read (`too-deep`).
 *   It is a stack bound below every reader's own (the strictest parser stops at 127), not a content
 *   rule; every reader checks it with an iterative scan before parsing.
 *
 * Evolution: fields are only ever added (with a default that keeps today's drawing); renderers ignore fields and skip
 * node types they do not know; a change that would draw an existing scene differently takes a new `version`.
 */
export type VectorSceneStop = {readonly offset: number; readonly color: string};

type Box = readonly [number, number, number, number];

export type VectorScenePaint =
  | string
  | {
      readonly type: 'linear';
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly units?: 'box' | 'user';
      readonly bbox?: Box;
      readonly stops: readonly VectorSceneStop[];
    }
  | {
      readonly type: 'radial';
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly units?: 'box' | 'user';
      readonly bbox?: Box;
      readonly stops: readonly VectorSceneStop[];
    };

export type VectorSceneShape = {
  readonly type?: 'shape';
  readonly path: readonly number[];
  readonly fill?: VectorScenePaint;
  readonly fillRule?: 'nonzero' | 'evenodd';
  readonly stroke?: VectorScenePaint;
  readonly strokeWidth?: number;
  readonly strokeCap?: 'butt' | 'round' | 'square';
  readonly strokeJoin?: 'miter' | 'round' | 'bevel';
  readonly strokeMiterLimit?: number;
  readonly dash?: readonly number[];
  readonly dashOffset?: number;
  readonly opacity?: number;
  readonly transform?: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  readonly nonScalingStroke?: boolean;
};

/** Version 2: shapes drawn together, clipped, masked, faded or moved as one. */
export type VectorSceneGroup = {
  readonly type: 'group';
  readonly children: readonly VectorSceneNode[];
  readonly clip?: {
    readonly path: readonly number[];
    readonly fillRule?: 'nonzero' | 'evenodd';
  };
  readonly mask?: {
    readonly children: readonly VectorSceneNode[];
    readonly mode?: 'alpha' | 'luminance';
  };
  readonly opacity?: number;
  readonly transform?: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
};

export type VectorSceneNode = VectorSceneShape | VectorSceneGroup;

export type VectorScene = {
  readonly version: 1 | 2;
  readonly viewBox: Box | null;
  readonly fit: 'meet' | 'slice' | 'none';
  readonly alignX: number;
  readonly alignY: number;
  readonly shapes: readonly VectorSceneNode[];
};

/** Why a scene was not drawn (`onError` / the native `onVectorError`), or `no-native-view`. */
export type VectorViewErrorReason =
  | 'no-native-view'
  | 'unreadable'
  | 'unsupported-version'
  | 'too-deep'
  | 'error';

/** The highest JSON nesting a reader accepts (a stack bound below every reader's own; the strictest parser stops at 127). */
export const VECTOR_MAX_NESTING = 100;
