// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartTooltip.pointMode.test.tsx
 * @input Charts drawn with dot marks (and mixed controls) inside Chart, with
 *   pointer events fired on Chart's pointer layer
 * @output Proof of the point-mode record: the mode table and input types,
 *   the nearest-dot pick, one-row content, composition, closure, the single
 *   highlight, placement beside the dot, same-pick moves that read no layout
 *   and commit nothing, demand-only pick work, StrictMode and two charts
 * @position Charts unit tests. jsdom has no layout: an identity screen matrix
 *   makes client coordinates the plot coordinates Chart dispatches, and
 *   element boxes are stubbed where placement is checked. Real-browser
 *   geometry is proved by the WebGL story's play function.
 */

import {StrictMode, Profiler, useContext} from 'react';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act, fireEvent} from '@testing-library/react';
import {flushSync} from 'react-dom';
import type * as ReactDOM from 'react-dom';
import {Chart} from './Chart';
import {ChartAxis} from './ChartAxis';
import {ChartTooltip} from './ChartTooltip';
import {dot} from './marks/dot';
import {dotGLInteractive} from './marks/dotGLInteractive';
import {line} from './marks/line';
import {referenceLine} from './marks/referenceLine';
import {trendLine} from './marks/trendLine';
import * as pointPick from './pointPick';
import type {SeriesDef} from './types';
import {
  ChartSeriesHighlightContext,
  type ChartSeriesHighlightValue,
} from './seriesHighlight';

vi.mock('react-dom', async importOriginal => {
  const actual = await importOriginal<typeof ReactDOM>();
  return {...actual, flushSync: vi.fn(actual.flushSync)};
});
vi.mock('./pointPick', async importOriginal => {
  const actual = await importOriginal<typeof pointPick>();
  return {...actual, buildPointIndex: vi.fn(actual.buildPointIndex)};
});

const MARGIN = {left: 48, top: 24};

let resizeCallbacks: ResizeObserverCallback[];
// Every observe() call: the callback, the element and its options.
let resizeObservations: {
  callback: ResizeObserverCallback;
  target: Element;
  options?: ResizeObserverOptions;
  disconnected: () => boolean;
}[];
const svgElementProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
const svgRootProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
let savedGetScreenCTM: PropertyDescriptor | undefined;
let savedCreateSVGPoint: PropertyDescriptor | undefined;
let openHosts: WeakSet<Element>;
let restorePopover: () => void;

beforeEach(() => {
  resizeCallbacks = [];
  resizeObservations = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly cb: ResizeObserverCallback;
      private gone = false;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
        resizeCallbacks.push(cb);
      }
      observe(target: Element, options?: ResizeObserverOptions) {
        resizeObservations.push({
          callback: this.cb,
          target,
          options,
          disconnected: () => this.gone,
        });
      }
      unobserve() {}
      disconnect() {
        this.gone = true;
      }
    },
  );
  savedGetScreenCTM = Object.getOwnPropertyDescriptor(
    svgElementProto,
    'getScreenCTM',
  );
  savedCreateSVGPoint = Object.getOwnPropertyDescriptor(
    svgRootProto,
    'createSVGPoint',
  );
  svgElementProto.getScreenCTM = () => ({inverse: () => ({})});
  svgRootProto.createSVGPoint = () => ({
    x: 0,
    y: 0,
    matrixTransform(this: {x: number; y: number}) {
      return {x: this.x, y: this.y};
    },
  });
  // Track which Layer hosts are open, whatever jsdom does with popovers.
  openHosts = new WeakSet();
  const show = HTMLElement.prototype.showPopover;
  const hide = HTMLElement.prototype.hidePopover;
  HTMLElement.prototype.showPopover = function (this: HTMLElement) {
    openHosts.add(this);
    show?.call(this);
  };
  HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
    openHosts.delete(this);
    hide?.call(this);
  };
  restorePopover = () => {
    HTMLElement.prototype.showPopover = show;
    HTMLElement.prototype.hidePopover = hide;
  };
  vi.mocked(flushSync).mockClear();
  vi.mocked(pointPick.buildPointIndex).mockClear();
});

afterEach(() => {
  restorePopover();
  vi.unstubAllGlobals();
  if (savedGetScreenCTM) {
    Object.defineProperty(svgElementProto, 'getScreenCTM', savedGetScreenCTM);
  } else {
    delete svgElementProto.getScreenCTM;
  }
  if (savedCreateSVGPoint) {
    Object.defineProperty(svgRootProto, 'createSVGPoint', savedCreateSVGPoint);
  } else {
    delete svgRootProto.createSVGPoint;
  }
});

