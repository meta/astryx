// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file iconSet.ts
 * @input An icon set (its axes), a decoded glyph and the props of one render
 * @output Exports `define`, `withAxis`, `render`, and the `standard` and
 *   `mono` sets with the `monoWeight` axis
 * @position Internal to Lab; runs a set's axes over a glyph and renders it
 *   with renderer.ts or, on a pixel grid, with pixel.ts
 *
 * An axis is a typed function of its value that returns transforms (named
 * steps the runner applies) and deltas (drawn masters the glyph keeps at a
 * value). The set declares its axes; a glyph may add its own value axes.
 */

import {resolve as resolveAxes} from './axes';
import type {
  AxisDecl,
  AxisTypes,
  Delta,
  IconSet,
  IconSetSpec,
  MonoSet,
  SetGlyph,
  StandardSet,
  Transform,
} from './glyphTypes';
import {DEFAULT_INK, svgOpen} from './emit';
import {pixelate} from './pixel';
import {renderIcon, resolveMaster, type RenderOptions} from './renderer';
import {escapeXml} from '../format/svgEscape';
import type {IconColors} from '../format/types';

/** Props that are not axes. */
const BASE: ReadonlySet<string> = new Set([
  'icon',
  'size',
  'variant',
  'title',
  'style',
  'className',
  'colors',
]);

/** The props of one render: base props plus axis values. */
export interface SetRenderProps {
  variant?: string;
  size?: number;
  colors?: IconColors;
  /**
   * Accessible name. A glyph value axis with a label adds the value to the
   * name. Without a title or a value label the icon is decorative.
   */
  title?: string;
  [axis: string]: unknown;
}

/** One axis's step of a render. */
export interface PlanStep {
  axis: string;
  value: number;
  transforms: readonly Transform[];
  deltas: readonly Delta[];
}

export interface SetRenderResult {
  svg: string;
  plan: PlanStep[];
  warnings: string[];
  /** CSS custom properties from `css` transforms and the glyph's own axes. */
  style: Record<string, string | number>;
  /** The variant that rendered. */
  variant: string;
}

/** Declares an icon set. Every axis needs an `apply` function. */
export function define<A extends AxisTypes>(spec: IconSetSpec<A>): IconSet<A> {
  if (!spec || typeof spec.name !== 'string') {
    throw new TypeError('an icon set needs a name');
  }
  const axes: Record<string, AxisDecl<number>> = {};
  const declared: Readonly<Record<string, AxisDecl<number>>> = spec.axes ?? {};
  Object.keys(declared).forEach(k => {
    const a = declared[k];
    if (typeof a.apply !== 'function') {
      throw new TypeError('axis ' + k + ' needs apply(value, glyph, ctx)');
    }
    axes[k] = a;
  });
  return Object.freeze({
    name: spec.name,
    axes: Object.freeze(axes),
  }) as IconSet<A>;
}

/** A copy of the set with one axis replaced or added. A theme swaps behaviour this way. */
export function withAxis<
  A extends AxisTypes,
  K extends string,
  T extends number,
>(
  set: IconSet<A>,
  name: K,
  axis: AxisDecl<T>,
  newName?: string,
): IconSet<Omit<A, K> & {[P in K]: T}> {
  const axes: Record<string, AxisDecl<number>> = {...set.axes};
  axes[name] = axis;
  return define({name: newName || set.name + '+' + name, axes}) as IconSet<
    Omit<A, K> & {[P in K]: T}
  >;
}

/** Clamps or snaps a value to the axis declaration. */
function normalize(
  name: string,
  axis: AxisDecl<number>,
  value: number | undefined,
): [number, string | null] {
  if (value === undefined) {
    return [axis.default, null];
  }
  if (axis.values) {
    if (axis.values.indexOf(value) !== -1) {
      return [value, null];
    }
    let best = axis.values[0];
    axis.values.forEach(v => {
      if (Math.abs(v - value) < Math.abs(best - value)) {
        best = v;
      }
    });
    return [
      best,
      name +
        ' ' +
        value +
        ' is not one of ' +
        axis.values.join(', ') +
        '; using ' +
        best,
    ];
  }
  if (typeof axis.min === 'number' && value < axis.min) {
    return [axis.min, name + ' clamped to ' + axis.min];
  }
  if (typeof axis.max === 'number' && value > axis.max) {
    return [axis.max, name + ' clamped to ' + axis.max];
  }
  return [value, null];
}

