// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The live Anatomy chart and its visible labels.
 * @output Numbered teaching callouts that don't intercept chart input.
 * @position Docs-only layer over the stock Anatomy chart.
 */

import * as stylex from '@stylexjs/stylex';
import {useChart, xPixel} from '@astryxdesign/charts';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {useEffect, useState, type RefObject} from 'react';
import {createPortal} from 'react-dom';

const styles = stylex.create({
  layer: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
  },
  // Callouts use the inverted surface pair that tooltips use, not a status
  // or data color, so they don't read as an error or a series.
  leader: {stroke: colorVars['--color-background-inverted'], strokeWidth: 1.5},
  badge: {fill: colorVars['--color-background-inverted']},
  digit: {
    fill: colorVars['--color-background-surface'],
    fontSize: 11,
    fontWeight: 600,
    textAnchor: 'middle',
  },
});

type Anchor = {x: number; y: number};

type Callout = Anchor & {number: number; to: Anchor};

function outerLabel(host: HTMLElement, text: string) {
  return Array.from(host.querySelectorAll('span, div, p')).find(
    element => element.childElementCount === 0 && element.textContent === text,
  );
}

export function AnatomyAnnotations({
  hostRef,
  title,
  subtitle,
  target,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  title: string;
  subtitle: string;
  target: number;
}) {
  const {svgRef, margin, width, height, data, xKey, xScale, yScale, onPointer} =
    useChart();
  const [geometry, setGeometry] = useState<{
    plot: Anchor;
    labels: Callout[];
  } | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Measure the stock chart's HTML labels, which live outside its plot SVG.
  useEffect(() => {
    const host = hostRef.current;
    const svg = svgRef.current;
    if (!host || !svg) {
      return;
    }
    const elements = [
      outerLabel(host, title),
      outerLabel(host, subtitle),
      host.querySelector('[role="list"]'),
    ];
    const measure = () => {
      const root = host.getBoundingClientRect();
      const plot = svg.getBoundingClientRect();
      setGeometry({
        plot: {x: plot.left - root.left, y: plot.top - root.top},
        labels: elements.flatMap((element, index) => {
          if (!element) {
            return [];
          }
          const rect = element.getBoundingClientRect();
          const x = rect.left - root.left;
          const y = rect.top - root.top + rect.height / 2;
          return [{number: [1, 2, 5][index], x: x - 16, y, to: {x: x - 4, y}}];
        }),
      });
    };
    const observer = new ResizeObserver(measure);
    for (const element of [host, svg, ...elements]) {
      if (element) {
        observer.observe(element);
      }
    }
    measure();
    return () => observer.disconnect();
  }, [hostRef, svgRef, title, subtitle]);

  // Follow the same chart pointer stream as the built-in tooltip.
  useEffect(
    () => onPointer(event => setHoveredIndex(event.nearest?.dataIndex ?? null)),
    [onPointer],
  );

  const host = hostRef.current;
  if (!host || !geometry || !data.length || width <= 0) {
    return null;
  }
  const left = geometry.plot.x + margin.left;
  const top = geometry.plot.y + margin.top;
  const firstX = left + xPixel(data[0], xKey, xScale);
  const firstY = top + yScale(Number(data[0].online));
  const right = left + width;
  const leftCalloutX = geometry.labels[0]?.x ?? -16;
  const atRight = (number: number, y: number): Callout => ({
    number,
    x: right + 15,
    y,
    to: {x: right + 3, y},
  });
  const callouts = [
    ...geometry.labels,
    atRight(3, top + height),
    atRight(4, top + yScale(60)),
    atRight(7, top + yScale(target)),
    {number: 8, x: leftCalloutX, y: firstY, to: {x: firstX - 5, y: firstY}},
  ];
  // Callout 6 marks where the tooltip opens. It rests on the last week, so
  // every reader sees it, and follows the pointer while the tooltip is open.
  const tooltipIndex =
    hoveredIndex !== null && data[hoveredIndex]
      ? hoveredIndex
      : data.length - 1;
  const tooltipX = left + xPixel(data[tooltipIndex], xKey, xScale);
  callouts.push({
    number: 6,
    x: tooltipX,
    y: top - 14,
    to: {x: tooltipX, y: top - 2},
  });

  return createPortal(
    <svg
      aria-hidden="true"
      focusable="false"
      pointerEvents="none"
      {...stylex.props(styles.layer)}>
      {callouts.map(({number, x, y, to}) => (
        <g key={number}>
          <line
            x1={x}
            y1={y}
            x2={to.x}
            y2={to.y}
            {...stylex.props(styles.leader)}
          />
          <circle cx={x} cy={y} r={8} {...stylex.props(styles.badge)} />
          <text x={x} y={y + 4} {...stylex.props(styles.digit)}>
            {number}
          </text>
        </g>
      ))}
    </svg>,
    host,
  );
}