function measureAll(width = 600) {
  act(() => {
    for (const cb of resizeCallbacks) {
      cb(
        [{contentRect: {width}} as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    }
  });
}

function chartParts(root: ParentNode) {
  const svg = root.querySelector('svg')!;
  const plot = svg.querySelector('g[clip-path]')!;
  const pointerLayer = Array.from(
    svg.querySelectorAll('rect[fill="transparent"]'),
  ).find(rect => !plot.contains(rect)) as SVGRectElement;
  // The dots each SVG dot series paints, in series order.
  const dotCircles = (seriesIndex: number) =>
    Array.from(plot.children[seriesIndex].querySelectorAll('circle'));
  return {svg, plot, pointerLayer, dotCircles};
}

function centre(circle: Element) {
  return {
    x: Number(circle.getAttribute('cx')),
    y: Number(circle.getAttribute('cy')),
  };
}

type Input = {pointerType: string; buttons?: number; pressure?: number};
const MOUSE: Input = {pointerType: 'mouse'};

function move(layer: Element, x: number, y: number, input: Input = MOUSE) {
  fireEvent.pointerMove(layer, {
    clientX: x,
    clientY: y,
    pointerType: input.pointerType,
    buttons: input.buttons ?? 0,
    pressure: input.pressure ?? 0,
  });
}

const card = () =>
  document.querySelector('[role="tooltip"]') as HTMLElement | null;
const cardOpen = () => {
  const c = card();
  const host = c?.parentElement;
  return (
    !!c &&
    !!host &&
    openHosts.has(host) &&
    host.style.display !== 'none' &&
    c.textContent !== ''
  );
};
const highlightRings = (plotRoot: Element) =>
  Array.from(
    plotRoot.closest('svg')!.querySelectorAll<SVGCircleElement>('circle'),
  ).filter(
    c => c.getAttribute('r') === '4' && c.getAttribute('stroke-width') === '2',
  );
const crosshairs = (svg: SVGSVGElement) =>
  Array.from(svg.querySelectorAll('line')).filter(
    l =>
      l.getAttribute('x1') === l.getAttribute('x2') &&
      l.getAttribute('y1') === '0',
  );

// Two series. A's dot at row 1 and B's dot at row 0 sit close in x but far
// apart in y, so the x-nearest row and the nearest dot differ.
const DATA = [
  {x: 1, a: 10, b: 90},
  {x: 1.2, a: 80, b: 20},
  {x: 5, a: 50, b: 50},
];

function renderDots(
  series: () => SeriesDef[] = () => [
    dot('a', {radius: 4}),
    dot('b', {radius: 4}),
  ],
  props: Partial<React.ComponentProps<typeof Chart>> = {},
  data: Record<string, unknown>[] = DATA,
) {
  const s = series();
  const utils = render(
    <Chart data={data} xKey="x" series={s} tooltip {...props} />,
  );
  measureAll();
  return {...utils, series: s, ...chartParts(utils.container)};
}

describe('point mode selection', () => {
  it('describes the nearest dot in x and y, not the row nearest in x', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x + 2, aRow1.y + 1);
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toContain('a');
    expect(card()!.textContent).toContain('80');
    expect(card()!.textContent).not.toContain('20');
  });

  it('keeps x-group rows on a chart that mixes dots with a line', () => {
    const {pointerLayer, plot} = renderDots(() => [
      dot('a', {radius: 4}),
      line('b'),
    ]);
    const aRow1 = centre(plot.children[0].querySelectorAll('circle')[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    expect(card()!.textContent).toContain('80');
    expect(card()!.textContent).toContain('20');
  });

  it('ignores a reference line when choosing the mode', () => {
    const {pointerLayer, dotCircles} = renderDots(() => [
      dot('a', {radius: 4}),
      dot('b', {radius: 4}),
      referenceLine({y: 30}),
    ]);
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(card()!.textContent).toContain('90');
    expect(card()!.textContent).not.toContain('10');
  });

  it('ignores a trend line when choosing the mode', () => {
    const {pointerLayer, dotCircles} = renderDots(() => [
      dot('a', {radius: 4}),
      dot('b', {radius: 4}),
      trendLine('a'),
    ]);
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(card()!.textContent).toContain('90');
    expect(card()!.textContent).not.toContain('10');
  });

  it('picks a dot whose x is a Date or a numeric string on an xDomain window', () => {
    const day = (n: number) => Date.UTC(2026, 0, n);
    const cases: [Record<string, unknown>[], [number, number]][] = [
      [
        [
          {x: new Date(day(1)), a: 10},
          {x: new Date(day(5)), a: 50},
          {x: new Date(day(9)), a: 90},
        ],
        [day(0), day(10)],
      ],
      [
        [
          {x: '1', a: 10},
          {x: '5', a: 50},
          {x: '9', a: 90},
        ],
        [0, 10],
      ],
    ];
    for (const [data, xDomain] of cases) {
      const {pointerLayer, dotCircles, unmount} = renderDots(
        () => [dot('a', {radius: 4})],
        {xDomain},
        data,
      );
      const c = centre(dotCircles(0)[1]);
      move(pointerLayer, c.x, c.y);
      expect(cardOpen()).toBe(true);
      expect(card()!.textContent).toContain('50');
      unmount();
    }
  });

  it('closes the card beyond every dot’s reach', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    const host = card()!.parentElement!;
    // Radius 4 + 8 px reach; 13 px away is a miss.
    move(pointerLayer, c.x + 13, c.y);
    expect(cardOpen()).toBe(false);
    expect(openHosts.has(host)).toBe(false);
  });
});

describe('point mode inputs', () => {
  it('uses point mode for a hovering pen and x-group for a pen in contact', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'pen', buttons: 0});
    expect(card()!.textContent).not.toContain('20');
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'pen', buttons: 1});
    expect(card()!.textContent).toContain('80');
    expect(card()!.textContent).toContain('20');
  });

  it('treats a pen as in contact by tip pressure or the tip bit, not by its barrel button', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    // Barrel button held, tip in the air: still hovering, so point mode, also
    // with the 0.5 pressure that hardware without pressure support reports.
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'pen', buttons: 2});
    expect(card()!.textContent).not.toContain('20');
    move(pointerLayer, aRow1.x + 1, aRow1.y, {
      pointerType: 'pen',
      buttons: 2,
      pressure: 0.5,
    });
    expect(card()!.textContent).not.toContain('20');
    // Tip touching with pressure, no button bits reported: contact, x-group.
    move(pointerLayer, aRow1.x, aRow1.y, {
      pointerType: 'pen',
      buttons: 0,
      pressure: 0.4,
    });
    expect(card()!.textContent).toContain('20');
  });

  it('treats a pen eraser touching the surface as contact', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'pen', buttons: 0});
    expect(card()!.textContent).not.toContain('20');
    // An eraser in contact reports button 5 (buttons 32), not the tip bit.
    move(pointerLayer, aRow1.x, aRow1.y, {
      pointerType: 'pen',
      buttons: 32,
      pressure: 0.5,
    });
    expect(card()!.textContent).toContain('80');
    expect(card()!.textContent).toContain('20');
  });

  it('keeps the index across a switch from touch back to hover', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'touch'});
    move(pointerLayer, aRow1.x + 1, aRow1.y);
    expect(cardOpen()).toBe(true);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
  });

  it('keeps x-group for touch, and a switch from hover leaves no point card', () => {
    const {pointerLayer, dotCircles, plot} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    expect(highlightRings(plot)).toHaveLength(1);
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'touch'});
    // The x-group card for row 1 shows both series; one card exists.
    expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);
    expect(card()!.textContent).toContain('80');
    expect(card()!.textContent).toContain('20');
    expect(highlightRings(plot)).toHaveLength(2);
  });
});

