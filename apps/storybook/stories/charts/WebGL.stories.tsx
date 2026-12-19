// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {expect, waitFor} from 'storybook/test';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import {Button, HStack, VStack} from '@astryxdesign/core';
import {
  Chart,
  dotGL,
  dotGLInteractive,
  heatmapGL,
  streamGL,
  type StreamGLHandle,
  ChartGrid,
  ChartAxis,
  useChartColors,
} from '@astryxdesign/charts';
import {createStreamSamples, scatterData, heatmapData} from './_data';

/**
 * WebGL marks draw on the GPU, for large or live data. This page shows a static
 * scatter (`dotGL`), the interactive-scatter example (`dotGLInteractive`), a
 * grid of colored cells (`heatmapGL`) and a streaming line (`streamGL`). Use
 * them when SVG marks would draw too many elements.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Marks/WebGL',
  component: Chart,
  tags: ['autodocs'],
  parameters: {controls: {disable: true}},
};
export default meta;

const axes = (
  <>
    <ChartAxis position="bottom" />
    <ChartAxis position="left" />
  </>
);

/**
 * Static, high-performance GPU scatter (`dotGL`) — one draw call, scales to
 * tens of thousands of points. Intentionally has NO hover/tooltip; for
 * interactivity see "Interactive scatter" below.
 */
export const Scatter: StoryObj = {
  name: 'Scatter — static (high-performance)',
  render: () => (
    <Chart
      data={scatterData}
      xKey="x"
      title="WebGL scatter — static (dotGL)"
      series={[dotGL('y', {color: '#3b82f6', size: 5})]}
      grid={<ChartGrid horizontal vertical />}
      axes={axes}
      height={400}
    />
  ),
};

/**
 * WebGL scatter (`dotGLInteractive`) with Chart's `tooltip`. Point at a dot
 * with a mouse or a hovering pen: the chart tooltip describes the dot nearest
 * the pointer, within the dot's radius + 8 px, rings it, and shows its x and y
 * to two decimals through `tooltip.render`. Touch and a pen in contact keep the
 * column tooltip of every chart.
 *
 * To check: hover a dot and compare the card with the axes; move between
 * close dots and the card follows the nearest one; hover a dot near the right
 * or top edge and the card stays whole, beside the dot; move off the dots and
 * the card closes.
 *
 * WebGL marks need a concrete color (a hex string), not a CSS variable, so
 * this story passes a color resolved for the current theme and mode by
 * `useChartColors()`.
 */
