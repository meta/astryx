// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file engine.ts
 * @input A packed TopoIcon model, its precomputed shape data and the settings
 *   of the playground
 * @output Exports `openLibrary`, `buildIcon`, `centrelines` and the settings types
 * @position TopoIcon playground; joins the Lab TopoIcon build steps so that
 *   every axis can change at once
 *
 * The order is: roundness, fill, weight, colour, pixels. Every step is Lab
 * code, except the duotone area choice in colorAreas.ts. This file only
 * prepares the input of each step and nests the result.
 * It reads no file and no URL, so the generator in Node uses it too.
 */

import {parse as parseModel} from '../../../../../../../packages/lab/src/topoicon/format/decoder';
import type {
  ExactPath,
  Loop,
  Model,
  Point,
} from '../../../../../../../packages/lab/src/topoicon/format/types';
import {assign} from '../../../../../../../packages/lab/src/topoicon/generate/colorRoles';
import {fill} from '../../../../../../../packages/lab/src/topoicon/generate/fillMorph';
import {pointInLoop} from '../../../../../../../packages/lab/src/topoicon/generate/geometry';
import {
  deltaForWeight,
  parse as parsePath,
  pointAt,
  sizeBoost,
  weight,
} from '../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {
  cellsToPath,
  coverage,
  pixelate,
} from '../../../../../../../packages/lab/src/topoicon/generate/pixel';
import {
  applyRoundness,
  prepareRoundness,
  resolveRoundnessParams,
  type PreparedRoundness,
  type RoundnessData,
  type RoundnessParams,
} from '../../../../../../../packages/lab/src/topoicon/generate/roundness';
import {
  flattenSegment,
  outlineLoops,
  strokeGraph,
  type EdgeSide,
  type OutlineLoop,
  type StrokeGraph,
} from '../../../../../../../packages/lab/src/topoicon/generate/strokeGraph';
import {
  boundsOf,
  colorAreas,
  type ColorAreas,
  type PolygonPart,
} from './colorAreas';

export type IconStyle = 'outline' | 'filled' | 'duotone';
/** The drawings that a model stores with their own shapes. */
export type DrawnStyle = 'outline' | 'filled';

export interface Settings {
  style: IconStyle;
  /** Whether a filled icon is drawn, or made from the outline. `auto` takes the drawing unless the morph matches it. */
  fillFrom: 'auto' | 'morph' | 'drawn';
  /** Which areas take the second colour. `drawn` is the library's own choice. */
  duotone: 'body' | 'detail' | 'drawn';
  isPixel: boolean;
  /** Cells across the frame. */
  grid: number;
  /** Size on screen in px. */
  size: number;
  /** Thicken strokes below 24px. */
  isThickenedWhenSmall: boolean;
  /** 100 to 900; 500 is as drawn. */
  weight: number;
  /** Corners from -1 (rounder) to 1 (sharp); 0 is as drawn. */
  sharpness: number;
  /** Line ends from 0 (round) to 1 (square). */
  squareEnds: number;
  /** Keep the bounding box of the drawing when corners get sharp. */
  keepsBox: boolean;
}

export const AS_DRAWN: Settings = {
  style: 'outline',
  fillFrom: 'auto',
  duotone: 'body',
  isPixel: false,
  grid: 16,
  size: 24,
  isThickenedWhenSmall: false,
  weight: 500,
  sharpness: 0,
  squareEnds: 0,
  keepsBox: true,
};

/** The best way to make the filled icon from the outline. */
export interface FillMatch {
  /** The holes that close, one bit per contour. */
  mask: number;
  /** Overlap with the drawn filled icon, 0 to 1. Without a drawing there is none. */
  overlap?: number;
}

/** What is slow to compute per icon. generate-shapes.mjs writes it to data/. */
export interface LibraryShapes {
  strokes: Record<string, Partial<Record<DrawnStyle, RoundnessData>>>;
  fills: Record<string, FillMatch>;
}

/** The paths of one icon, in the 24 unit frame. */
export interface BuiltIcon {
  ink: string;
  /** Marks in the second colour. */
  accent: string;
  /** Areas shaded with the second colour. */
  wash: string;
  /** The drawing that the icon was built from. */
  base: DrawnStyle;
}

