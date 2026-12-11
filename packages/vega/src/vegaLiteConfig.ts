// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file vegaLiteConfig.ts
 * @input Astryx theme tokens via useTheme
 * @output Predefined Vega-Lite Config object for Astryx-themed charts, plus the
 *   compile-options merge that applies it
 * @position Utility module; consumed by VegaChart and exported standalone
 *
 * Ported from the internal Astryx data-viz config — structural config only.
 * Colors are wired through Astryx data tokens (see domainTokens/dataTokens.ts).
 *
 * SYNC: When modified, update this header and /packages/vega/README.md
 */

import {mergeConfig} from 'vega';
import type {Config as VegaLiteConfig} from 'vega-lite';
import {
  getChartColorsFromResolver,
  type TokenResolver,
} from '@astryxdesign/charts';
import type {CompileOptions} from './types';

// ---------------------------------------------------------------------------
// Constants (ported from XDSDataVizVegaLiteConstants)
// ---------------------------------------------------------------------------

/** Default stroke width for line marks */
export const DEFAULT_STROKE_WIDTH = 2;

/** Default point size for point marks */
export const DEFAULT_POINT_SIZE = 64;

/** Default legend orientation */
export const DEFAULT_LEGEND_ORIENT = 'right' as const;

/** Offset between legend and chart area */
export const LEGEND_OFFSET = 16;

/** Offset between title and chart area */
export const TITLE_OFFSET = 16;

// ---------------------------------------------------------------------------
// Config builder
// ---------------------------------------------------------------------------

/**
 * Build a Vega-Lite `Config` object themed with Astryx tokens.
 *
 * Call this inside a component that has access to `useXDSTheme()`:
 *
 * ```
 * const { token } = useXDSTheme();
 * const config = buildVegaLiteConfig(token);
 * ```
 *
 * The returned config sets axis styles, legend layout, line/point mark
 * defaults, title typography, and view chrome — everything except color
 * scales (which are set via `range` using the Astryx data-viz tokens).
 */
export function buildVegaLiteConfig(token: TokenResolver): VegaLiteConfig {
  return {
    axis: {
      domainColor: token('--color-icon-primary'),
      domainWidth: 0.5,
      gridColor: token('--color-background-muted'),
      labelColor: token('--color-text-secondary'),
      labelFont: token('--font-family-body'),
      labelFontSize: 12,
      labelLineHeight: 16,
      labelPadding: 8,
      tickCount: 5,
      ticks: false,
      title: null,
    },

    axisX: {
      grid: false,
    },

    axisXQuantitative: {
      domain: true,
    },

    axisY: {
      domain: false,
    },

    axisYQuantitative: {
      grid: true,
      gridWidth: 0.5,
    },

    background: token('--color-background-card'),

    legend: {
      labelColor: token('--color-text-secondary'),
      labelFont: token('--font-family-body'),
      labelFontSize: 12,
      labelPadding: 8,
      offset: LEGEND_OFFSET,
      orient: DEFAULT_LEGEND_ORIENT,
      rowPadding: 12,
      title: null,
      titleColor: token('--color-text-secondary'),
      titleFont: token('--font-family-heading'),
      titleFontSize: 16,
    },

    line: {
      strokeCap: 'round',
      strokeJoin: 'round',
      strokeWidth: DEFAULT_STROKE_WIDTH,
    },

    padding: 16,

    point: {
      shape: 'circle',
      size: DEFAULT_POINT_SIZE,
      fill: token('--color-background-card'),
    },

    range: {
      // Vega repeats the ten colors for more series.
      category: getChartColorsFromResolver(token).categorical(10),
      diverging: [
        token('--color-data-blue-5'),
        token('--color-data-blue-4'),
        token('--color-data-blue-3'),
        token('--color-data-blue-2'),
        token('--color-data-blue-1'),
        token('--color-data-gray-1'),
        token('--color-data-red-1'),
        token('--color-data-red-2'),
        token('--color-data-red-3'),
        token('--color-data-red-4'),
        token('--color-data-red-5'),
      ],
      heatmap: [
        token('--color-data-blue-1'),
        token('--color-data-blue-2'),
        token('--color-data-blue-3'),
        token('--color-data-blue-4'),
        token('--color-data-blue-5'),
      ],
      ordinal: [
        token('--color-data-blue-5'),
        token('--color-data-blue-4'),
        token('--color-data-blue-3'),
        token('--color-data-blue-2'),
        token('--color-data-blue-1'),
      ],
      ramp: [
        token('--color-data-blue-1'),
        token('--color-data-blue-2'),
        token('--color-data-blue-3'),
        token('--color-data-blue-4'),
        token('--color-data-blue-5'),
      ],
    },

    // Per mark, not `bandPaddingInner`: Vega-Lite reads the generic key first,
    // so a theme value there would outrank a caller's per-mark key.
    scale: {
      barBandPaddingInner: 0.1,
      rectBandPaddingInner: 0.1,
      tickBandPaddingInner: 0.1,
    },

    text: {
      color: token('--color-text-primary'),
    },

    title: {
      anchor: 'start',
      color: token('--color-text-primary'),
      subtitleFontWeight: 'normal',
      subtitleColor: token('--color-text-secondary'),
      offset: TITLE_OFFSET,
    },

    view: {
      stroke: null,
    },
  } satisfies VegaLiteConfig;
}

