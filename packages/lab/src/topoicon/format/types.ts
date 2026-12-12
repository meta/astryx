// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file types.ts
 * @input None
 * @output Exports the shared topoicon data shapes: points, loops, surfaces,
 *   masters, critical values, colorings and the parsed model container
 * @position Internal to Lab; imported by every topoicon module
 *
 * Coordinates are SVG units on the model grid (24 by default), y-down.
 * A loop is closed and does not repeat its first point. Outer loops wind
 * clockwise on screen; holes wind counter-clockwise.
 */

/** One point, `[x, y]`, in grid units. */
export type Point = [number, number];

/** A closed polygon. */
export type Loop = Point[];

/** A loop in the packed form: a model loop-table index. */
export type LoopRef = number;

/** The kinds of feature that can disappear at a small size. */
export type DeathKind = 'merge' | 'hole' | 'island' | 'notch' | 'gap';

/** What limits how far an outline can grow before its topology changes. */
export type DeltaBinding = 'gap' | 'hole' | 'none' | 'notch';

/** A feature that is no longer visible below `size_px`. */
export interface Death {
  kind: DeathKind | string;
  size_px: number;
  surface?: number;
  hole?: number;
}

/** A death in the packed form: `[kind, surface, hole, size_px]`. */
export type PackedDeath = [string, number | null, number | null, number];

/** Topology limits for weight and size transforms, in grid units. */
export interface Critical<D = Death> {
  delta_max_u: number | null;
  delta_vis_u: number | null;
  delta_predicted_u: number | null;
  delta_binding: DeltaBinding | string | null;
  deaths: D[];
}

/** The colour role of one part. */
export type ColorRole = 'primary' | 'secondary';

/** One exclusive area of ink: an outer loop and the holes cut out of it. */
export interface Surface<L = Loop> {
  outer: L;
  holes: L[];
  depth?: number;
  opacity?: number;
  role?: ColorRole | string;
  /** Other per-surface tags that a stage writes. */
  [tag: string]: unknown;
}

/** A stored path, emitted as it was drawn. */
export interface ExactPath {
  d: string;
  rule: 'evenodd' | 'nonzero';
  role?: 'secondary';
}

/** A named step and its numeric parameters, e.g. `['offset', {delta: 0.2}]`. */
export type Morph = [string, Record<string, number>];

/** A drawn or derived shape of one icon variant. */
export interface Master<L = Loop, D = Death> {
  surfaces: Array<Surface<L>>;
  critical: Critical<D> | null;
  /** Paths kept exactly as drawn. */
  exact?: ExactPath[];
  /** The weight and pixel size the master was drawn for. */
  axes?: {weight: number | null; size: number | null};
  /** Colour role per surface. */
  roles?: ColorRole[];
  /** Steps that build this variant from its base master. */
  morphs?: Morph[];
  /** Encoded point deltas applied after the morphs. */
  delta?: Uint8Array;
}

/** A packed master as stored in the model. */
export type PackedMaster = Master<LoopRef, PackedDeath>;

/**
 * A duotone variant: a base master plus which regions get the wash. `L` is
 * the wash loop type: packed loop-table indices or points in a model, points
 * once decoded.
 */
export interface Coloring<L = LoopRef | Loop> {
  base: string;
  mode: string | null;
  wash_class: string | null;
  best_rule: string | null;
  /** One flag per hole of the base master, in surface order. */
  holes: boolean[];
  wash_geometry: {loops: L[]} | null;
  line_xor_rel?: number;
}

/** One variant of an icon: a master or a coloring. */
export type Variant<M = Master, L = LoopRef | Loop> = M | Coloring<L>;

/** A decoded variant: every loop, the wash included, is a point list. */
export type DecodedVariant = Variant<Master, Loop>;

/** One icon of a model, by variant name (`outline`, `filled`, ...). */
export interface ModelIcon<M = PackedMaster, L = LoopRef | Loop> {
  variants: Record<string, Variant<M, L>>;
}

/** Path segment verbs in a binary loop record. */
export type SegmentVerb = 0 | 1 | 2;

/** A loop as stored in the binary loop table: a start point and segments. */
export interface LoopRecord {
  n: number;
  start: Point;
  segments: Array<[SegmentVerb, Point[]]>;
}

/** Information about a model cut down to a subset of icons. */
export interface ModelSubset {
  source: string;
  full_icons: number;
  icons_requested: number;
  icons_included: number;
  loops_included: number;
  loops_full: number;
  missing: string[];
}

/** A parsed binary model. Loops stay packed until an icon is decoded. */
export interface Model {
  format: 'topo-icon-model';
  version: number;
  grid: number;
  quant: number;
  sources: Record<string, string>;
  loops: LoopRecord[];
  icons: Record<string, ModelIcon>;
  subset?: ModelSubset;
  /** Decoded loops, filled on demand by index. */
  _decodedLoops: Array<Loop | undefined>;
}

/** Colours for one render. Missing roles use `currentColor`. */
export interface IconColors {
  ink?: string;
  secondary?: string;
  wash?: string;
  washOpacity?: number;
}