describe('point mode content', () => {
  it('shows one row, labelled with its series when the chart has several', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    const text = card()!.textContent!;
    expect(text).toContain('b');
    expect(text).toContain('90');
    expect(text).not.toContain('10');
  });

  it('shows the bare value for a single dot series', () => {
    const {pointerLayer, dotCircles} = renderDots(() => [
      dot('a', {radius: 4}),
    ]);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(card()!.textContent).toBe('550');
  });

  it('passes the raw x value and the picked row to a custom render', () => {
    const renderCard = vi.fn((x: unknown, rows: {value: unknown}[]) => (
      <span>{`${String(x)}|${rows.length}|${String(rows[0]?.value)}`}</span>
    ));
    const {pointerLayer, dotCircles} = renderDots(undefined, {
      tooltip: {render: renderCard},
    });
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(card()!.textContent).toBe('1|1|90');
  });
});

describe('point mode composition and closure', () => {
  it('shows no card and no highlight when a composed tooltip omits the picked series', () => {
    const a = dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container} = render(
      <Chart data={DATA} xKey="x" series={[a, b]}>
        <ChartTooltip series={[a]} />
      </Chart>,
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(cardOpen()).toBe(false);
    expect(highlightRings(plot)).toHaveLength(0);
    // An included series still opens its card.
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    expect(cardOpen()).toBe(true);
  });

  it('closes when a composed tooltip drops the picked series', () => {
    const a = dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={[a, b]}>
        <ChartTooltip series={[a, b]} />
      </Chart>,
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(cardOpen()).toBe(true);
    const host = card()!.parentElement!;
    rerender(
      <Chart data={DATA} xKey="x" series={[a, b]}>
        <ChartTooltip series={[a]} />
      </Chart>,
    );
    expect(card()!.textContent).toBe('');
    expect(openHosts.has(host)).toBe(false);
    expect(highlightRings(plot)).toHaveLength(0);
  });

  it('closes on leave and reopens on a later pick', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    const host = card()!.parentElement!;
    fireEvent.pointerLeave(pointerLayer);
    expect(cardOpen()).toBe(false);
    expect(openHosts.has(host)).toBe(false);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
  });

  it('closes when a data change leaves the pick ineligible', () => {
    const series = [dot('a', {radius: 4})];
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={series} tooltip />,
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    const host = card()!.parentElement!;
    const missing = DATA.map((d, i) => (i === 2 ? {...d, a: undefined} : d));
    rerender(<Chart data={missing} xKey="x" series={series} tooltip />);
    expect(card()!.textContent).toBe('');
    expect(openHosts.has(host)).toBe(false);
    expect(highlightRings(plot)).toHaveLength(0);
  });

  it('closes the Layer when a new custom render returns null for the same pick, and reopens with content', () => {
    const series = [dot('a', {radius: 4})];
    const content = {render: () => <span>picked</span>};
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={series} tooltip={content} />,
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    const host = card()!.parentElement!;
    expect(openHosts.has(host)).toBe(true);
    rerender(
      <Chart
        data={DATA}
        xKey="x"
        series={series}
        tooltip={{render: () => null}}
      />,
    );
    expect(openHosts.has(host)).toBe(false);
    expect(highlightRings(plot)).toHaveLength(1);
    rerender(<Chart data={DATA} xKey="x" series={series} tooltip={content} />);
    expect(cardOpen()).toBe(true);
  });

  it('keeps the card shut but the highlight on when a custom render returns null', () => {
    const {pointerLayer, dotCircles, plot} = renderDots(undefined, {
      tooltip: {render: () => null},
    });
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(false);
    expect(highlightRings(plot)).toHaveLength(1);
  });

  it('switches content between series at the same row', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const aRow0 = centre(dotCircles(0)[0]);
    const bRow0 = centre(dotCircles(1)[0]);
    move(pointerLayer, aRow0.x, aRow0.y);
    expect(card()!.textContent).toContain('10');
    move(pointerLayer, bRow0.x, bRow0.y);
    expect(card()!.textContent).toContain('90');
    expect(card()!.textContent).not.toContain('10');
  });
});

describe('point mode and x-group switching', () => {
  it('clears a grouped card when a hover miss or leave follows a re-subscription', () => {
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const chart = (placement: 'right' | 'left') => (
      <Chart data={DATA} xKey="x" series={series} tooltip={{placement}} />
    );
    const {container, rerender} = render(chart('right'));
    measureAll();
    const {svg, pointerLayer, dotCircles} = chartParts(container);
    const aRow1 = centre(dotCircles(0)[1]);
    // Touch shows the grouped card for the x-nearest row.
    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'touch'});
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toContain('20');
    expect(crosshairs(svg)).toHaveLength(1);
    // A new placement re-subscribes the tooltip to the pointer stream.
    rerender(chart('left'));
    move(pointerLayer, aRow1.x + 200, aRow1.y);
    expect(cardOpen()).toBe(false);
    expect(crosshairs(svg)).toHaveLength(0);

    move(pointerLayer, aRow1.x, aRow1.y, {pointerType: 'touch'});
    expect(cardOpen()).toBe(true);
    rerender(chart('right'));
    fireEvent.pointerLeave(pointerLayer);
    expect(cardOpen()).toBe(false);
    expect(crosshairs(svg)).toHaveLength(0);
  });
});