export const InteractiveScatter: StoryObj = {
  name: 'Interactive scatter — hover + tooltip',
  render: function InteractiveScatterStory() {
    const [color] = useChartColors().categorical(1);
    return (
      <Chart
        data={scatterData}
        xKey="x"
        title="WebGL scatter — interactive hover (dotGLInteractive)"
        series={[dotGLInteractive('y', {color, size: 6})]}
        tooltip={{
          render: (x, rows) => (
            <span>
              x: {Number(x).toFixed(2)}, y: {Number(rows[0]?.value).toFixed(2)}
            </span>
          ),
        }}
        grid={<ChartGrid horizontal vertical />}
        axes={axes}
        height={400}
      />
    );
  },
  play: async ({canvasElement}) => {
    const doc = canvasElement.ownerDocument;
    const view = doc.defaultView ?? window;
    const getSvg = () => canvasElement.querySelector<SVGSVGElement>('svg');
    // Chart's pointer layer is the transparent rect outside the clipped marks.
    const getEventSurface = () =>
      Array.from(
        canvasElement.querySelectorAll<SVGRectElement>(
          'svg rect[fill="transparent"]',
        ),
      ).find(rect => rect.closest('g[clip-path]') == null) ?? null;
    const getTooltip = () =>
      canvasElement.querySelector<HTMLElement>('[role="tooltip"]');
    const isTooltipOpen = () =>
      getTooltip()?.parentElement?.matches(':popover-open') ?? false;
    const axisTicks = (side: 'bottom' | 'left') =>
      Array.from(
        canvasElement.querySelectorAll<SVGTextElement>(
          `g[aria-label="${side} axis"] text`,
        ),
      )
        .filter(tick => tick.textContent?.trim())
        .map(tick => {
          const rect = tick.getBoundingClientRect();
          return {
            value: Number(tick.textContent),
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
        })
        .filter(tick => Number.isFinite(tick.value));

    await waitFor(() => {
      expect(getSvg()?.querySelector('canvas')).not.toBeNull();
      expect(getEventSurface()?.getBoundingClientRect().width).toBeGreaterThan(
        0,
      );
      expect(axisTicks('bottom').length).toBeGreaterThanOrEqual(2);
      expect(axisTicks('left').length).toBeGreaterThanOrEqual(2);
    });
    const svg = getSvg();
    const eventSurface = getEventSurface();
    if (!svg || !eventSurface) {
      throw new Error('Chart or its pointer layer did not render');
    }

    // The oracle places each datum through the rendered axis ticks, not
    // through the chart's scales, and picks the nearest dot within reach.
    const project = (
      ticks: ReturnType<typeof axisTicks>,
      axis: 'x' | 'y',
      value: number,
    ) => {
      const first = ticks[0];
      const last = ticks[ticks.length - 1];
      return (
        first[axis] +
        ((value - first.value) * (last[axis] - first[axis])) /
          (last.value - first.value)
      );
    };
    const xTicks = axisTicks('bottom');
    const yTicks = axisTicks('left');
    const plot = eventSurface.getBoundingClientRect();
    const points = scatterData.map((d, index) => ({
      index,
      x: project(xTicks, 'x', d.x),
      y: project(yTicks, 'y', d.y),
      text: `x: ${d.x.toFixed(2)}, y: ${d.y.toFixed(2)}`,
    }));
    // Each dot's card text is distinct, so a card names exactly one datum.
    expect(new Set(points.map(p => p.text)).size).toBe(points.length);
    // Dot size 6: radius 3 plus 8 px reach.
    const reach = 11;
    const nearest = (x: number, y: number) => {
      let best: (typeof points)[number] | null = null;
      let bestDistance = Infinity;
      for (const p of points) {
        const distance = Math.hypot(p.x - x, p.y - y);
        if (
          distance <= reach &&
          (distance < bestDistance ||
            (distance === bestDistance && best != null && p.index > best.index))
        ) {
          best = p;
          bestDistance = distance;
        }
      }
      return best;
    };
    // A clean target has no other dot within 2 px of its centre or of the
    // offset probe, so rounding in the tick projection cannot flip the pick.
    const offset = {x: 4, y: 3};
    const unambiguous = (x: number, y: number) => {
      const distances = points
        .map(p => Math.hypot(p.x - x, p.y - y))
        .sort((a, b) => a - b);
      return distances.length < 2 || distances[1] - distances[0] > 2;
    };
    const targets = points.filter(
      p =>
        p.x > plot.left + 2 &&
        p.x < plot.right - 2 &&
        p.y > plot.top + 2 &&
        p.y < plot.bottom - 2 &&
        unambiguous(p.x, p.y) &&
        unambiguous(p.x + offset.x, p.y + offset.y),
    );

    // One target in each cell of a 5 x 4 grid over the plot.
    const columns = 5;
    const rows = 4;
    const grid: (typeof targets)[number][] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const left = plot.left + (plot.width * column) / columns;
        const top = plot.top + (plot.height * row) / rows;
        const width = plot.width / columns;
        const height = plot.height / rows;
        const centerX = left + width / 2;
        const centerY = top + height / 2;
        const inCell = targets.filter(
          p =>
            p.x >= left &&
            p.x < left + width &&
            p.y >= top &&
            p.y < top + height,
        );
        inCell.sort(
          (a, b) =>
            Math.hypot(a.x - centerX, a.y - centerY) -
            Math.hypot(b.x - centerX, b.y - centerY),
        );
        if (inCell.length === 0) {
          throw new Error(`No clean target dot in grid cell ${row},${column}`);
        }
        grid.push(inCell[0]);
      }
    }

    // Synthetic pointer events, dispatched on Chart's pointer layer.
    const moveTo = (x: number, y: number, pointerType: string, buttons = 0) =>
      eventSurface.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: x,
          clientY: y,
          pointerType,
          buttons,
        }),
      );
    const expectCard = async (text: string) =>
      waitFor(
        () => {
          expect(isTooltipOpen()).toBe(true);
          expect(getTooltip()?.textContent).toBe(text);
        },
        {timeout: 500},
      );

    // Each target's centre and an offset point (two synthetic queries per
    // target) match the oracle's nearest dot. Targets alternate between mouse
    // and a hovering pen.
    const pointerTypes = ['mouse', 'pen'];
    const misses: string[] = [];
    for (const [i, target] of grid.entries()) {
      const pointerType = pointerTypes[i % pointerTypes.length];
      for (const probe of [
        {x: target.x, y: target.y},
        {x: target.x + offset.x, y: target.y + offset.y},
      ]) {
        // A real pointer reaches Chart's pointer layer only if nothing
        // painted above it takes the hit.
        expect(doc.elementFromPoint(probe.x, probe.y)).toBe(eventSurface);
        const expected = nearest(probe.x, probe.y);
        moveTo(probe.x, probe.y, pointerType);
        try {
          await expectCard(expected?.text ?? '');
        } catch {
          misses.push(
            `${pointerType} near datum ${target.index} expected ` +
              `"${expected?.text}", showed ` +
              `"${isTooltipOpen() ? getTooltip()?.textContent : 'no card'}"`,
          );
        }
      }
    }
    expect(
      `${grid.length * 2 - misses.length}/${grid.length * 2} picks match the nearest dot`,
    ).toBe(`${grid.length * 2}/${grid.length * 2} picks match the nearest dot`);
    expect(misses).toEqual([]);

    // At the dots nearest the right and top edges, the card is portalled out
    // of the svg's DOM, inside the viewport, and off its dot.
    const nearRight = targets.reduce((a, b) => (b.x > a.x ? b : a));
    const nearTop = targets.reduce((a, b) => (b.y < a.y ? b : a));
    const tooltip = getTooltip();
    const layer = tooltip?.parentElement;
    if (!tooltip || !layer) {
      throw new Error('Point card or its Layer host did not render');
    }
    for (const target of [nearRight, nearTop]) {
      moveTo(target.x, target.y, 'mouse');
      await expectCard(target.text);
      const card = layer.getBoundingClientRect();
      expect(svg.contains(tooltip)).toBe(false);
      expect(card.width).toBeGreaterThan(0);
      expect(card.left).toBeGreaterThanOrEqual(0);
      expect(card.top).toBeGreaterThanOrEqual(0);
      expect(card.right).toBeLessThanOrEqual(view.innerWidth);
      expect(card.bottom).toBeLessThanOrEqual(view.innerHeight);
      const coversDot =
        target.x >= card.left &&
        target.x <= card.right &&
        target.y >= card.top &&
        target.y <= card.bottom;
      expect(coversDot).toBe(false);
    }

    // A pen in contact keeps the column tooltip: the card describes the dot
    // nearest in x alone, with the column crosshair. It probes a point that
    // is outside every dot's reach, where point mode shows no card and draws
    // no crosshair, so only the column tooltip passes.
    const xGaps = (x: number) =>
      points.map(p => Math.abs(p.x - x)).sort((m, n) => m - n);
    const emptyY = (x: number) => {
      for (let y = plot.top + 2; y <= plot.bottom - 2; y += 2) {
        if (nearest(x, y) == null) {
          return y;
        }
      }
      return null;
    };
    const sample = grid.find(t => {
      const gaps = xGaps(t.x);
      return (gaps.length < 2 || gaps[1] - gaps[0] > 2) && emptyY(t.x) != null;
    });
    const probeY = sample ? emptyY(sample.x) : null;
    if (!sample || probeY == null) {
      throw new Error(
        'No target has a distinct x-nearest dot and an empty probe point',
      );
    }
    {
      const xNearest = points.reduce((m, n) =>
        Math.abs(n.x - sample.x) < Math.abs(m.x - sample.x) ? n : m,
      );
      const verticalLines = () =>
        Array.from(svg.querySelectorAll('line')).filter(
          line =>
            line.getAttribute('x1') === line.getAttribute('x2') &&
            line.getAttribute('y1') === '0',
        ).length;
      // A hovering pen at the probe is in point mode: no card, so only the
      // grid's own vertical lines match.
      moveTo(sample.x, probeY, 'pen');
      await waitFor(() => {
        expect(isTooltipOpen()).toBe(false);
      });
      const gridLines = verticalLines();
      moveTo(sample.x, probeY, 'pen', 1);
      await waitFor(() => {
        expect(getTooltip()?.textContent).toBe(xNearest.text);
        expect(verticalLines()).toBe(gridLines + 1);
      });
    }

    // React derives onPointerLeave from pointerout and its relatedTarget.
    eventSurface.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        relatedTarget: doc.body,
        pointerType: 'mouse',
      }),
    );
    await waitFor(() => {
      expect(isTooltipOpen()).toBe(false);
    });
  },
};

