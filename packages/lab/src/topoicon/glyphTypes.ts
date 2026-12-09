// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file glyphTypes.ts
 * @input None
 * @output Exports the axis types: glyph value axes (AxisSpec, IconGlyph,
 *   AxesOf, CommonAxes, IconRegistry, IconProps) and icon-set axes
 *   (AxisDecl, IconSet, Transform, the define and withAxis signatures)
 * @position Internal to Lab; used by axes.ts and iconSet.ts
 *
 * A glyph's type declares the continuous axes it accepts, so an axis prop
 * type-checks on a glyph that declares it and fails on one that does not.
 * A set's type declares the value type of each of its axes.
 */

import type {FilledRule} from './renderer';
import type {Variant} from './types';

// ------------------------------------------------------------ glyph axes

/** One continuous axis of a glyph, as stored in the glyph file. */
export interface AxisSpec {
  readonly min: number;
  readonly max: number;
  readonly default: number;
  /** Values that have a shipped exact master (e.g. a 25% battery at 0.25). */
  readonly anchors?: readonly number[];
  /** `continuous` (default) or snap to the anchors. */
  readonly snap?: 'continuous' | 'anchors';
  /** Accessible wording, e.g. "Battery {percent}" or "Volume {value}". */
  readonly label?: string;
}

/** Axis names to their value type. */
export type AxisValues = {[axis: string]: number | undefined};

/** The axis values of a glyph that declares no axes. */
export type NoAxes = Record<never, number>;

/** Glyph data. `A` maps axis names to their value type. */
export interface IconGlyph<A extends AxisValues = NoAxes> {
  readonly name: string;
  readonly axes: {readonly [K in keyof A]-?: AxisSpec};
  /** Phantom field: carries the axis types; never set at runtime. */
  readonly __axes?: A;
}

/** The axis value types of a glyph (distributes over a union of glyphs). */
export type AxesOf<G> = G extends IconGlyph<infer A> ? A : never;

/**
 * The axes every member of G declares. `keyof` of a union keeps only the
 * common keys, and the [G] wrapper stops the conditional type from
 * distributing, so `battery | bell` gives no axes.
 */
export type CommonAxes<G> = [G] extends [IconGlyph<AxisValues>]
  ? {[K in keyof AxesOf<G>]?: AxesOf<G>[K]}
  : never;

/** A typed registry: products declare their icon names with module augmentation. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- augmented by products
export interface IconRegistry {}

/** The glyph type of an icon name in the registry, or the glyph itself. */
export type ResolveIcon<I> = I extends keyof IconRegistry ? IconRegistry[I] : I;

export interface BaseIconProps<I> {
  icon: I;
  size?: number;
  variant?: string;
  /** Accessible name; omit for a decorative icon. */
  title?: string;
}

/**
 * Base props plus the common axes of the glyph. This is one object type,
 * not a union of per-member prop types: the excess property check on a
 * union accepts a property that exists in ANY member, so a union would let
 * `level` through for `battery | bell`.
 */
export type IconProps<I> = BaseIconProps<I> & CommonAxes<ResolveIcon<I>>;

/** A family: several glyphs that share the same axes (e.g. battery and batteryCharging). */
export type IconFamily<A extends AxisValues> = IconGlyph<A>;

/**
 * Treats a glyph as accepting the axes `A` optionally, for dynamic sets.
 * A member that does not declare an axis ignores it at runtime and warns
 * in development. The glyph object is returned as it is.
 */
export function withOptionalAxes<A extends AxisValues>(
  glyph: IconGlyph<AxisValues>,
): IconGlyph<Partial<A>> {
  return glyph as IconGlyph<Partial<A>>;
}

// ------------------------------------------------------------ set axes

/** One named step an axis asks the runner to apply. */
export type Transform =
  | {
      name: 'offset';
      delta: number;
      filledRule?: Readonly<FilledRule> | null;
      protectDots?: boolean;
    }
  | {name: 'round'; roundness: number}
  | {name: 'scale'; k: number}
  | {name: 'pixel'; grid: number}
  | {name: 'css'; property: string; value: string | number};

/** A drawn master the glyph keeps at this value, by variant key (`outline@700`). */
export interface Delta {
  variant: string;
}

export interface AxisResult {
  transforms?: readonly Transform[];
  deltas?: readonly Delta[];
}

/** A glyph as an icon set renders it: its variants, and optional own axes and deltas. */
export interface SetGlyph {
  readonly name?: string;
  readonly variants: Readonly<Record<string, Variant>>;
  /** The glyph's own value axes, as the glyph file stores them. */
  readonly axes?: unknown;
  /** Drawn variants by axis value, e.g. `{'weight=600': 'outline@700'}`. */
  readonly deltas?: Readonly<Record<string, string>>;
}

/** What an axis function knows about the render. */
export interface AxisContext {
  style: string;
  size: number;
}

/** An axis declaration of value type T: a typed function of its value. */
export interface AxisDecl<T extends number> {
  readonly type: 'enum' | 'number';
  readonly values?: readonly T[];
  readonly min?: number;
  readonly max?: number;
  readonly default: T;
  apply(
    value: T,
    glyph: SetGlyph,
    ctx: AxisContext,
  ): AxisResult | null | undefined;
}

/** The axis value types of a set, e.g. `{weight: 300 | 400 | 500 | 600 | 700; roundness: number}`. */
export type AxisTypes = {[axis: string]: number};

export interface IconSet<A extends AxisTypes> {
  readonly name: string;
  readonly axes: {readonly [K in keyof A]-?: AxisDecl<A[K]>};
}

export type SetAxesOf<S> = S extends IconSet<infer A> ? A : never;

/** Props of an icon rendered by set S: base props, the set's axes, the glyph's own axes. */
export type SetIconProps<
  S extends IconSet<AxisTypes>,
  G extends IconGlyph<AxisValues>,
> = BaseIconProps<G> & {
  [K in keyof SetAxesOf<S>]?: SetAxesOf<S>[K];
} & CommonAxes<G>;

export interface IconSetSpec<A extends AxisTypes> {
  name: string;
  axes: {[K in keyof A]-?: AxisDecl<A[K]>};
}

/** The signature of `define` in iconSet.ts. */
export type DefineIconSet = <A extends AxisTypes>(
  spec: IconSetSpec<A>,
) => IconSet<A>;

/** The signature of `withAxis` in iconSet.ts: a theme swaps one axis implementation; the value type may change too. */
export type WithAxis = <
  A extends AxisTypes,
  K extends string,
  T extends number,
>(
  set: IconSet<A>,
  name: K,
  axis: AxisDecl<T>,
  newName?: string,
) => IconSet<Omit<A, K> & {[P in K]: T}>;

export type PixelGrid = 0 | 8 | 10 | 12 | 16 | 24;
export type StandardWeight = 300 | 400 | 500 | 600 | 700;
export type StandardSet = IconSet<{
  weight: StandardWeight;
  roundness: number;
  pixelGrid: PixelGrid;
}>;
export type MonoSet = IconSet<{
  weight: number;
  roundness: number;
  pixelGrid: PixelGrid;
}>;