describe('point mode identity', () => {
  it('labels the picked row by the chart’s series when a composed tooltip lists only that series', () => {
    const a = dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container} = render(
      <Chart data={DATA} xKey="x" series={[a, b]}>
        <ChartTooltip series={[a]} />
      </Chart>,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    expect(cardOpen()).toBe(true);
    // The unlabelled body would read "1.280".
    expect(card()!.textContent).toBe('1.2a80');
  });

  it('does not move a pick to a new definition with the same key in the same slot', () => {
    const b = dot('b', {radius: 4});
    const {container, rerender} = render(
      <Chart
        data={DATA}
        xKey="x"
        series={[dot('a', {radius: 4}), b]}
        tooltip
      />,
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    const host = card()!.parentElement!;
    expect(openHosts.has(host)).toBe(true);
    rerender(
      <Chart
        data={DATA}
        xKey="x"
        series={[dot('a', {radius: 4}), b]}
        tooltip
      />,
    );
    expect(openHosts.has(host)).toBe(false);
    expect(highlightRings(plot)).toHaveLength(0);
    // The new definition is picked by a move of its own.
    move(pointerLayer, aRow1.x + 1, aRow1.y);
    expect(cardOpen()).toBe(true);
  });

  it('keeps a pick on its definition when the series are reordered', () => {
    const a = dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={[a, b]} tooltip />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    rerender(<Chart data={DATA} xKey="x" series={[b, a]} tooltip />);
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toContain('80');
    const rings = highlightRings(chartParts(container).plot);
    expect(rings).toHaveLength(1);
    expect(centre(rings[0])).toEqual(aRow1);
  });
});

describe('point mode highlight', () => {
  it('draws one ring at the picked dot and no crosshair', () => {
    const {pointerLayer, dotCircles, plot, svg} = renderDots();
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
    const rings = highlightRings(plot);
    expect(rings).toHaveLength(1);
    expect(centre(rings[0])).toEqual(aRow1);
    expect(crosshairs(svg)).toHaveLength(0);
  });

  it('draws no ring when showHoverDots is off', () => {
    const {pointerLayer, dotCircles, plot} = renderDots(undefined, {
      tooltip: {showHoverDots: false},
    });
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    expect(highlightRings(plot)).toHaveLength(0);
  });
});

describe('point mode placement', () => {
  let widthSpy: ReturnType<typeof vi.spyOn>;
  let heightSpy: ReturnType<typeof vi.spyOn>;
  let rectSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    widthSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('popover') ? 100 : 0;
      });
    heightSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('popover') ? 40 : 0;
      });
    rectSpy = vi
      .spyOn(SVGSVGElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({left: 0, top: 0} as DOMRect);
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
  });
  afterEach(() => {
    widthSpy.mockRestore();
    heightSpy.mockRestore();
    rectSpy.mockRestore();
  });
  const host = () => card()!.parentElement as HTMLElement;

  it('opens the Layer before any layout read when a pick opens the card', () => {
    const log: string[] = [];
    const show = HTMLElement.prototype.showPopover;
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      log.push('open');
      show.call(this);
    };
    rectSpy.mockImplementation(() => {
      log.push('read');
      return {left: 0, top: 0} as DOMRect;
    });
    widthSpy.mockImplementation(function (this: HTMLElement) {
      if (!this.hasAttribute('popover')) {
        return 0;
      }
      log.push('read');
      return 100;
    });
    try {
      const {pointerLayer, dotCircles} = renderDots();
      const c = centre(dotCircles(0)[2]);
      log.length = 0;
      move(pointerLayer, c.x, c.y);
      expect(cardOpen()).toBe(true);
      expect(log[0]).toBe('open');
      expect(log.filter(entry => entry === 'open')).toHaveLength(1);
      expect(log.slice(1).every(entry => entry === 'read')).toBe(true);
    } finally {
      HTMLElement.prototype.showPopover = show;
    }
  });

  it('starts an auto card on the right of a chart whose x domain descends', () => {
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const {container} = render(
      <Chart data={DATA} xKey="x" xDomain={[6, 0]} series={series} tooltip />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    // A descending domain orders values; it does not mirror the chart.
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
  });

  it.each([
    ['a right-side y axis', <ChartAxis position="right" />],
    [
      'two y axes',
      <>
        <ChartAxis position="left" />
        <ChartAxis position="right" />
      </>,
    ],
  ])('starts an auto card on the right with %s', (_, axes) => {
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const {container} = render(
      <Chart
        data={DATA}
        xKey="x"
        series={series}
        axes={
          <>
            <ChartAxis position="bottom" />
            {axes}
          </>
        }
        tooltip
      />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    // The card has room on both sides of this dot.
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
  });

  it('places the card right of the highlight plus 8 px, centred on the dot', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    // Ring radius 4 + half its 2 px stroke = 5 px clearance.
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
    expect(host().style.top).toBe(`${MARGIN.top + c.y - 20}px`);
  });

  it('flips left when the right side would pass the viewport', () => {
    vi.stubGlobal('innerWidth', 0);
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    vi.stubGlobal('innerWidth', MARGIN.left + c.x + 5 + 8 + 50);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);
  });

  it('flips left when the card would end inside the 8 px viewport margin', () => {
    vi.stubGlobal('innerWidth', 0);
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    // The card fits the viewport but ends 4 px from its edge, inside the
    // margin that the clamp keeps.
    vi.stubGlobal('innerWidth', MARGIN.left + c.x + 5 + 8 + 100 + 4);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);
  });

  it('keeps the card on the right when it ends exactly at the 8 px viewport margin', () => {
    vi.stubGlobal('innerWidth', 0);
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    vi.stubGlobal('innerWidth', MARGIN.left + c.x + 5 + 8 + 100 + 8);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
  });

  it('holds a flipped card at the 8 px viewport margin when the left side lacks room too', () => {
    vi.stubGlobal('innerWidth', 0);
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[0]);
    // Neither side has room: the right ends inside the margin and the flipped
    // left would start before it.
    expect(MARGIN.left + c.x - 5 - 8 - 100).toBeLessThan(8);
    vi.stubGlobal('innerWidth', MARGIN.left + c.x + 5 + 8 + 100);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe('8px');
  });

  it('starts a card wider than the viewport less both margins at the 8 px margin', () => {
    vi.stubGlobal('innerWidth', 0);
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    vi.stubGlobal('innerWidth', 100 + 8 + 8 - 6);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe('8px');
  });

  it('starts an auto card on the right of the plot in a right-to-left page, and flips left on overflow', () => {
    // The page is right to left; the chart's plot still lays out left to right.
    document.documentElement.dir = 'rtl';
    const computed = window.getComputedStyle.bind(window);
    const styleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element, pseudo) => {
        const style = computed(element, pseudo);
        return element instanceof SVGElement
          ? ({...style, direction: 'rtl'} as CSSStyleDeclaration)
          : style;
      });
    try {
      const {pointerLayer, dotCircles} = renderDots();
      const c = centre(dotCircles(0)[2]);
      move(pointerLayer, c.x, c.y);
      expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
      // Too close to the right viewport edge: the card flips to the left.
      move(pointerLayer, c.x + 40, c.y);
      vi.stubGlobal('innerWidth', MARGIN.left + c.x + 5 + 8 + 50);
      move(pointerLayer, c.x, c.y);
      expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);
    } finally {
      styleSpy.mockRestore();
      document.documentElement.removeAttribute('dir');
    }
  });

  it('starts an auto card on the right inside a right-to-left region, with content in that direction', () => {
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const {container} = render(
      <div dir="rtl">
        <Chart data={DATA} xKey="x" series={series} tooltip />
      </div>,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
    // The card host stays in the chart's subtree, so its text inherits the
    // region's direction.
    expect(host().closest('[dir]')?.getAttribute('dir')).toBe('rtl');
  });

  it('places a top card above the dot', () => {
    const {pointerLayer, dotCircles} = renderDots(undefined, {
      tooltip: {placement: 'top'},
    });
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 50}px`);
    expect(host().style.top).toBe(`${MARGIN.top + c.y - 5 - 8 - 40}px`);
  });

  it('reopens the card at its dot when an ineligible pick becomes eligible again, with no move', () => {
    const series = [dot('a', {radius: 4})];
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={series} tooltip />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    const placed = {left: host().style.left, top: host().style.top};
    const missing = DATA.map((d, i) => (i === 2 ? {...d, a: undefined} : d));
    rerender(<Chart data={missing} xKey="x" series={series} tooltip />);
    expect(openHosts.has(host())).toBe(false);
    rerender(<Chart data={DATA} xKey="x" series={series} tooltip />);
    expect(cardOpen()).toBe(true);
    expect({left: host().style.left, top: host().style.top}).toEqual(placed);
  });

  it('marks placement stale when a re-layout moves the picked dot, and re-places once on the next move', () => {
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const {container, rerender} = render(
      <Chart data={DATA} xKey="x" series={series} tooltip />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    const placedTop = host().style.top;
    const text = card()!.textContent;
    vi.mocked(pointPick.buildPointIndex).mockClear();
    rectSpy.mockClear();
    // A larger value in the other series rescales y and moves the picked dot.
    const taller = DATA.map((d, i) => (i === 0 ? {...d, b: 400} : d));
    rerender(<Chart data={taller} xKey="x" series={series} tooltip />);
    const moved = centre(chartParts(container).dotCircles(0)[2]);
    expect(moved.y).not.toBe(c.y);
    // The commit keeps the pick and reads nothing: no new pick, no index work.
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toBe(text);
    expect(host().style.top).toBe(placedTop);
    expect(rectSpy).not.toHaveBeenCalled();
    expect(pointPick.buildPointIndex).not.toHaveBeenCalled();
    // The next move on the same dot re-places the card once.
    move(pointerLayer, moved.x + 1, moved.y);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    expect(host().style.top).toBe(`${MARGIN.top + moved.y - 20}px`);
    rectSpy.mockClear();
    move(pointerLayer, moved.x, moved.y);
    expect(rectSpy).not.toHaveBeenCalled();
  });

  it('places the card once per changing pick: the re-placement Effect leaves the handler’s commit alone', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const first = centre(dotCircles(0)[2]);
    const second = centre(dotCircles(1)[0]);
    rectSpy.mockClear();
    move(pointerLayer, first.x, first.y);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    move(pointerLayer, second.x, second.y);
    expect(rectSpy).toHaveBeenCalledTimes(2);
  });

  it('refits the card when its text changes for the same pick and centre', () => {
    widthSpy.mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('popover')
        ? (this.textContent?.length ?? 0) * 10
        : 0;
    });
    const series = [dot('a', {radius: 4})];
    const chart = (formatXValue?: (v: unknown) => string) => (
      <Chart
        data={DATA}
        xKey="x"
        series={series}
        formatXValue={formatXValue}
        tooltip={{placement: 'left'}}
      />
    );
    const {container, rerender} = render(chart());
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    const width = () => (card()!.parentElement!.textContent?.length ?? 0) * 10;
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - width()}px`);
    const narrow = host().style.left;
    rerender(chart(v => `x = ${Number(v).toFixed(4)}`));
    expect(card()!.textContent).toContain('x = 5.0000');
    expect(host().style.left).not.toBe(narrow);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - width()}px`);
  });

  it('keeps the highlight above WebGL overlay canvases when a custom render leaves the card empty', () => {
    const a = dot('a', {radius: 4});
    pointPick.registerDotGeometry(a, {radius: 4, surface: 'webgl-overlay'});
    const {container} = render(
      <Chart
        data={DATA}
        xKey="x"
        series={[a]}
        tooltip={{render: () => null}}
      />,
    );
    measureAll();
    const {svg, pointerLayer, dotCircles, plot} = chartParts(container);
    const canvas = document.createElement('canvas');
    svg.parentElement!.append(canvas);
    const detach = pointPick.attachOverlayCanvas(a, canvas);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(openHosts.has(card()!.parentElement!)).toBe(false);
    expect(highlightRings(plot)).toHaveLength(0);
    const overlay = Array.from(
      svg.parentElement!.querySelectorAll(':scope > svg'),
    ).filter(element => element !== svg);
    expect(overlay).toHaveLength(1);
    expect(centre(overlay[0].querySelector('circle')!)).toEqual(c);
    detach();
    canvas.remove();
  });

  it('re-places once per committed change under StrictMode, and keeps the Layer coherent', () => {
    const series = [dot('a', {radius: 4})];
    const one = () => <span>one</span>;
    const chart = (tooltip: React.ComponentProps<typeof Chart>['tooltip']) => (
      <StrictMode>
        <Chart data={DATA} xKey="x" series={series} tooltip={tooltip} />
      </StrictMode>
    );
    const {container, rerender} = render(
      chart({placement: 'right', render: one}),
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    rectSpy.mockClear();
    move(pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    rerender(chart({placement: 'left', render: one}));
    expect(rectSpy).toHaveBeenCalledTimes(2);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);
    rerender(chart({placement: 'left', render: () => null}));
    expect(openHosts.has(host())).toBe(false);
    rerender(chart({placement: 'left', render: one}));
    expect(cardOpen()).toBe(true);
    expect(rectSpy).toHaveBeenCalledTimes(4);
  });

  it('re-places the card for a new placement, highlight setting or renderer on the same pick', () => {
    const series = [dot('a', {radius: 4})];
    const one = () => <span>one</span>;
    const chart = (tooltip: React.ComponentProps<typeof Chart>['tooltip']) => (
      <Chart data={DATA} xKey="x" series={series} tooltip={tooltip} />
    );
    const {container, rerender} = render(
      chart({placement: 'right', render: one}),
    );
    measureAll();
    const {pointerLayer, dotCircles, plot} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);

    rerender(chart({placement: 'left', render: one}));
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);

    rerender(chart({placement: 'left', render: one, showHoverDots: false}));
    expect(highlightRings(plot)).toHaveLength(0);
    // Without the ring, the dot's own radius sets the clearance.
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 4 - 8 - 100}px`);

    rectSpy.mockClear();
    rerender(
      chart({
        placement: 'left',
        render: () => <span>two</span>,
        showHoverDots: false,
      }),
    );
    expect(card()!.textContent).toBe('two');
    expect(cardOpen()).toBe(true);
    expect(rectSpy).toHaveBeenCalledTimes(1);
  });

  it('re-places the card once when its border box changes size with the same text, and skips re-placement when it does not', () => {
    let cardWidth = 100;
    widthSpy.mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('popover') ? cardWidth : 0;
    });
    const {pointerLayer, dotCircles} = renderDots(undefined, {
      tooltip: {placement: 'left', render: () => <span>same</span>},
    });
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 100}px`);
    // The Layer host is observed for its border box, which placement measures;
    // a padding or border change leaves the content box unchanged.
    const hostObservations = resizeObservations.filter(
      o => o.target === host() && !o.disconnected(),
    );
    expect(hostObservations).toHaveLength(1);
    expect(hostObservations[0].options).toEqual({box: 'border-box'});
    const notifyHost = () =>
      act(() =>
        hostObservations[0].callback(
          [{target: host()} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        ),
      );
    // A notification with an unchanged box skips re-placement.
    rectSpy.mockClear();
    notifyHost();
    expect(rectSpy).not.toHaveBeenCalled();
    // The same text in a wider border box (new padding, border or font).
    cardWidth = 160;
    notifyHost();
    expect(card()!.textContent).toBe('same');
    expect(host().style.left).toBe(`${MARGIN.left + c.x - 5 - 8 - 160}px`);
    expect(rectSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps one Layer-host observer across inline renders and places with the latest props', () => {
    let cardWidth = 100;
    widthSpy.mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('popover') ? cardWidth : 0;
    });
    const series = [dot('a', {radius: 4}), dot('b', {radius: 4})];
    const {container, rerender} = render(
      <Chart
        data={DATA}
        xKey="x"
        series={series}
        tooltip={{placement: 'left', render: () => <span>same</span>}}
      />,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    const observed = () => resizeObservations.filter(o => o.target === host());
    expect(observed()).toHaveLength(1);
    // A parent render with a new inline renderer and another side.
    rerender(
      <Chart
        data={DATA}
        xKey="x"
        series={series}
        tooltip={{placement: 'right', render: () => <span>same</span>}}
      />,
    );
    expect(observed()).toHaveLength(1);
    expect(observed()[0].disconnected()).toBe(false);
    cardWidth = 160;
    act(() =>
      observed()[0].callback(
        [{target: host()} as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      ),
    );
    expect(host().style.left).toBe(`${MARGIN.left + c.x + 5 + 8}px`);
  });

  it('commits nothing synchronously on a miss after a miss, or when only placement is stale', () => {
    const {pointerLayer, dotCircles} = renderDots();
    const c = centre(dotCircles(0)[2]);
    vi.mocked(flushSync).mockClear();
    move(pointerLayer, c.x + 40, c.y);
    move(pointerLayer, c.x + 60, c.y);
    expect(flushSync).not.toHaveBeenCalled();
    expect(cardOpen()).toBe(false);

    move(pointerLayer, c.x, c.y);
    expect(flushSync).toHaveBeenCalled();
    vi.mocked(flushSync).mockClear();
    rectSpy.mockClear();
    window.dispatchEvent(new Event('scroll'));
    move(pointerLayer, c.x + 1, c.y);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    expect(flushSync).not.toHaveBeenCalled();
    expect(cardOpen()).toBe(true);
  });

  it('draws the highlight above WebGL overlay canvases, outside the chart’s SVG', () => {
    const a = dot('a', {radius: 4});
    // Stand-in for a WebGL overlay series: an overlay surface with an
    // attached canvas in the chart's HTML parent.
    pointPick.registerDotGeometry(a, {radius: 4, surface: 'webgl-overlay'});
    const {container} = render(
      <Chart data={DATA} xKey="x" series={[a]} tooltip />,
    );
    measureAll();
    const {svg, pointerLayer, dotCircles, plot} = chartParts(container);
    const canvas = document.createElement('canvas');
    svg.parentElement!.append(canvas);
    const detach = pointPick.attachOverlayCanvas(a, canvas);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    expect(highlightRings(plot)).toHaveLength(0);
    const overlay = Array.from(
      svg.parentElement!.querySelectorAll(':scope > svg'),
    ).filter(element => element !== svg);
    expect(overlay).toHaveLength(1);
    const rings = overlay[0].querySelectorAll('circle');
    expect(rings).toHaveLength(1);
    expect(centre(rings[0])).toEqual(c);
    detach();
    canvas.remove();
  });

  it('reads no layout and commits nothing on a same-pick move, until a scroll', () => {
    const commits = vi.fn();
    const series = [dot('a', {radius: 4})];
    const {container} = render(
      <Profiler id="chart" onRender={commits}>
        <Chart data={DATA} xKey="x" series={series} tooltip />
      </Profiler>,
    );
    measureAll();
    const {pointerLayer, dotCircles} = chartParts(container);
    const c = centre(dotCircles(0)[2]);
    move(pointerLayer, c.x, c.y);
    rectSpy.mockClear();
    commits.mockClear();
    vi.mocked(flushSync).mockClear();

    move(pointerLayer, c.x + 1, c.y);
    move(pointerLayer, c.x - 1, c.y + 1);
    expect(rectSpy).not.toHaveBeenCalled();
    expect(commits).not.toHaveBeenCalled();
    expect(flushSync).not.toHaveBeenCalled();

    window.dispatchEvent(new Event('scroll'));
    move(pointerLayer, c.x, c.y);
    expect(rectSpy).toHaveBeenCalledTimes(1);
    rectSpy.mockClear();
    move(pointerLayer, c.x + 1, c.y);
    expect(rectSpy).not.toHaveBeenCalled();
  });
});

/** A second instance of Chart, ChartTooltip and dot, as a swizzled copy loads. */
async function copiedCharts() {
  vi.resetModules();
  const [chart, tooltip, marks] = await Promise.all([
    import('./Chart'),
    import('./ChartTooltip'),
    import('./marks/dot'),
  ]);
  return {
    Chart: chart.Chart,
    ChartTooltip: tooltip.ChartTooltip,
    dot: marks.dot,
  };
}

// Module-copy tests: a second evaluation of the Charts modules on the same
// React, as a swizzled copy loads them. They do not run the swizzle CLI.
describe('point mode across module copies', () => {
  function hoverARow1(container: HTMLElement) {
    const {pointerLayer, dotCircles} = chartParts(container);
    const aRow1 = centre(dotCircles(0)[1]);
    move(pointerLayer, aRow1.x, aRow1.y);
  }

  it('picks the nearest dot with a copied ChartTooltip composed in the package Chart', async () => {
    const copy = await copiedCharts();
    expect(copy.ChartTooltip).not.toBe(ChartTooltip);
    expect(copy.Chart).not.toBe(Chart);
    expect(copy.dot).not.toBe(dot);
    const a = dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container} = render(
      <Chart data={DATA} xKey="x" series={[a, b]}>
        <copy.ChartTooltip series={[a, b]} />
      </Chart>,
    );
    measureAll();
    hoverARow1(container);
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toBe('1.2a80');
  });

  it('picks the nearest dot with the package ChartTooltip composed in a copied Chart, dots from both', async () => {
    const copy = await copiedCharts();
    expect(copy.Chart).not.toBe(Chart);
    const a = copy.dot('a', {radius: 4});
    const b = dot('b', {radius: 4});
    const {container} = render(
      <copy.Chart data={DATA} xKey="x" series={[a, b]}>
        <ChartTooltip series={[a, b]} />
      </copy.Chart>,
    );
    measureAll();
    hoverARow1(container);
    expect(cardOpen()).toBe(true);
    expect(card()!.textContent).toBe('1.2a80');
  });

  it('picks the nearest dot with a copied Chart’s own tooltip and package dots, and the reverse', async () => {
    const copy = await copiedCharts();
    const first = render(
      <copy.Chart
        data={DATA}
        xKey="x"
        series={[dot('a', {radius: 4}), dot('b', {radius: 4})]}
        tooltip
      />,
    );
    measureAll();
    hoverARow1(first.container);
    expect(card()!.textContent).toBe('1.2a80');
    first.unmount();

    const second = render(
      <Chart
        data={DATA}
        xKey="x"
        series={[copy.dot('a', {radius: 4}), copy.dot('b', {radius: 4})]}
        tooltip
      />,
    );
    measureAll();
    hoverARow1(second.container);
    expect(card()!.textContent).toBe('1.2a80');
  });
});

describe('point mode lifecycle', () => {
  it('keeps two charts independent', () => {
    const {container} = render(
      <>
        <div data-chart="one">
          <Chart
            data={DATA}
            xKey="x"
            series={[dot('a', {radius: 4})]}
            tooltip
          />
        </div>
        <div data-chart="two">
          <Chart
            data={DATA}
            xKey="x"
            series={[dot('b', {radius: 4})]}
            tooltip
          />
        </div>
      </>,
    );
    measureAll();
    const one = chartParts(container.querySelector('[data-chart="one"]')!);
    const two = chartParts(container.querySelector('[data-chart="two"]')!);
    const c = centre(one.dotCircles(0)[2]);
    move(one.pointerLayer, c.x, c.y);
    const cards = Array.from(document.querySelectorAll('[role="tooltip"]'));
    const open = cards.filter(
      el => el.textContent !== '' && openHosts.has(el.parentElement!),
    );
    expect(open).toHaveLength(1);
    expect(two.svg.parentElement!.contains(open[0])).toBe(false);
  });

  it('does pick work only for a mounted point-mode tooltip, once per layout', () => {
    // A mixed chart never builds an index.
    const mixed = renderDots(() => [dot('a', {radius: 4}), line('b')]);
    const m = centre(mixed.plot.children[0].querySelectorAll('circle')[1]);
    move(mixed.pointerLayer, m.x, m.y);
    expect(pointPick.buildPointIndex).not.toHaveBeenCalled();
    mixed.unmount();

    // A dot chart without a tooltip never builds one either.
    const plain = render(
      <Chart data={DATA} xKey="x" series={[dot('a', {radius: 4})]} />,
    );
    measureAll();
    const p = chartParts(plain.container);
    move(p.pointerLayer, 100, 100);
    expect(pointPick.buildPointIndex).not.toHaveBeenCalled();
    plain.unmount();

    // A point-mode chart builds once, on a move before the idle build, and
    // reuses it across moves.
    const point = renderDots();
    expect(pointPick.buildPointIndex).not.toHaveBeenCalled();
    const c = centre(point.dotCircles(0)[2]);
    move(point.pointerLayer, c.x, c.y);
    move(point.pointerLayer, c.x + 2, c.y);
    move(point.pointerLayer, c.x + 50, c.y + 50);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
    // Touch moves build nothing.
    move(point.pointerLayer, c.x, c.y, {pointerType: 'touch'});
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
  });

  it('builds the index at idle after mount, so the first move only queries it', async () => {
    const point = renderDots();
    await vi.waitFor(() =>
      expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1),
    );
    const c = centre(point.dotCircles(0)[2]);
    move(point.pointerLayer, c.x, c.y);
    expect(cardOpen()).toBe(true);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
  });

  it('keeps its index when another chart’s overlay canvas attaches or detaches', () => {
    const point = renderDots();
    const other = dot('other', {radius: 4});
    pointPick.registerDotGeometry(other, {radius: 4, surface: 'webgl-overlay'});
    const second = render(
      <Chart data={DATA} xKey="x" series={[other]} tooltip />,
    );
    measureAll();
    const c = centre(point.dotCircles(0)[2]);
    move(point.pointerLayer, c.x, c.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
    const canvas = document.createElement('canvas');
    chartParts(second.container).svg.parentElement!.append(canvas);
    const detach = pointPick.attachOverlayCanvas(other, canvas);
    move(point.pointerLayer, c.x + 1, c.y);
    detach();
    move(point.pointerLayer, c.x, c.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
    expect(cardOpen()).toBe(true);
    canvas.remove();
  });

  it('rebuilds the index when one of its own overlay canvases attaches or detaches after a build', () => {
    const point = renderDots(() => {
      const a = dot('a', {radius: 4});
      // Stand-in for a WebGL overlay series of this chart.
      pointPick.registerDotGeometry(a, {radius: 4, surface: 'webgl-overlay'});
      return [a, dot('b', {radius: 4})];
    });
    const c = centre(point.dotCircles(0)[2]);
    move(point.pointerLayer, c.x, c.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(1);
    const canvas = document.createElement('canvas');
    point.svg.parentElement!.append(canvas);
    const detach = pointPick.attachOverlayCanvas(point.series[0], canvas);
    move(point.pointerLayer, c.x + 1, c.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(2);
    detach();
    move(point.pointerLayer, c.x, c.y);
    expect(pointPick.buildPointIndex).toHaveBeenCalledTimes(3);
    canvas.remove();
  });

  it('takes no renderTooltip on dotGLInteractive', () => {
    const series = dotGLInteractive('a', {
      color: '#111111',
      // @ts-expect-error renderTooltip is not an option; use tooltip.render.
      renderTooltip: () => null,
    });
    expect(series.type).toBe('dotGLInteractive');
  });
});

describe('point mode with a series highlight', () => {
  function HighlightProbe({
    probe,
  }: {
    probe: {current: ChartSeriesHighlightValue | null};
  }) {
    probe.current = useContext(ChartSeriesHighlightContext);
    return null;
  }

  // Row 0 puts both series' dots on one centre: an exact tie.
  const TIE = [
    {x: 1, a: 50, b: 50},
    {x: 5, a: 20, b: 80},
  ];

  function renderHighlighted(series: SeriesDef[]) {
    const probe: {current: ChartSeriesHighlightValue | null} = {current: null};
    const utils = render(
      <Chart data={TIE} xKey="x" series={series} tooltip legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    measureAll();
    return {...utils, probe, ...chartParts(utils.container)};
  }

  it('keeps the tie with the series on top in the base order while a highlight raises the other', () => {
    const series = [
      dot('a', {radius: 4, label: 'Alpha'}),
      dot('b', {radius: 4, label: 'Beta'}),
    ];
    const {pointerLayer, plot, probe} = renderHighlighted(series);
    const shared = centre(plot.children[0].querySelectorAll('circle')[0]);
    const [alphaGroup, betaGroup] = Array.from(plot.children);
    move(pointerLayer, shared.x, shared.y);
    expect(card()!.textContent).toContain('Beta');

    // Alpha's legend item, the first: Alpha's group now paints above Beta's.
    act(() =>
      probe.current!.store.start('hover', probe.current!.items![0].key),
    );
    expect(Array.from(plot.children)).toEqual([betaGroup, alphaGroup]);
    move(pointerLayer, shared.x + 30, shared.y + 30);
    move(pointerLayer, shared.x, shared.y);
    expect(card()!.textContent).toContain('Beta');
    expect(card()!.textContent).not.toContain('Alpha');
  });

  it('keeps grouped rows, their order and the crosshair while a series is highlighted', () => {
    const series = [
      dot('a', {radius: 4, label: 'Alpha'}),
      line('b', {label: 'Beta'}),
    ];
    const {pointerLayer, plot, probe, svg} = renderHighlighted(series);
    const first = centre(plot.children[0].querySelectorAll('circle')[0]);
    move(pointerLayer, first.x, first.y);
    const before = card()!.textContent;
    const crosshairsBefore = crosshairs(svg).length;
    expect(crosshairsBefore).toBeGreaterThan(0);
    act(() =>
      probe.current!.store.start('hover', probe.current!.items![0].key),
    );
    move(pointerLayer, first.x + 30, first.y);
    move(pointerLayer, first.x, first.y);
    expect(card()!.textContent).toBe(before);
    expect(crosshairs(svg)).toHaveLength(crosshairsBefore);
  });
});
