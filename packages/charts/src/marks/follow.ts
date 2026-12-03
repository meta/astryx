// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/follow.ts
 * @input A series definition that a utility mark follows
 * @output `follow()`, which creates the handle a utility mark's `series`
 *   option takes, and the link resolution that the handle brings
 * @position Public mark helper; the only module with an eager dependency on
 *   the resolver implementation
 */

import type {SeriesDef} from '../types';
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
 * render's `series`. It runs after palette assignment, so a line without a
 * static color has its palette color.
 */
const resolveBandLinks: KindResolver = (linked, members) => {
  const colors = new Map<SeriesDef, string>();
  let hasUnlinked = false;
  for (const def of linked) {
    const link = resolveLinkedOwner(def, members, 'line');
    if (link.kind === 'linked') {
      colors.set(def, seriesFill(link.owner, link.owner.color));
    } else if (link.kind === 'broken') {
      hasUnlinked = true;
    }
  }
  // The text sits in the development branch, so production builds drop it.
  const warning =
    process.env.NODE_ENV !== 'production' && hasUnlinked
      ? 'A band follows a series that is not a line in this chart, so it paints with the fallback color. Pass follow() a line() definition that is in series.'
      : undefined;
  return {colors, warning};
};

const RESOLVERS: Record<LinkKind, KindResolver> = {band: resolveBandLinks};

/**
 * Makes a utility mark follow a series in the same chart. A band that follows
 * a line series paints with that line's color. Put the same
 * definition in the chart's `series`.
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