/**
 * GPU heatmap — a 2D grid of colored cells (traffic by hour x day). Color
 * encodes value, so `colorRange` is the blue sequential ramp.
 * `useChartColors().sequential.blue(5)` returns the darkest step first; the
 * story reverses it so the lightest step takes the lowest value.
 */
export const Heatmap: StoryObj = {
  render: function HeatmapStory() {
    const colorRange = useChartColors().sequential.blue(5).reverse();
    return (
      <Chart
        data={heatmapData}
        xKey="hour"
        title="Traffic heatmap"
        series={[
          heatmapGL({
            xKey: 'hour',
            yKey: 'day',
            valueKey: 'traffic',
            colorRange,
          }),
        ]}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" showAxisLine />
          </>
        }
        height={280}
      />
    );
  },
};

const STREAM_WINDOW = 60;
const STREAM_INITIAL_COUNT = 60;
const STREAM_INTERVAL_MS = 200;

type StreamSample = {x: number; y: number};

function createStream() {
  const next = createStreamSamples();
  return {next, samples: Array.from({length: STREAM_INITIAL_COUNT}, next)};
}

function replaySamples(handle: StreamGLHandle, samples: StreamSample[]) {
  handle.clear();
  for (const sample of samples) {
    handle.push(sample.x, sample.y);
  }
}

