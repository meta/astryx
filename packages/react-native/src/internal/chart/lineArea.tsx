// Copyright (c) Meta Platforms, Inc. and affiliates.

/** LineChart and AreaChart: series as lines (core charts' curves), optionally filled to the baseline or stacked. */
import React from 'react';
import {useAstryx} from '../../theme/useAstryx';
import {
  naturalLine,
  polyline,
  smoothLine,
  stepLine,
} from '../../Vector/internal/path';
import {VectorPath} from '../../Vector/shapes';
import type {VectorShape} from '../../Vector/scene';
import type {BaseTargetProps} from '../base';
import {ChartFrame, type ChartSeriesInput, type Plot} from './ChartFrame';
import {chartColor, withAlpha, type ChartColor} from './palette';
import {valueDomain, type YBaseline} from './scale';

export type ChartCurve = 'linear' | 'monotone' | 'natural' | 'step';

export type LineAreaSeries = {
  id: string;
  label: string;
  values: readonly (number | null)[];
  color?: ChartColor | undefined;
};

export type LineAreaProps = {
  mode: 'line' | 'area';
  title?: string | undefined;
  subtitle?: string | undefined;
  categories: readonly string[];
  series: readonly LineAreaSeries[];
  height?: number | undefined;
  curve?: ChartCurve | undefined;
  stacked?: boolean | undefined;
  dots?: boolean | undefined;
  showGrid?: boolean | undefined;
  legend?: boolean | undefined;
  yDomain?: readonly [number, number] | undefined;
  yBaseline?: YBaseline | undefined;
  formatValue?: ((value: number) => string) | undefined;
  selectedIndex?: number | null | undefined;
  onSelectionChange?: ((index: number | null) => void) | undefined;
  rootProps?: BaseTargetProps | undefined;
};

/** Runs of consecutive non-null points (a null leaves a gap). */
function runs(
  points: readonly ({x: number; y: number} | null)[],
): {x: number; y: number}[][] {
  const out: {x: number; y: number}[][] = [];
  let cur: {x: number; y: number}[] = [];
  for (const p of points) {
    if (p) {
      cur.push(p);
    } else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) {
    out.push(cur);
  }
  return out;
}

const CURVES: Record<
  ChartCurve,
  (points: readonly {x: number; y: number}[]) => string
> = {
  linear: polyline,
  monotone: smoothLine,
  natural: naturalLine,
  step: stepLine,
};