export interface Part {
  outer: string;
  holes: string[];
}

interface Shape {
  paths: ExactPath[];
  /** The number of holes of each part. */
  holeCounts: number[];
  prepared: PreparedRoundness | null;
  /** Size of the drawing's longest side. */
  extent: number;
}

export interface IconLibrary {
  strokeWidth: number;
  /** The icons that are not drawn with `strokeWidth`. */
  strokeWidths?: Readonly<Record<string, number>>;
  names: readonly string[];
  shapes: LibraryShapes;
  model: Model;
  params: RoundnessParams;
  drawings: Map<string, Shape>;
  areas: Map<string, ColorAreas | null>;
}

/** At this overlap the filled icon made from the outline replaces the drawing. */
const GOOD_FILL = 0.97;
/** `sharpness` -1 multiplies every corner radius by this much more. */
const EXTRA_ROUNDNESS = 0.75;
/** The size boost is tuned for 16px and up. */
const SMALLEST_BOOST = 16;
/** Coverage that makes a shaded cell. */
const WASH_COVERAGE = 0.3;

/** Reads a model. Icons are decoded when they are first drawn. */
export function openLibrary(
  bytes: Uint8Array,
  strokeWidth: number,
  shapes: LibraryShapes,
): IconLibrary {
  const model = parseModel(bytes);
  return {
    strokeWidth,
    names: Object.keys(model.icons).sort(),
    shapes,
    model,
    params: resolveRoundnessParams({solidStrokeWidth: strokeWidth}),
    drawings: new Map(),
    areas: new Map(),
  };
}

export function hasStyle(
  library: IconLibrary,
  name: string,
  style: IconStyle,
): boolean {
  return library.model.icons[name]?.variants[style] != null;
}

export function strokeWidthOf(library: IconLibrary, name: string): number {
  return library.strokeWidths?.[name] ?? library.strokeWidth;
}

// ----------------------------------------------------------------- geometry

function contoursOf(d: string): string[] {
  return d.match(/M[^M]*/g) ?? [];
}

/** The points of one contour. */
function polygon(contour: string, steps?: number): Loop {
  const points: Loop = [];
  for (const segment of parsePath(contour)) {
    if (segment.kind === 'M') {
      points.push(segment.end);
    } else if (segment.kind !== 'Z') {
      if (steps === undefined || segment.kind === 'L') {
        points.push(...flattenSegment(segment));
      } else {
        for (let i = 1; i <= steps; i++) {
          points.push(pointAt(segment, i / steps));
        }
      }
    }
  }
  return points;
}

const polygonsOf = (part: Part, steps?: number): PolygonPart => ({
  outer: polygon(part.outer, steps),
  holes: part.holes.map(hole => polygon(hole, steps)),
});

const pathOf = (part: Part): string => part.outer + part.holes.join('');

function boxArea(loop: Loop): number {
  const [left, top, right, bottom] = boundsOf(loop);
  return (right - left) * (bottom - top);
}

function longestSide(paths: readonly ExactPath[]): number {
  const points = paths.flatMap(p => contoursOf(p.d)).flatMap(c => polygon(c));
  const [left, top, right, bottom] = boundsOf(points);
  return Math.max(right - left, bottom - top);
}

/** Splits path data into parts, when the holes of each part follow it. */
function partsInOrder(d: string, holeCounts: readonly number[]): Part[] {
  const contours = contoursOf(d);
  let at = 0;
  return holeCounts.map(count => {
    const outer = contours[at++];
    const holes = contours.slice(at, at + count);
    at += count;
    return {outer, holes};
  });
}

/** Splits path data into parts by nesting. A part inside a filled hole becomes a hole. */
export function partsByNesting(d: string): Part[] {
  const items = contoursOf(d).map(contour => {
    const loop = polygon(contour);
    return {contour, loop, area: boxArea(loop)};
  });
  const nested = items.map(item => ({
    contour: item.contour,
    around: items
      .filter(
        other =>
          other !== item &&
          other.area > item.area &&
          pointInLoop(item.loop[0], other.loop),
      )
      .sort((a, b) => a.area - b.area)
      .map(other => other.contour),
  }));
  return nested
    .filter(item => item.around.length % 2 === 0)
    .map(item => ({
      outer: item.contour,
      holes: nested
        .filter(
          other =>
            other.around.length % 2 === 1 && other.around[0] === item.contour,
        )
        .map(other => other.contour),
    }));
}

