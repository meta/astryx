// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/follow.ts
 * @input A series definition that a utility mark follows
 * @output `follow()`, which creates the handle a utility mark's `series`
 *   option takes, and the link resolution that the handle brings
 * @position Public mark helper; the only module that imports the resolver
 *   implementation. The package barrels re-export it, and production bundles
 *   that do not call it leave the link code out.
 */

import type {ResolvedPoint, SeriesDef} from '../types';
import {seriesFill} from '../markColor';
import {followHandle} from './linkHook';
import {
  linkToSeries,
  resolveLinkedOwner,
  type KindResolver,
  type LinkKind,
} from './seriesLink';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

/**
 * The series a utility mark follows: an opaque handle that only `follow()`
 * creates. Pass it as the mark's `series`.
 */
export interface FollowedSeries {
  /**
   * A brand that no value carries, so only `follow()` makes this type, and
   * the types of the package and a swizzled copy match.
   */
  readonly '@astryxdesign/charts/followed-series/v1': never;
}

/**
 * Gives each linked band its line's color, when the band's line is in this
 * render's `series`, and records that line as the band's owner. It runs
 * after palette assignment, so a line without a static color has its palette
 * color.
 */
const resolveBandLinks: KindResolver = (linked, members) => {
  const colors = new Map<SeriesDef, string>();
  const owners = new Map<SeriesDef, SeriesDef>();
  let hasUnlinked = false;
  for (const def of linked) {
    const link = resolveLinkedOwner(def, members, 'line');
    if (link.kind === 'linked') {
      colors.set(def, seriesFill(link.owner, link.owner.color));
      owners.set(def, link.owner);
    } else if (link.kind === 'broken') {
      hasUnlinked = true;
    }
  }
  // The text sits in the development branch, so production builds drop it.
  const warning =
    process.env.NODE_ENV !== 'production' && hasUnlinked
      ? 'A band follows a series that is not a line in this chart, so it paints with the fallback color. Pass follow() a line() definition that is in series.'
      : undefined;
  return {colors, owners, warning};
};

/**
 * Moves each linked error bar to the x of its bar's point for the same row,
 * for paint only, and records that bar as the error bar's owner. It finds the
 * bar by identity in this render's `series` and reads only this render's
 * resolved points.
 */
const resolveErrorBarLinks: KindResolver = (linked, members, resolved) => {
  const points = new Map<SeriesDef, ResolvedPoint[]>();
  const owners = new Map<SeriesDef, SeriesDef>();
  let hasUnlinked = false;
  for (const def of linked) {
    const link = resolveLinkedOwner(def, members, 'bar');
    if (link.kind === 'broken') {
      hasUnlinked = true;
    }
    if (link.kind !== 'linked') {
      continue;
    }
    owners.set(def, link.owner);
    const own = def._uid ? resolved.get(def._uid) : undefined;
    const ownerPoints = link.owner._uid
      ? resolved.get(link.owner._uid)
      : undefined;
    // A bar resolves no points on a linear x axis; the whiskers keep their x.
    if (!own || !ownerPoints || ownerPoints.length === 0) {
      continue;
    }
    const ownerX = new Map(ownerPoints.map(p => [p.dataIndex, p.px]));
    points.set(
      def,
      own.map(p => {
        const px = ownerX.get(p.dataIndex);
        return px === undefined ? p : {...p, px};
      }),
    );
  }
  const warning =
    process.env.NODE_ENV !== 'production' && hasUnlinked
      ? 'An error bar follows a series that is not a bar in this chart, so it draws at its own x. Pass follow() a bar() definition that is in series.'
      : undefined;
  return {points, owners, warning};
};

const RESOLVERS: Record<LinkKind, KindResolver> = {
  band: resolveBandLinks,
  errorBar: resolveErrorBarLinks,
};

/**
 * Makes a utility mark follow a series in the same chart. A band that follows
 * a line series paints with that line's color; an error bar that follows a
 * bar series draws on that bar. Put the same definition in the chart's
 * `series`.
 *
 * @example
 * ```
 * const forecast = line('forecast');
 * series={[
 *   band({series: follow(forecast), upper: 'hi', lower: 'lo'}),
 *   forecast,
 * ]}
 * ```
 */
export function follow(series: SeriesDef): FollowedSeries {
  const handle: unknown = followHandle((mark, kind) =>
    linkToSeries(mark, series, kind, RESOLVERS[kind]),
  );
  return handle as FollowedSeries;
}