// ---------------------------------------------------------------------------
// Compile options
// ---------------------------------------------------------------------------

/**
 * Vega types `mergeConfig` against its own `Config`. Its `signals` shape
 * differs from Vega-Lite's, so this cast retypes it for a Vega-Lite config.
 */
const mergeVegaLiteConfig = mergeConfig as unknown as (
  ...configs: VegaLiteConfig[]
) => VegaLiteConfig;

type AxisOrient = 'top' | 'bottom' | 'left' | 'right';
type AxisChannel = 'x' | 'y';

const ORIENT_BLOCK: Record<AxisOrient, string> = {
  top: 'axisTop',
  bottom: 'axisBottom',
  left: 'axisLeft',
  right: 'axisRight',
};

const CHANNEL_BLOCK: Record<AxisChannel, string> = {x: 'axisX', y: 'axisY'};

const THEME_AXIS_BLOCKS = [
  {key: 'axisX', channel: 'x', isQuantitative: false},
  {key: 'axisY', channel: 'y', isQuantitative: false},
  {key: 'axisXQuantitative', channel: 'x', isQuantitative: true},
  {key: 'axisYQuantitative', channel: 'y', isQuantitative: true},
] as const;

const OPPOSITE_ORIENT: Record<AxisOrient, AxisOrient> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

interface DrawnAxis {
  readonly channel: AxisChannel;
  orient: AxisOrient;
  /** The encoding sets the orient, so Vega-Lite does not move the axis. */
  readonly isExplicit: boolean;
  readonly type: string;
}

/**
 * The axes a spec node draws, with the orients Vega-Lite gives them. An axis
 * without an `orient` takes the config's `axisX` or `axisY` orient, then its
 * `axis` orient, then the bottom or the left. A layer, and a `repeat` of
 * layers, passes its encoding to each view. Where a channel's axes are
 * independent, Vega-Lite moves a later view's axis without an `orient` to the
 * opposite side, as `parseLayerAxes` does. Inline data is not walked.
 */