function hasKey(o: object | null | undefined, k: string): boolean {
  return !!o && Object.prototype.hasOwnProperty.call(o, k);
}

/**
 * Renders a glyph with a set: the set's axes in declaration order, then the
 * glyph's own deltas and value axes. Unknown props are ignored with a warning.
 */
export function render(
  set: IconSet<AxisTypes>,
  glyph: SetGlyph,
  props?: SetRenderProps | null,
): SetRenderResult {
  const p: SetRenderProps = props ?? {};
  const warnings: string[] = [];
  const plan: PlanStep[] = [];
  const style = p.variant || 'outline';
  const ctx = {style, size: p.size || 24};
  const glyphAxes =
    glyph.axes && typeof glyph.axes === 'object' ? glyph.axes : null;
  Object.keys(p).forEach(k => {
    if (BASE.has(k) || hasKey(set.axes, k) || hasKey(glyphAxes, k)) {
      return;
    }
    warnings.push(
      (glyph.name || 'icon') +
        ': the set "' +
        set.name +
        '" has no "' +
        k +
        '" axis; ignored',
    );
  });
  const opts: RenderOptions = {
    icon: glyph,
    variant: style,
    size: ctx.size,
    colors: p.colors,
  };
  let delta = 0;
  let pixelGrid = 0;
  let chosen: string | null = null;
  const cssVars: Record<string, string | number> = {};
  Object.keys(set.axes).forEach(name => {
    const axis = set.axes[name];
    const raw = p[name];
    const n = normalize(name, axis, typeof raw === 'number' ? raw : undefined);
    if (n[1]) {
      warnings.push(n[1]);
    }
    const out = axis.apply(n[0], glyph, ctx) ?? {};
    const transforms = out.transforms ?? [];
    const deltas = out.deltas ?? [];
    plan.push({axis: name, value: n[0], transforms, deltas});
    transforms.forEach(t => {
      if (t.name === 'offset') {
        delta += t.delta;
        if (t.filledRule !== undefined) {
          opts.filledRule = t.filledRule;
        }
        if (t.protectDots !== undefined) {
          opts.protectDots = t.protectDots;
        }
      } else if (t.name === 'scale') {
        opts.transform = [t.k, 0, 0, t.k, 12 * (1 - t.k), 12 * (1 - t.k)];
      } else if (t.name === 'pixel') {
        pixelGrid = t.grid;
      } else if (t.name === 'css') {
        cssVars[t.property] = t.value;
      } else {
        warnings.push(
          'unknown transform ' +
            (t as {name: string}).name +
            ' from axis ' +
            name,
        );
      }
    });
    deltas.forEach(d => {
      chosen = d.variant;
    });
  });
  // The glyph's own deltas at given values win over generation.
  const own = glyph.deltas ?? {};
  Object.keys(own).forEach(key => {
    const parts = key.split('=');
    if (
      parts.length === 2 &&
      String(plan.filter(s => s.axis === parts[0]).map(s => s.value)[0]) ===
        parts[1]
    ) {
      chosen = own[key];
    }
  });
  let variant: string;
  if (chosen && glyph.variants[chosen]) {
    variant = chosen;
    delta = 0;
  } else {
    variant = glyph.variants[style] ? style : 'outline';
  }
  opts.variant = variant;
  opts.weight = delta;
  // The glyph's own value axes: CSS custom properties; the values reach assistive technology through the label.
  let valueLabel: string | null = null;
  if (glyphAxes) {
    // The set's own axes are not glyph axes, so they must not warn here.
    const glyphProps: Record<string, unknown> = {};
    Object.keys(p).forEach(k => {
      if (!hasKey(set.axes, k)) {
        glyphProps[k] = p[k];
      }
    });
    const res = resolveAxes(glyph, glyphProps, {dev: true});
    Object.keys(res.style).forEach(k => {
      cssVars[k] = res.style[k];
    });
    valueLabel = res.label;
  }
  const title =
    [p.title, valueLabel].filter(part => !!part).join(', ') || undefined;
  if (title) {
    opts.title = title;
  }
  let svg: string;
  if (pixelGrid) {
    // A coloring has no surfaces: the pixel grid draws its base master.
    const m = glyph.variants[coloringBase(glyph, variant) ?? variant];
    const px = pixelate(m && 'surfaces' in m ? m : {surfaces: []}, {
      grid: pixelGrid,
      stroke: 2 + 2 * delta,
    });
    svg =
      svgOpen(ctx.size, {title}).replace(
        /^<svg /,
        '<svg shape-rendering="crispEdges" ',
      ) +
      '<path d="' +
      escapeXml(px.d) +
      '" fill="' +
      escapeXml((p.colors && p.colors.ink) || DEFAULT_INK) +
      '"/></svg>';
  } else {
    const r = renderIcon(opts);
    svg = r.svg;
    r.warnings.forEach(w => {
      warnings.push(w);
    });
  }
  return {svg, plan, warnings, style: cssVars, variant};
}

