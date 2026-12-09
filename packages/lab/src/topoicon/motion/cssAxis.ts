// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cssAxis.ts
 * @input Two same-signature masters (keyframe 0 and 1), an axis name and a selector
 * @output Exports axisCSS, alignedStops, loopsToAbsoluteD, MAX_POINTS, MAX_STOPS
 * @position Internal to Lab; a build step uses it with the animator
 *
 * Writes CSS for an author-defined axis. The animator aligns the two masters,
 * and each stop becomes absolute path data with the same command list, so CSS
 * can transition `d` between stops. `--icon-<axis>` selects the nearest stop.
 */

import {
  frameAt,
  prepareMorph,
  sameSignature,
  signature,
  type MorphMaster,
} from './animator';

const AXIS_NAME = /^[a-z][a-z0-9-]{0,31}$/;
/** Performance cap on points per keyframe. */
export const MAX_POINTS = 4096;
/** Performance cap on stops: the CSS grows with each stop. */
export const MAX_STOPS = 9;

function num(v: number): string {
  const r = Math.round(v * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toString();
}

/**
 * Absolute M/L/Z path data. A loop with n points always gives "M", n-1 "L"
 * and "Z", so two aligned frames have the same command list. The renderer's
 * compact relative form does not give this guarantee.
 */
export function loopsToAbsoluteD(master: MorphMaster): string {
  const parts: string[] = [];
  for (const s of master.surfaces) {
    for (const loop of [s.outer, ...(s.holes ?? [])]) {
      loop.forEach((p, i) => {
        parts.push((i === 0 ? 'M' : 'L') + num(p[0]) + ' ' + num(p[1]));
      });
      parts.push('Z');
    }
  }
  return parts.join('');
}

function commandList(d: string): string {
  return d.replace(/[^MLZ]/g, '');
}

/** Aligned path data for each stop, plus the point count. */
export interface AlignedStops {
  ds: string[];
  points: number;
}

/**
 * Aligned path data for each stop `t` in `stops` (ascending, in [0, 1]).
 * Every stop has the same command list. Throws for a pair with a different
 * signature, because point interpolation cannot show a topology change.
 */
export function alignedStops(
  from: MorphMaster,
  to: MorphMaster,
  stops: number[],
): AlignedStops {
  if (!sameSignature(from, to)) {
    throw new Error(
      'axis keyframes must have the same signature ' +
        JSON.stringify(signature(from)) +
        ' vs ' +
        JSON.stringify(signature(to)) +
        '; use a discrete swap for this pair',
    );
  }
  const plan = prepareMorph(from, to);
  const ds = stops.map(t => loopsToAbsoluteD(frameAt(plan, t)));
  const list = commandList(ds[0]);
  const points = list.replace(/Z/g, '').length;
  if (points > MAX_POINTS) {
    throw new Error(
      'axis keyframe has ' + points + ' points (cap ' + MAX_POINTS + ')',
    );
  }
  for (const d of ds) {
    if (commandList(d) !== list) {
      throw new Error('aligned stops have different command lists');
    }
  }
  return {ds, points};
}

function validStops(stops: unknown): stops is number[] {
  if (
    !Array.isArray(stops) ||
    stops.length < 2 ||
    stops.length > MAX_STOPS ||
    stops[0] !== 0 ||
    stops[stops.length - 1] !== 1
  ) {
    return false;
  }
  for (let i = 1; i < stops.length; i++) {
    if (!(stops[i] > stops[i - 1])) {
      return false;
    }
  }
  return true;
}

/** Options for {@link axisCSS}. */
export interface AxisCSSOptions {
  /** Lower-case name; the custom property is `--icon-<axis>`. */
  axis: string;
  from: MorphMaster;
  to: MorphMaster;
  /** CSS selector of the element that holds the icon paths. */
  selector: string;
  /** Ascending stops from 0 to 1. Default `[0, 0.25, 0.5, 0.75, 1]`. */
  stops?: number[];
}

/** The CSS for one axis and the data behind it. */
export interface AxisCSSResult {
  css: string;
  ds: string[];
  stops: number[];
  points: number;
  property: string;
}

/**
 * CSS for one axis. An ancestor sets `--icon-<axis>`. Each path inside
 * `selector` reads it with `@container style()` and gets the path data of
 * the nearest stop. A change of value starts a CSS transition of `d`.
 * Safari does not apply `d` as a property, so keep the `d` attribute
 * (stop 0) on the path as a fallback.
 */
export function axisCSS(opts: AxisCSSOptions): AxisCSSResult {
  if (!AXIS_NAME.test(opts.axis || '')) {
    throw new TypeError('axis must match ' + String(AXIS_NAME));
  }
  const stops = opts.stops ?? [0, 0.25, 0.5, 0.75, 1];
  if (!validStops(stops)) {
    throw new TypeError(
      'stops must ascend from 0 to 1, at most ' + MAX_STOPS + ' values',
    );
  }
  const k = alignedStops(opts.from, opts.to, stops);
  const prop = '--icon-' + opts.axis;
  const sel = opts.selector;
  const css = [
    '@property ' + prop + ' {',
    '  syntax: "<number>"; inherits: true; initial-value: 0;',
    '}',
    sel + ' path {',
    '  d: path("' + k.ds[0] + '");',
    '  transition: d var(--icon-duration, 240ms) ease-in-out;',
    '}',
  ];
  // Nearest-stop ranges come first (later rules win). Exact matches follow
  // for browsers that support only exact style queries.
  for (let i = 1; i < stops.length; i++) {
    const lower = num((stops[i - 1] + stops[i]) / 2);
    css.push(
      '@container style(' + prop + ' >= ' + lower + ') {',
      '  ' + sel + ' path { d: path("' + k.ds[i] + '"); }',
      '}',
    );
  }
  for (let j = 1; j < stops.length; j++) {
    css.push(
      '@container style(' + prop + ': ' + num(stops[j]) + ') {',
      '  ' + sel + ' path { d: path("' + k.ds[j] + '"); }',
      '}',
    );
  }
  css.push(
    '@media (prefers-reduced-motion: reduce) {',
    '  ' + sel + ' path { transition: none; }',
    '}',
  );
  return {
    css: css.join('\n'),
    ds: k.ds,
    stops,
    points: k.points,
    property: prop,
  };
}