function axesIn(
  node: unknown,
  configOrient: Record<AxisChannel, AxisOrient>,
  seen: WeakSet<object>,
  inherited: Record<string, unknown> = {},
): DrawnAxis[] {
  if (node === null || typeof node !== 'object' || seen.has(node)) {
    return [];
  }
  seen.add(node);
  if (Array.isArray(node)) {
    return node.flatMap(child => axesIn(child, configOrient, seen));
  }
  const {encoding, layer, repeat, spec, resolve} = node as {
    encoding?: unknown;
    layer?: unknown;
    repeat?: {layer?: unknown};
    spec?: unknown;
    resolve?: {
      scale?: Partial<Record<AxisChannel, string>>;
      axis?: Partial<Record<AxisChannel, string>>;
    };
  };
  const merged: Record<string, unknown> = {
    ...inherited,
    ...(encoding !== null && typeof encoding === 'object' ? encoding : {}),
  };
  const repeated = Array.isArray(repeat?.layer) ? repeat.layer : null;
  const views: unknown[] | null = Array.isArray(layer)
    ? layer
    : repeated !== null && spec != null
      ? repeated.map(() => spec)
      : null;
  const axes: DrawnAxis[] = [];
  for (const channel of views === null ? (['x', 'y'] as const) : []) {
    const def = merged[channel];
    if (def === null || typeof def !== 'object') {
      continue;
    }
    const {axis} = def as {axis?: {orient?: AxisOrient} | null};
    if (axis === null) {
      continue;
    }
    axes.push({
      channel,
      orient: axis?.orient ?? configOrient[channel],
      isExplicit: axis?.orient != null,
      type: positionType(def as Record<string, unknown>),
    });
  }
  for (const [key, value] of Object.entries(node)) {
    const isView = key === 'layer' || (repeated !== null && key === 'spec');
    if (
      key === 'data' ||
      key === 'datasets' ||
      key === 'encoding' ||
      (views !== null && isView)
    ) {
      continue;
    }
    axes.push(...axesIn(value, configOrient, seen));
  }
  if (views === null) {
    return axes;
  }
  // A repeated view is one object, so each copy is walked on its own.
  const perView = views.map(view =>
    axesIn(view, configOrient, repeated ? new WeakSet() : seen, merged),
  );
  for (const channel of ['x', 'y'] as const) {
    const isIndependent =
      resolve?.scale?.[channel] === 'independent' ||
      resolve?.axis?.[channel] === 'independent';
    const count = {top: 0, bottom: 0, left: 0, right: 0};
    for (const axis of perView.flat()) {
      if (axis.channel !== channel) {
        continue;
      }
      // Vega-Lite counts the side the axis asked for, not the side it moves
      // it to.
      const asked = axis.orient;
      if (
        isIndependent &&
        !axis.isExplicit &&
        count[asked] > 0 &&
        count[asked] > count[OPPOSITE_ORIENT[asked]]
      ) {
        axis.orient = OPPOSITE_ORIENT[asked];
      }
      count[asked]++;
    }
  }
  return [...axes, ...perView.flat()];
}

/**
 * The orients at which the spec draws an x or y axis, each with the field
 * types of the axes drawn there. `configs` are the caller's and the spec's
 * own configs, in the order Vega-Lite merges them.
 */
function drawnAxes(
  spec: unknown,
  configs: ReadonlyArray<VegaLiteConfig | undefined>,
): Record<AxisChannel, Map<AxisOrient, Set<string>>> {
  const merged = mergeVegaLiteConfig(
    ...configs.filter((config): config is VegaLiteConfig => config != null),
  ) as Record<string, {orient?: AxisOrient} | undefined>;
  const configOrient: Record<AxisChannel, AxisOrient> = {
    x: merged.axisX?.orient ?? merged.axis?.orient ?? 'bottom',
    y: merged.axisY?.orient ?? merged.axis?.orient ?? 'left',
  };
  const drawn: Record<AxisChannel, Map<AxisOrient, Set<string>>> = {
    x: new Map(),
    y: new Map(),
  };
  for (const {channel, orient, type} of axesIn(
    spec,
    configOrient,
    new WeakSet(),
  )) {
    const types = drawn[channel].get(orient) ?? new Set<string>();
    types.add(type);
    drawn[channel].set(orient, types);
  }
  for (const channel of ['x', 'y'] as const) {
    if (drawn[channel].size === 0) {
      drawn[channel].set(configOrient[channel], new Set(['quantitative']));
    }
  }
  return drawn;
}

