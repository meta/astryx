// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file axes.ts
 * @input A glyph with value axes and the props of one render
 * @output Exports `resolve`: axis values, CSS custom properties, an
 *   accessible label and warnings for undeclared axis props
 * @position Internal to Lab; the runtime half of glyph value axes, used by
 *   iconSet.ts
 *
 * Each declared axis takes its value from props, clamped to [min, max] and
 * snapped to the nearest anchor when `snap` is `anchors`. The value becomes
 * `--icon-<axis>`, and the label carries it to assistive technology.
 */

import type {AxisSpec} from './glyphTypes';

/** Props that are not axes. */
const BASE_PROPS: ReadonlySet<string> = new Set([
  'icon',
  'size',
  'variant',
  'title',
  'className',
  'style',
  'weight',
  'roundness',
  'colors',
  'transform',
]);

/** A glyph as the axis resolver reads it. */
export interface AxisGlyph {
  readonly name?: string;
  /** Axis name to declaration, as the glyph file stores it. */
  readonly axes?: unknown;
}

export interface ResolveOptions {
  /** Development mode: warnings also go to the console. Default true. */
  dev?: boolean;
}

export interface ResolvedAxes {
  /** CSS custom properties, e.g. `{'--icon-level': '0.6'}`. */
  style: Record<string, string>;
  values: Record<string, number>;
  warnings: string[];
  /** The filled axis labels joined with commas, or null when no axis has a label. */
  label: string | null;
}

function snap(value: number, anchors: readonly number[]): number {
  let best = anchors[0];
  for (let i = 1; i < anchors.length; i++) {
    if (Math.abs(anchors[i] - value) < Math.abs(best - value)) {
      best = anchors[i];
    }
  }
  return best;
}

function axesOf(
  glyph: AxisGlyph | null | undefined,
): Readonly<Record<string, AxisSpec>> {
  const axes = glyph ? glyph.axes : undefined;
  return axes && typeof axes === 'object'
    ? (axes as Readonly<Record<string, AxisSpec>>)
    : {};
}

/**
 * Resolves the glyph's declared axes from props. A numeric prop that names
 * an axis the glyph does not declare is ignored, with a warning, so plain
 * JS that passes `level` to a bell keeps working.
 */
export function resolve(
  glyph: AxisGlyph | null | undefined,
  props: Readonly<Record<string, unknown>> | null | undefined,
  options?: ResolveOptions,
): ResolvedAxes {
  const axes = axesOf(glyph);
  const dev = !options || options.dev !== false;
  const style: Record<string, string> = {};
  const values: Record<string, number> = {};
  const warnings: string[] = [];
  const labels: string[] = [];
  const has = (k: string): boolean =>
    Object.prototype.hasOwnProperty.call(axes, k);
  Object.keys(props ?? {}).forEach(key => {
    if (BASE_PROPS.has(key) || has(key)) {
      return;
    }
    if (typeof props?.[key] !== 'number') {
      return;
    }
    warnings.push(
      (glyph?.name || 'icon') + ' has no "' + key + '" axis; ignored',
    );
  });
  Object.keys(axes).forEach(name => {
    const spec = axes[name];
    const prop = props ? props[name] : undefined;
    let v = typeof prop === 'number' ? prop : spec.default;
    v = Math.min(spec.max, Math.max(spec.min, v));
    if (spec.snap === 'anchors' && spec.anchors && spec.anchors.length) {
      v = snap(v, spec.anchors);
    }
    values[name] = v;
    style['--icon-' + name] = String(v);
    if (spec.label) {
      const pct = Math.round(((v - spec.min) / (spec.max - spec.min)) * 100);
      labels.push(
        spec.label
          .replace('{percent}', pct + '%')
          .replace('{value}', String(v)),
      );
    }
  });
  if (dev && warnings.length && typeof console !== 'undefined') {
    warnings.forEach(w => {
      console.warn('[topoicon] ' + w);
    });
  }
  return {
    style,
    values,
    warnings,
    label: labels.length ? labels.join(', ') : null,
  };
}