/**
 * Streaming line via an imperative push handle + a sliding domain window. It
 * starts from the same seeded samples on every load and then streams live.
 * Pause stops the stream; Step pushes one sample while paused; Reset returns to
 * the initial samples.
 */
export const Streaming: StoryObj = {
  render: function StreamingStory() {
    const streamRef = useRef<ReturnType<typeof createStream> | null>(null);
    if (streamRef.current == null) {
      streamRef.current = createStream();
    }
    // The stream mark creates its push handle only when the plot mounts, which
    // can be after this story's first effects. Each mount has an empty ring
    // buffer, so every new handle gets the samples so far.
    const [handleRef] = useState(() => {
      let handle: StreamGLHandle | null = null;
      const ref: MutableRefObject<StreamGLHandle | null> = {
        get current() {
          return handle;
        },
        set current(next) {
          handle = next;
          if (next != null) {
            replaySamples(next, streamRef.current?.samples ?? []);
          }
        },
      };
      return ref;
    });
    const [sampleCount, setSampleCount] = useState(STREAM_INITIAL_COUNT);
    const [isPaused, setIsPaused] = useState(false);

    const pushSample = useCallback(() => {
      const stream = streamRef.current;
      if (stream == null) {
        return;
      }
      const sample = stream.next();
      stream.samples.push(sample);
      handleRef.current?.push(sample.x, sample.y);
      setSampleCount(stream.samples.length);
    }, [handleRef]);

    const reset = () => {
      const stream = createStream();
      streamRef.current = stream;
      if (handleRef.current != null) {
        replaySamples(handleRef.current, stream.samples);
      }
      setSampleCount(STREAM_INITIAL_COUNT);
    };

    useEffect(() => {
      if (isPaused) {
        return;
      }
      const interval = setInterval(pushSample, STREAM_INTERVAL_MS);
      return () => clearInterval(interval);
    }, [isPaused, pushSample]);

    const windowEnd = Math.max(STREAM_WINDOW, sampleCount);
    return (
      <VStack gap={2}>
        <HStack gap={2}>
          <Button
            label={isPaused ? 'Resume' : 'Pause'}
            onClick={() => setIsPaused(paused => !paused)}
          />
          <Button label="Step" isDisabled={!isPaused} onClick={pushSample} />
          <Button label="Reset" onClick={reset} />
        </HStack>
        <Chart
          data={[]}
          xKey="x"
          title="Live stream (streamGL)"
          xDomain={[windowEnd - STREAM_WINDOW, windowEnd]}
          yDomain={[0, 100]}
          series={[streamGL({handleRef, color: '#3b82f6'})]}
          grid={<ChartGrid />}
          axes={axes}
          height={300}
        />
      </VStack>
    );
  },
};