/**
 * Vega-Lite and Vega resolve the axis blocks in different orders. A theme
 * per-axis value never outranks a key the caller or the spec sets. A value
 * set for every axis is dropped. A value set in some orient blocks moves to
 * the other drawn orients. A quantitative-only value moves only to an orient
 * whose axes are all quantitative.
 */
function withoutOverriddenAxisValues(
  theme: VegaLiteConfig,
  overrides: ReadonlyArray<VegaLiteConfig | undefined>,
  spec: unknown,
): VegaLiteConfig {
  const setIn = (name: string) =>
    new Set(
      overrides.flatMap(config =>
        Object.keys(
          (config as Record<string, object | undefined> | undefined)?.[name] ??
            {},
        ),
      ),
    );
  const drawn = drawnAxes(spec, overrides);
  const result: Record<string, Record<string, unknown> | unknown> = {
    ...theme,
  };
  for (const {key, channel, isQuantitative} of THEME_AXIS_BLOCKS) {
    const block = (
      theme as Record<string, Record<string, unknown> | undefined>
    )[key];
    if (!block) {
      continue;
    }
    // Vega ranks the orient blocks above `axisX` and `axisY`, so a value
    // moved to an orient block would outrank a key set there.
    const everywhere = new Set([
      ...setIn('axis'),
      ...setIn(CHANNEL_BLOCK[channel]),
      ...(isQuantitative ? setIn('axisQuantitative') : []),
    ]);
    const orients = [...drawn[channel].entries()].filter(
      ([, types]) => !isQuantitative || types.has('quantitative'),
    );
    const kept: Record<string, unknown> = {};
    for (const [prop, value] of Object.entries(block)) {
      const setAt = orients.filter(([orient]) =>
        setIn(ORIENT_BLOCK[orient]).has(prop),
      );
      if (!everywhere.has(prop) && setAt.length === 0) {
        kept[prop] = value;
        continue;
      }
      if (everywhere.has(prop)) {
        continue;
      }
      for (const [orient, types] of orients) {
        const isSetHere = setAt.some(([setOrient]) => setOrient === orient);
        const isExact =
          !isQuantitative || [...types].every(type => type === 'quantitative');
        if (!isSetHere && isExact) {
          const name = ORIENT_BLOCK[orient];
          result[name] = {
            ...((result[name] as Record<string, unknown> | undefined) ?? {}),
            [prop]: value,
          };
        }
      }
    }
    result[key] = kept;
  }
  // Vega-Lite ranks a mark type's block above `mark`, so a theme `line` or
  // `point` value would outrank a `mark` key the caller or the spec sets.
  const markKeys = setIn('mark');
  for (const key of ['line', 'point']) {
    const block = result[key] as Record<string, unknown> | undefined;
    if (block) {
      result[key] = Object.fromEntries(
        Object.entries(block).filter(([prop]) => !markKeys.has(prop)),
      );
    }
  }
  // The theme's point fill paints a hollow point's center. Vega-Lite ranks a
  // `fill` above a filled point's color, so a filled point would take the
  // background color and vanish.
  const point = result.point as Record<string, unknown> | undefined;
  const blocks = (name: string) =>
    overrides.map(
      config =>
        (
          config as
            Record<string, Record<string, unknown> | undefined> | undefined
        )?.[name],
    );
  const markConfig = (name: string) =>
    Object.assign({}, ...blocks(name)) as Record<string, unknown>;
  const styles: Record<string, Record<string, unknown>> = {};
  for (const block of blocks('style')) {
    for (const [name, style] of Object.entries(block ?? {})) {
      styles[name] = {...styles[name], ...(style as Record<string, unknown>)};
    }
  }
  // Without a spec, a config that fills points is the only sign.
  const fills =
    spec == null
      ? markConfig('point').filled === true ||
        markConfig('mark').filled === true
      : drawsFilledPoint(spec, markConfig, styles);
  if (point && fills) {
    result.point = Object.fromEntries(
      Object.entries(point).filter(([prop]) => prop !== 'fill'),
    );
  }
  return result as VegaLiteConfig;
}