export function LineAreaChart(props: LineAreaProps): React.JSX.Element {
  const {
    mode,
    title,
    subtitle,
    categories,
    series,
    height = 200,
    curve = 'monotone',
    stacked = false,
    dots = false,
    showGrid = true,
    yDomain,
    yBaseline = 'auto',
    formatValue,
  } = props;
  const a = useAstryx();
  const [own, setOwn] = React.useState<number | null>(null);
  const selected =
    props.selectedIndex !== undefined ? props.selectedIndex : own;
  const onSelect = (i: number | null) => {
    if (props.selectedIndex === undefined) {
      setOwn(i);
    }
    props.onSelectionChange?.(i);
  };
  const resolved: ChartSeriesInput[] = React.useMemo(
    () =>
      series.map((s, i) => ({
        id: s.id,
        label: s.label,
        values: s.values,
        color: chartColor(a, s.color, i),
      })),
    [series, a],
  );
  // Stacked: each series sits on the running total of those before it.
  const tops = React.useMemo(() => {
    if (!stacked) {
      return resolved.map(s => s.values);
    }
    const acc = categories.map(() => 0);
    return resolved.map(s =>
      s.values.map((v, i) => {
        if (v == null) {
          return null;
        }
        acc[i]! += v;
        return acc[i]!;
      }),
    );
  }, [stacked, resolved, categories]);
  const domain = React.useMemo<readonly [number, number]>(
    () => yDomain ?? valueDomain(tops, yBaseline, mode === 'area' || stacked),
    [tops, yDomain, yBaseline, mode, stacked],
  );
  const c = a.tokens.color;
  const pathFor = CURVES[curve] ?? smoothLine;
  const draw = React.useCallback(
    (plot: Plot): VectorShape[] => {
      const out: VectorShape[] = [];
      const base = plot.yOf(
        Math.max(plot.ticks.min, Math.min(plot.ticks.max, 0)),
      );
      const lines: VectorShape[] = [];
      resolved.forEach((s, si) => {
        const pts = tops[si]!.map((v, i) =>
          v == null ? null : {x: plot.xOf(i), y: plot.yOf(v)},
        );
        for (const run of runs(pts)) {
          if (mode === 'area' && run.length > 1) {
            const below = stacked && si > 0 ? tops[si - 1]! : null;
            const first = run[0]!;
            const last = run[run.length - 1]!;
            let d = pathFor(run);
            if (below) {
              // Down the previous series' top, right to left.
              const back = run
                .map(p => {
                  const i = Math.round(
                    categories.length <= 1 ? 0 : (p.x - plot.x) / plot.band,
                  );
                  const v = below[i];
                  return {x: p.x, y: v == null ? base : plot.yOf(v)};
                })
                .reverse();
              d += `L${back.map(p => `${p.x} ${p.y}`).join('L')}Z`;
            } else {
              d += `L${last.x} ${base}L${first.x} ${base}Z`;
            }
            out.push({
              d,
              fill: {
                type: 'linear',
                x1: 0,
                y1: 0,
                x2: 0,
                y2: 1,
                stops: [
                  {offset: 0, color: withAlpha(s.color, stacked ? 0.55 : 0.32)},
                  {offset: 1, color: withAlpha(s.color, stacked ? 0.35 : 0.02)},
                ],
              },
            });
          }
          if (run.length === 1) {
            lines.push({
              d: VectorPath.circle(run[0]!.x, run[0]!.y, 2.5),
              fill: s.color,
            });
          } else {
            lines.push({
              d: pathFor(run),
              stroke: s.color,
              strokeWidth: 2,
              strokeCap: 'round',
              strokeJoin: 'round',
              nonScalingStroke: true,
            });
          }
        }
        if (dots) {
          for (const p of pts) {
            if (p) {
              lines.push({
                d: VectorPath.circle(p.x, p.y, 3),
                fill: c.backgroundSurface,
                stroke: s.color,
                strokeWidth: 2,
                nonScalingStroke: true,
              });
            }
          }
        }
      });
      out.push(...lines);
      return out;
    },
    [
      resolved,
      tops,
      mode,
      stacked,
      pathFor,
      dots,
      categories.length,
      c.backgroundSurface,
    ],
  );
  const overlay = React.useCallback(
    (plot: Plot, sel: number | null): VectorShape[] => {
      if (sel === null || sel >= categories.length) {
        return [];
      }
      const x = Math.round(plot.xOf(sel)) + 0.5;
      const out: VectorShape[] = [
        {
          d: `M${x} ${plot.y}V${plot.y + plot.height}`,
          stroke: c.borderEmphasized,
          strokeWidth: 1,
          nonScalingStroke: true,
        },
      ];
      resolved.forEach((s, si) => {
        const v = tops[si]![sel];
        if (v == null) {
          return;
        }
        out.push({
          d: VectorPath.circle(plot.xOf(sel), plot.yOf(v), 4.5),
          fill: s.color,
          stroke: c.backgroundSurface,
          strokeWidth: 2,
          nonScalingStroke: true,
        });
      });
      return out;
    },
    [
      resolved,
      tops,
      categories.length,
      c.backgroundSurface,
      c.borderEmphasized,
    ],
  );
  return (
    <ChartFrame
      rootProps={props.rootProps}
      title={title}
      subtitle={subtitle}
      categories={categories}
      series={resolved}
      height={height}
      domain={domain}
      banded={false}
      formatValue={formatValue}
      showGrid={showGrid}
      legend={props.legend ?? series.length > 1}
      selectedIndex={selected ?? null}
      onSelect={onSelect}
      draw={draw}
      overlay={overlay}
    />
  );
}