// ----------------------------------------------------------------- drawings

function shapeOf(library: IconLibrary, name: string, style: DrawnStyle): Shape {
  const key = `${name}/${style}`;
  const known = library.drawings.get(key);
  if (known) {
    return known;
  }
  const {model, params, shapes} = library;
  const variant = model.icons[name]?.variants[style];
  if (!variant || !('surfaces' in variant)) {
    throw new Error(`${name} has no ${style} drawing`);
  }
  const point = (p: Point): string => p.map(v => v / model.quant).join(' ');
  const d = variant.surfaces
    .flatMap(surface => [surface.outer, ...surface.holes])
    .map(ref => {
      const {start, segments} = model.loops[ref];
      const body = segments.map(
        ([, points]) => 'LQC'[points.length - 1] + points.map(point).join(' '),
      );
      return `M${point(start)}${body.join('')}Z`;
    })
    .join('');
  const paths: ExactPath[] = [{rule: 'evenodd', d}];
  const strokes = shapes.strokes[name]?.[style];
  const shape: Shape = {
    paths,
    holeCounts: variant.surfaces.map(surface => surface.holes.length),
    prepared: strokes ? prepareRoundness(paths, strokes, params) : null,
    extent: longestSide(paths),
  };
  library.drawings.set(key, shape);
  return shape;
}

/** The exact paths of a stored drawing. */
export function drawingPaths(
  library: IconLibrary,
  name: string,
  style: DrawnStyle,
): readonly ExactPath[] {
  return shapeOf(library, name, style).paths;
}

function baseOf(
  library: IconLibrary,
  name: string,
  {style, fillFrom}: Settings,
): DrawnStyle {
  if (style !== 'filled' || !hasStyle(library, name, 'filled')) {
    return 'outline';
  }
  const overlap = library.shapes.fills[name]?.overlap ?? 0;
  return fillFrom === 'drawn' || (fillFrom === 'auto' && overlap < GOOD_FILL)
    ? 'filled'
    : 'outline';
}

function rounded(
  library: IconLibrary,
  shape: Shape,
  {sharpness, squareEnds}: Settings,
  keepsBox: boolean,
): ExactPath[] {
  const {paths, prepared} = shape;
  return prepared
    ? applyRoundness(prepared, {
        ...library.params,
        cornerScale: 1 - sharpness * (sharpness < 0 ? EXTRA_ROUNDNESS : 1),
        endRound: 1 - squareEnds,
        keepBox: keepsBox ? 1 : 0,
      })
    : [...paths];
}

/** Closes the holes of `mask`. A closed hole leaves a lone move, which goes too. */
export function closeHoles(
  paths: readonly ExactPath[],
  mask: number,
): ExactPath[] {
  return fill(paths, {mask}).map(path => ({
    ...path,
    d: contoursOf(path.d)
      .filter(contour => /[A-Z]/.test(contour.slice(1)))
      .join(''),
  }));
}

// ------------------------------------------------------------------- colour

function areasOf(library: IconLibrary, name: string): ColorAreas | null {
  let areas = library.areas.get(name);
  if (areas === undefined) {
    const {paths, holeCounts} = shapeOf(library, name, 'outline');
    areas = colorAreas(
      partsInOrder(paths[0].d, holeCounts).map(part => polygonsOf(part)),
      strokeWidthOf(library, name),
    );
    library.areas.set(name, areas);
  }
  return areas;
}

/** One flag per hole: whether the second colour shades it. */
function shadedHoles(
  library: IconLibrary,
  name: string,
  duotone: Settings['duotone'],
): readonly boolean[] {
  if (duotone !== 'drawn') {
    return areasOf(library, name)?.[duotone] ?? [];
  }
  const variant = library.model.icons[name].variants.duotone;
  return variant && 'holes' in variant
    ? Array.from(variant.holes ?? [], Boolean)
    : [];
}