// ------------------------------------------------------------------
// Two sets that share the same glyphs and differ only in their axes.
// ------------------------------------------------------------------

const WEIGHTS = [300, 400, 500, 600, 700] as const;
const PIXEL_GRIDS = [0, 8, 10, 12, 16, 24] as const;

/** The base variant of a coloring (duotone) style, or null for a master style. */
function coloringBase(glyph: SetGlyph, style: string): string | null {
  const variant = glyph.variants[style] as {base?: unknown} | undefined;
  return variant !== undefined &&
    typeof variant.base === 'string' &&
    variant.base in glyph.variants
    ? variant.base
    : null;
}

/**
 * The default set. Weight follows the font-matched stroke and uses the
 * glyph's drawn masters where they exist; filled glyphs use the filled
 * rule; the pixel grid is an axis too.
 */
export const standard: StandardSet = define({
  name: 'standard',
  axes: {
    weight: {
      type: 'enum',
      values: WEIGHTS,
      default: 500,
      apply(w, glyph, ctx) {
        const base = coloringBase(glyph, ctx.style);
        if (base !== null) {
          // A coloring has no drawn masters of its own: it follows its base
          // anchor by an offset, so the wash stays on the same geometry.
          const anchor = resolveMaster(
            {variants: {[base]: glyph.variants[base]}},
            {style: base, weight: w, size: 24},
          );
          return {transforms: [{name: 'offset', delta: anchor.weight}]};
        }
        const pick = resolveMaster(glyph, {
          style: ctx.style,
          weight: w,
          size: 24,
        });
        if (pick.weight === 0 && pick.variant !== ctx.style) {
          return {deltas: [{variant: pick.variant}]};
        }
        return {transforms: [{name: 'offset', delta: pick.weight}]};
      },
    },
    pixelGrid: {
      type: 'enum',
      values: PIXEL_GRIDS,
      default: 0,
      apply(g) {
        return g ? {transforms: [{name: 'pixel', grid: g}]} : {};
      },
    },
  },
});

/**
 * The mono weight: the stroke is proportional to the weight (2u at 500),
 * as one uniform offset on every loop, dots and knockouts included. Any
 * value from 100 to 900; no drawn masters.
 */
export const monoWeight: AxisDecl<number> = {
  type: 'number',
  min: 100,
  max: 900,
  default: 500,
  apply(w) {
    return {
      transforms: [
        {
          name: 'offset',
          delta: w / 500 - 1,
          filledRule: null,
          protectDots: false,
        },
      ],
    };
  },
};

/** The standard set with the mono weight. */
export const mono: MonoSet = withAxis(standard, 'weight', monoWeight, 'mono');