/**
 * Whether the spec draws a filled point. A point mark is filled as Vega-Lite
 * resolves `filled`: its own value, then the named styles it reads (`point`,
 * then its own `style`), then the point config, then the mark config.
 * A line, area, rule or trail mark draws a filled point through the point
 * overlay Vega-Lite adds (its `getPointOverlay`): the mark's `point`, else
 * that mark type's config `point` or a `shape` encoding. The overlay is filled
 * unless it sets `filled: false`. Encodings pass down to layers. Inline data
 * and the spec's `config` are not walked; `markConfig` and `styles` read the
 * caller's and the spec's config.
 */
function drawsFilledPoint(
  spec: unknown,
  markConfig: (name: string) => Record<string, unknown>,
  styles: Record<string, Record<string, unknown>>,
): boolean {
  const seen = new WeakSet<object>();
  const stack: Array<[unknown, Record<string, unknown>]> = [[spec, {}]];
  while (stack.length > 0) {
    const [node, inherited] = stack.pop() as [unknown, Record<string, unknown>];
    if (node === null || typeof node !== 'object' || seen.has(node)) {
      continue;
    }
    seen.add(node);
    const {mark, encoding: own} = node as {
      mark?: unknown;
      encoding?: Record<string, unknown>;
    };
    const encoding = {...inherited, ...own};
    if (mark != null) {
      const markDef = (
        typeof mark === 'string' ? {type: mark} : mark
      ) as Record<string, unknown>;
      const type = String(markDef.type);
      if (['line', 'area', 'rule', 'trail'].includes(type)) {
        const overlay = pointOverlay(
          markDef.point,
          markConfig(type).point,
          encoding,
        );
        if (overlay != null && overlay.filled !== false) {
          return true;
        }
      } else if (type === 'point') {
        if (pointFilled(markDef, markConfig, styles)) {
          return true;
        }
      } else if (type === 'boxplot') {
        // A boxplot draws its outliers as a point mark styled
        // `boxplot-outliers`, from its `outliers` and the boxplot config.
        const own = markDef.outliers;
        const configured = markConfig('boxplot').outliers;
        // A min-max boxplot's whiskers reach every value, so it draws no
        // outliers.
        const extent = markDef.extent ?? markConfig('boxplot').extent;
        const part =
          extent === 'min-max'
            ? null
            : own === undefined
              ? (configured ?? {})
              : own;
        // The part's own keys come last, so its own `style` replaces
        // `boxplot-outliers`, as in Vega-Lite.
        const outlierMark: Record<string, unknown> = {
          ...(typeof configured === 'object' ? configured : {}),
          style: 'boxplot-outliers',
          ...(typeof own === 'object' ? own : {}),
        };
        if (part && pointFilled(outlierMark, markConfig, styles)) {
          return true;
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (
        key !== 'data' &&
        key !== 'datasets' &&
        key !== 'config' &&
        key !== 'encoding'
      ) {
        stack.push([value, encoding]);
      }
    }
  }
  return false;
}

// Vega-Lite's numeric and discretizing scale types.
const QUANTITATIVE_SCALES = new Set([
  'identity',
  'sequential',
  'linear',
  'log',
  'pow',
  'sqrt',
  'symlog',
  'quantile',
  'quantize',
  'threshold',
]);

const DATE_TIME_KEYS = [
  'year',
  'quarter',
  'month',
  'date',
  'day',
  'hours',
  'minutes',
  'seconds',
  'milliseconds',
];

/**
 * A position encoding's type as Vega-Lite infers it when none is set: an
 * array `sort` is ordinal; a `timeUnit` is temporal; a `bin` or an aggregate
 * other than argmin or argmax is quantitative; a numeric or discretizing
 * `scale.type` is quantitative and a time one temporal; a `datum` takes its
 * value's type; any other field is nominal.
 */
function positionType(def: Record<string, unknown>): string {
  if (typeof def.type === 'string') {
    return def.type;
  }
  if ('datum' in def) {
    const {datum} = def;
    if (typeof datum === 'number') {
      return 'quantitative';
    }
    if (
      datum !== null &&
      typeof datum === 'object' &&
      DATE_TIME_KEYS.some(key => key in datum)
    ) {
      return 'temporal';
    }
    return 'nominal';
  }
  if (Array.isArray(def.sort)) {
    return 'ordinal';
  }
  if (def.timeUnit != null) {
    return 'temporal';
  }
  const aggregate = def.aggregate;
  const isArgAggregate =
    aggregate !== null &&
    typeof aggregate === 'object' &&
    ('argmin' in aggregate || 'argmax' in aggregate);
  if (def.bin || (aggregate != null && !isArgAggregate)) {
    return 'quantitative';
  }
  const scaleType = (def.scale as {type?: string} | null | undefined)?.type;
  if (scaleType === 'time' || scaleType === 'utc') {
    return 'temporal';
  }
  if (scaleType != null && QUANTITATIVE_SCALES.has(scaleType)) {
    return 'quantitative';
  }
  return 'nominal';
}

/**
 * Whether a point mark resolves `filled` to true as Vega-Lite does: its own
 * value, then its styles (`point`, then its own `style`; a later one wins),
 * then the point config, then the mark config.
 */
function pointFilled(
  markDef: Record<string, unknown>,
  markConfig: (name: string) => Record<string, unknown>,
  styles: Record<string, Record<string, unknown>>,
): boolean {
  const styleNames = ['point', ...[markDef.style ?? []].flat()] as string[];
  const styleFilled = styleNames
    .map(name => styles[name]?.filled)
    .filter(value => value !== undefined)
    .pop();
  const filled =
    markDef.filled ??
    styleFilled ??
    markConfig('point').filled ??
    markConfig('mark').filled;
  return filled === true;
}

/** Vega-Lite's point overlay for a path mark, or null when it draws none. */
function pointOverlay(
  markPoint: unknown,
  configPoint: unknown,
  encoding: Record<string, unknown>,
): Record<string, unknown> | null {
  if (markPoint === 'transparent') {
    return null;
  }
  if (markPoint !== undefined) {
    return markPoint
      ? ((typeof markPoint === 'object' ? markPoint : {}) as Record<
          string,
          unknown
        >)
      : null;
  }
  if (configPoint || encoding.shape != null) {
    return (
      typeof configPoint === 'object' && configPoint !== null ? configPoint : {}
    ) as Record<string, unknown>;
  }
  return null;
}

/**
 * Layer the Astryx theme underneath a caller's Vega-Lite compile options.
 *
 * The themed config is the **base**; anything the caller passed in
 * `compileOptions.config` is merged on top and wins, key by key
 * (`vega`'s `mergeConfig`, so a partial override like `{axis: {grid: true}}`
 * only replaces that key rather than the whole `axis` block). A spec's own
 * inline `config` still wins over both — that is vega-lite's own precedence,
 * which compiles `mergeConfig(opt.config, spec.config)`. One exception: the
 * theme's axis, legend and title text blocks outrank a named `style` entry
 * (such as `style['guide-label']`).
 *
 * Pure and React-free, so `VegaChart`'s theming is testable without a DOM.
 *
 * @example
 * ```
 * const {token} = useTheme();
 * compile(spec, withAstryxConfig(token, compileOptions, spec));
 * ```
 */
export function withAstryxConfig(
  token: TokenResolver,
  compileOptions?: CompileOptions,
  spec?: {config?: VegaLiteConfig},
): CompileOptions {
  const theme = withoutOverriddenAxisValues(
    buildVegaLiteConfig(token),
    [compileOptions?.config as VegaLiteConfig | undefined, spec?.config],
    spec,
  );
  return {
    ...compileOptions,
    config: compileOptions?.config
      ? mergeVegaLiteConfig(theme, compileOptions.config)
      : theme,
  };
}