/**
 * The shaded areas. A part drawn on an area is cut out of it, so an area
 * inside that part keeps its own colour.
 */
function washOf(parts: readonly Part[], isShaded: readonly boolean[]): Part[] {
  const drawn = parts.map(part => ({part, loop: polygon(part.outer)}));
  let index = 0;
  return drawn.flatMap(({part}) =>
    part.holes
      .filter(() => isShaded[index++])
      .map(hole => {
        const area = polygon(hole);
        const onArea = drawn.filter(
          other => other.part !== part && pointInLoop(other.loop[0], area),
        );
        return {
          outer: hole,
          holes: onArea
            .filter(
              item =>
                !onArea.some(
                  other =>
                    other !== item && pointInLoop(item.loop[0], other.loop),
                ),
            )
            .map(item => item.part.outer),
        };
      }),
  );
}

/** Splits the parts of an icon without a shaded area into ink and small marks. */
function splitMarks(
  parts: readonly Part[],
  strokeWidth: number,
): {ink: Part[]; accent: Part[]} {
  const {roles} = assign(
    {surfaces: parts.map(part => polygonsOf(part))},
    {stroke: strokeWidth},
  );
  return {
    ink: parts.filter((_, i) => roles[i] !== 'secondary'),
    accent: parts.filter((_, i) => roles[i] === 'secondary'),
  };
}

// -------------------------------------------------------------------- build

/** Builds one icon. */
export function buildIcon(
  library: IconLibrary,
  name: string,
  settings: Settings,
): BuiltIcon {
  const {shapes} = library;
  const strokeWidth = strokeWidthOf(library, name);
  const {style, size, isPixel, grid} = settings;
  const base = baseOf(library, name, settings);
  const shape = shapeOf(library, name, base);
  const isMorphed = style === 'filled' && base === 'outline';

  let paths = rounded(library, shape, settings, settings.keepsBox);
  const mask = isMorphed ? shapes.fills[name]?.mask : undefined;
  if (mask) {
    paths = closeHoles(paths, mask);
  }

  let delta = (deltaForWeight(settings.weight) * strokeWidth) / 2;
  if (settings.isThickenedWhenSmall && size < 24) {
    const boosted = Math.max(SMALLEST_BOOST, size);
    delta += (sizeBoost(boosted) * 24) / boosted;
  }
  if (Math.abs(delta) > 1e-4) {
    paths = weight(paths, delta);
  }

  const {d} = paths[0];
  const parts = isMorphed
    ? partsByNesting(d)
    : partsInOrder(d, shape.holeCounts);
  const wash =
    style === 'duotone'
      ? washOf(parts, shadedHoles(library, name, settings.duotone))
      : [];
  const {ink, accent} =
    style === 'duotone' && wash.length === 0
      ? splitMarks(parts, strokeWidth)
      : {ink: parts, accent: []};
  if (isPixel) {
    const stroke = strokeWidth + 2 * delta;
    return {...drawCells({parts, ink, accent, wash}, grid, stroke), base};
  }
  const join = (list: readonly Part[]): string => list.map(pathOf).join('');
  return {ink: join(ink), accent: join(accent), wash: join(wash), base};
}

function drawCells(
  icon: Record<'parts' | 'ink' | 'accent' | 'wash', readonly Part[]>,
  grid: number,
  stroke: number,
): Omit<BuiltIcon, 'base'> {
  const steps = 3;
  const surfaces = icon.parts.map(part => polygonsOf(part, steps));
  const {cells} = pixelate({surfaces}, {grid, stroke});
  const covered = (parts: readonly Part[]): Float32Array =>
    coverage(
      parts.map(part => polygonsOf(part, steps)),
      grid,
    );
  const draw = (test: (isInk: boolean, cell: number) => boolean): string =>
    cellsToPath(
      Array.from(cells, (cell, i) => (test(cell > 0, i) ? 1 : 0)),
      grid,
    );
  if (icon.wash.length > 0) {
    const wash = covered(icon.wash);
    return {
      ink: cellsToPath(cells, grid),
      accent: '',
      wash: draw((isInk, i) => !isInk && wash[i] > WASH_COVERAGE),
    };
  }
  if (icon.accent.length > 0) {
    const accent = covered(icon.accent);
    const ink = covered(icon.ink);
    return {
      ink: draw((isInk, i) => isInk && accent[i] <= ink[i]),
      accent: draw((isInk, i) => isInk && accent[i] > ink[i]),
      wash: '',
    };
  }
  return {ink: cellsToPath(cells, grid), accent: '', wash: ''};
}

// ------------------------------------------------------------- descriptions

/** The sharpest setting, 0 to 1, that keeps every part and hole of a drawing. */
export function sharpestSetting(
  library: IconLibrary,
  name: string,
  base: DrawnStyle,
): number {
  return 1 - (library.shapes.strokes[name]?.[base]?.sharpLimit ?? 0);
}

/** How much an icon shrinks to keep its original size: 1 is not at all. */
export function boxScale(
  library: IconLibrary,
  name: string,
  settings: Settings,
): number {
  if (!settings.keepsBox) {
    return 1;
  }
  const shape = shapeOf(library, name, baseOf(library, name, settings));
  const grown = longestSide(rounded(library, shape, settings, false));
  return Math.min(1, shape.extent / grown);
}

/** The centrelines of an outline and the points where strokes end or meet. */
export interface Centrelines {
  d: string;
  /** `degree` counts the strokes that meet: 0 is a dot, 1 a line end, 2 a bend. */
  nodes: Array<{at: Point; degree: number}>;
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

function pointOnLoop(loop: OutlineLoop, at: number): Point {
  const wrapped = ((at % loop.length) + loop.length) % loop.length;
  let index = loop.starts.length - 1;
  while (index > 0 && loop.starts[index] > wrapped) {
    index--;
  }
  const start = loop.starts[index];
  const end = loop.starts[index + 1] ?? loop.length;
  return pointAt(loop.segs[index], (wrapped - start) / (end - start || 1));
}

function meanOf(points: readonly Point[]): Point {
  const sum = points.reduce(([x, y], p) => [x + p[0], y + p[1]], [0, 0]);
  return [round2(sum[0] / points.length), round2(sum[1] / points.length)];
}

/** Computes the stroke graph of one outline and draws its middle lines. */
export function centrelines(library: IconLibrary, name: string): Centrelines {
  const loops = outlineLoops(drawingPaths(library, name, 'outline'));
  let graph: StrokeGraph;
  try {
    graph = strokeGraph(loops, {
      ...library.params,
      strokeWidth: library.strokeWidths?.[name] ?? 0,
    });
  } catch {
    // The graph does not fit a few uploaded solids.
    return {d: '', nodes: []};
  }
  const middle = (
    side: EdgeSide,
    {at, partner}: EdgeSide['samples'][number],
  ): Point =>
    meanOf([
      pointOnLoop(loops[side.loop], at),
      pointOnLoop(loops[partner.loop], partner.at),
    ]);
  const seen = new Set<EdgeSide>();
  const lines = graph.sides.map(side => {
    if (side.mate && seen.has(side.mate)) {
      return '';
    }
    seen.add(side);
    const last = side.samples.length - 1;
    const points = side.samples
      .filter((_, i) => i % 3 === 0 || i === last)
      .map(sample => middle(side, sample).join(' '));
    return `M${points.join('L')}${side.ring ? 'Z' : ''}`;
  });
  const nodes = graph.nodes.map(({degree, sectors}) => ({
    degree,
    at: meanOf(
      sectors.flatMap(({from, to}) => [
        middle(from, from.samples[from.samples.length - 1]),
        middle(to, to.samples[0]),
      ]),
    ),
  }));
  const dots = graph.solids.map(index => {
    const {segs} = loops[index];
    const [left, top, right, bottom] = boundsOf(segs.flatMap(flattenSegment));
    return {
      degree: 0,
      at: meanOf([
        [left, top],
        [right, bottom],
      ]),
    };
  });
  return {d: lines.join(''), nodes: [...nodes, ...dots]};
}
