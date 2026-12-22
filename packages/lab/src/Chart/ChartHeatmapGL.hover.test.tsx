// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartHeatmapGL.hover.test.tsx
 * @input ChartHeatmapGL inside Chart, with and without ChartTooltip, over a
 *   fake WebGL context that records each draw's vertex buffers, and an
 *   identity screen matrix so client coordinates equal plot coordinates
 * @output The hovered cell gets one tint in its drawn box. The tooltip
 *   names the cell or says "No data". A touch selection stays after lift
 *   until the reader dismisses it.
 * @position Colocated test for ChartHeatmapGL.tsx and ChartTooltip.tsx
 */

import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {render, act, fireEvent} from '@testing-library/react';
import {Chart} from './Chart';
import {ChartHeatmapGL} from './ChartHeatmapGL';
import {ChartTooltip} from './ChartTooltip';
import {useLayerDismissal} from '@astryxdesign/core/Layer';

let draws: number[][] = [];
let resizeCallback: ResizeObserverCallback | undefined;
const canvasProto = HTMLCanvasElement.prototype;
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
const svgRootProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
let originalGetContext: typeof canvasProto.getContext;
let hadGetScreenCTM: boolean;
let hadCreateSVGPoint: boolean;

const IDENTITY = {
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: 0,
  f: 0,
  inverse() {
    return IDENTITY;
  },
};

/** Keeps the positions buffer of each draw; the mark uploads it first. */
function recordingContext(canvas: HTMLCanvasElement) {
  let uploads: number[][] = [];
  const overrides: Record<string, unknown> = {
    isContextLost: () => false,
    getExtension: () => null,
    createShader: () => ({}),
    createProgram: () => ({}),
    createBuffer: () => ({}),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    bufferData: (_target: number, buffer: Float32Array) => {
      uploads.push(Array.from(buffer));
    },
    drawArrays: () => {
      draws.push(uploads[uploads.length - 2] ?? []);
      uploads = [];
    },
    canvas,
  };
  return new Proxy(overrides, {
    get(target, property) {
      if (typeof property !== 'string') {
        return undefined;
      }
      if (property in target) {
        return target[property];
      }
      return /^[A-Z0-9_]+$/.test(property) ? 1 : () => undefined;
    },
  });
}

beforeEach(() => {
  draws = [];
  resizeCallback = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  originalGetContext = canvasProto.getContext;
  const contexts = new Map<HTMLCanvasElement, unknown>();
  canvasProto.getContext = function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl') {
      return null;
    }
    if (!contexts.has(this)) {
      contexts.set(this, recordingContext(this));
    }
    return contexts.get(this);
  } as unknown as typeof canvasProto.getContext;
  hadGetScreenCTM = 'getScreenCTM' in svgProto;
  const originalCTM = svgProto.getScreenCTM;
  svgProto.getScreenCTM = () => IDENTITY;
  (svgProto as {restoreCTM?: unknown}).restoreCTM = originalCTM;
  hadCreateSVGPoint = 'createSVGPoint' in svgRootProto;
  svgRootProto.createSVGPoint = () => ({
    x: 0,
    y: 0,
    matrixTransform(this: {x: number; y: number}) {
      return {x: this.x, y: this.y};
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  canvasProto.getContext = originalGetContext;
  const restore = (svgProto as {restoreCTM?: () => unknown}).restoreCTM;
  if (hadGetScreenCTM && restore) {
    svgProto.getScreenCTM = restore;
  } else {
    delete svgProto.getScreenCTM;
  }
  delete (svgProto as {restoreCTM?: unknown}).restoreCTM;
  if (!hadCreateSVGPoint) {
    delete svgRootProto.createSVGPoint;
  }
});

function reportWidth(width: number) {
  act(() => {
    resizeCallback?.(
      [{contentRect: {width}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
}

// Two columns by two rows; the Research B cell has no value.
const DATA = [
  {col: 'A', team: 'Design', v: 1},
  {col: 'B', team: 'Design', v: 2},
  {col: 'A', team: 'Research', v: 3},
  {col: 'B', team: 'Research', v: null},
];

function heatmap(rows: Record<string, unknown>[], tooltip: boolean) {
  return (
    <Chart data={rows} xKey="col" yKeys={['v']}>
      <ChartHeatmapGL
        xKey="col"
        yKey="team"
        valueKey="v"
        colorRange={['#000000', '#ffffff']}
        domain={[0, 4]}
      />
      {tooltip && <ChartTooltip />}
    </Chart>
  );
}

function renderHeatmap(
  rows: Record<string, unknown>[],
  {tooltip = false}: {tooltip?: boolean} = {},
) {
  const view = render(heatmap(rows, tooltip));
  reportWidth(464);
  return view;
}

/** Each drawn cell's box in plot pixels, from its 12 position floats. */
function drawnBoxes(): {x: number; y: number; w: number; h: number}[] {
  const positions = draws[draws.length - 1] ?? [];
  const boxes = [];
  for (let i = 0; i < positions.length; i += 12) {
    const p = positions.slice(i, i + 12);
    boxes.push({x: p[0], y: p[1], w: p[2] - p[0], h: p[5] - p[1]});
  }
  return boxes;
}

/** The plot offset: the chart translates its inner group by its margins. */
function plotOffset(container: HTMLElement) {
  const g = container.querySelector('svg > g');
  const match = /translate\(([-\d.]+),\s*([-\d.]+)\)/.exec(
    g?.getAttribute('transform') ?? '',
  );
  return {left: Number(match?.[1]), top: Number(match?.[2])};
}

function hover(container: HTMLElement, px: number, py: number) {
  const {left, top} = plotOffset(container);
  const svg = container.querySelector('svg') as SVGSVGElement;
  // Client coordinates of the inner group equal plot coordinates under the
  // identity matrix; the chart's own pointer math reads the same values.
  act(() => {
    fireEvent.pointerMove(svg, {
      clientX: px,
      clientY: py,
      pointerType: 'mouse',
    });
  });
  return {left, top};
}

function tints(container: HTMLElement): HTMLElement[] {
  const host = container.querySelector('svg')?.parentElement;
  // The tint is the empty box with a size; the tooltip card has text.
  return ([...(host?.children ?? [])] as HTMLElement[]).filter(
    el =>
      el.tagName === 'DIV' &&
      el.textContent === '' &&
      el.style.getPropertyValue('--x-width') !== '',
  );
}

function centerOf(box: {x: number; y: number; w: number; h: number}) {
  return {px: box.x + box.w / 2, py: box.y + box.h / 2};
}

function tintBox(tint: HTMLElement) {
  const read = (name: string) =>
    Number.parseFloat(tint.style.getPropertyValue(`--x-${name}`));
  return {x: read('left'), y: read('top'), w: read('width'), h: read('height')};
}

describe('ChartHeatmapGL hover', () => {
  it('tints the hovered cell in the box the canvas draws for it', () => {
    const {container} = renderHeatmap(DATA);
    // Cells draw in data order: Design A, Design B, Research A.
    const designA = drawnBoxes()[0];
    const {px, py} = centerOf(designA);
    const {left, top} = hover(container, px, py);

    const found = tints(container);
    expect(found).toHaveLength(1);
    const box = tintBox(found[0]);
    expect(box.x).toBeCloseTo(left + designA.x, 6);
    expect(box.y).toBeCloseTo(top + designA.y, 6);
    expect(box.w).toBeCloseTo(designA.w, 6);
    expect(box.h).toBeCloseTo(designA.h, 6);
  });

  it('tints a missing cell in the box a filled cell there would have', () => {
    const complete = renderHeatmap(DATA.map(d => ({...d, v: 1})));
    const researchB = drawnBoxes()[3];
    complete.unmount();

    const {container} = renderHeatmap(DATA);
    expect(drawnBoxes()).toHaveLength(3);
    const {px, py} = centerOf(researchB);
    const {left, top} = hover(container, px, py);

    const found = tints(container);
    expect(found).toHaveLength(1);
    const box = tintBox(found[0]);
    expect(box.x).toBeCloseTo(left + researchB.x, 6);
    expect(box.y).toBeCloseTo(top + researchB.y, 6);
  });

  it('handles a touch press without a tooltip as the tooltip does', () => {
    const {container} = renderHeatmap(DATA);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const svg = container.querySelector('svg') as SVGSVGElement;
    let notPrevented = true;
    act(() => {
      notPrevented = fireEvent.pointerDown(svg, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
    });
    // The shared gesture rules block text selection on a press.
    expect(notPrevented).toBe(false);
    expect(tints(container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerUp(svg, {pointerType: 'touch'});
    });
    expect(tints(container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerDown(document.body, {pointerType: 'touch'});
    });
    expect(tints(container)).toHaveLength(0);
  });

  it('keeps a lifted touch tint through a data change, and a tap outside still clears it', () => {
    const view = renderHeatmap(DATA);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const svg = () => view.container.querySelector('svg') as SVGSVGElement;
    act(() => {
      fireEvent.pointerDown(svg(), {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
      fireEvent.pointerUp(svg(), {pointerType: 'touch'});
    });
    view.rerender(
      heatmap(
        DATA.map(d => ({...d})),
        false,
      ),
    );
    expect(tints(view.container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerDown(document.body, {pointerType: 'touch'});
    });
    expect(tints(view.container)).toHaveLength(0);
  });

  it('keeps a standalone lifted tint through the pointer leave that follows a lift', () => {
    const {container} = renderHeatmap(DATA);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const svg = container.querySelector('svg') as SVGSVGElement;
    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
      fireEvent.pointerUp(svg, {pointerType: 'touch'});
      fireEvent.pointerLeave(svg, {pointerType: 'touch'});
    });
    expect(tints(container)).toHaveLength(1);
    expect(svg.style.touchAction).toBe('pan-y pinch-zoom');
  });

  it('ends a kept standalone tint when the heatmap unmounts', () => {
    const view = renderHeatmap(DATA);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const svg = () => view.container.querySelector('svg') as SVGSVGElement;
    act(() => {
      fireEvent.pointerDown(svg(), {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
      fireEvent.pointerUp(svg(), {pointerType: 'touch'});
    });
    expect(tints(view.container)).toHaveLength(1);

    view.rerender(
      <Chart data={DATA} xKey="col" yKeys={['v']}>
        <g />
      </Chart>,
    );
    view.rerender(heatmap(DATA, false));
    expect(tints(view.container)).toHaveLength(0);
  });

  it('removes the tint when the pointer leaves the chart', () => {
    const {container} = renderHeatmap(DATA);
    const {px, py} = centerOf(drawnBoxes()[0]);
    hover(container, px, py);
    expect(tints(container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerLeave(container.querySelector('svg') as SVGSVGElement);
    });
    expect(tints(container)).toHaveLength(0);
  });
});

describe('ChartTooltip over a heatmap', () => {
  function hoverCapture(container: HTMLElement, px: number, py: number) {
    // ChartTooltip's capture rect is the first rect in the plot group.
    const capture = container.querySelector('svg > g > g > rect') as Element;
    act(() => {
      fireEvent.pointerMove(capture, {
        clientX: px,
        clientY: py,
        pointerType: 'mouse',
      });
    });
  }

  it('names the hovered row and draws no crosshair or dot', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const researchA = drawnBoxes()[2];
    const {px, py} = centerOf(researchA);
    hoverCapture(container, px, py);

    expect(container.textContent).toContain('team: Research');
    expect(container.textContent).toContain('v: 3');
    expect(container.querySelector('svg line')).toBeNull();
    expect(container.querySelector('svg circle')).toBeNull();
  });

  it('says No data with the row and column for a missing value', () => {
    const complete = renderHeatmap(DATA.map(d => ({...d, v: 1})));
    const researchB = drawnBoxes()[3];
    complete.unmount();

    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(researchB);
    hoverCapture(container, px, py);

    expect(container.textContent).toContain('col: B');
    expect(container.textContent).toContain('team: Research');
    expect(container.textContent).toContain('v: No data');
    expect(tints(container)).toHaveLength(1);
  });

  it('reads the hovered cell from new data without another pointer move', () => {
    const complete = renderHeatmap(DATA.map(d => ({...d, v: 1})));
    const researchB = drawnBoxes()[3];
    complete.unmount();

    const view = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(researchB);
    hoverCapture(view.container, px, py);
    expect(view.container.textContent).toContain('v: No data');

    // The rows arrive in another order, and Research B gets a value.
    const refreshed = [
      {col: 'B', team: 'Research', v: 2.5},
      {col: 'A', team: 'Research', v: 3},
      {col: 'B', team: 'Design', v: 2},
      {col: 'A', team: 'Design', v: 1},
    ];
    view.rerender(heatmap(refreshed, true));

    expect(view.container.textContent).toContain('team: Research');
    expect(view.container.textContent).toContain('col: B');
    expect(view.container.textContent).toContain('v: 2.5');
    expect(view.container.textContent).not.toContain('No data');
    expect(tints(view.container)).toHaveLength(1);
  });

  it('keeps the card and the tint after a tap, until a tap outside the plot', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = container.querySelector('svg > g > g > rect') as Element;

    act(() => {
      fireEvent.pointerDown(capture, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
    });
    expect(container.textContent).toContain('team: Research');
    expect(tints(container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerUp(capture, {pointerType: 'touch'});
    });
    expect(container.textContent).toContain('team: Research');
    expect(tints(container)).toHaveLength(1);

    act(() => {
      fireEvent.pointerDown(document.body, {pointerType: 'touch'});
    });
    expect(container.textContent).not.toContain('team: Research');
    expect(tints(container)).toHaveLength(0);
  });

  function tap(target: Element, px: number, py: number) {
    act(() => {
      fireEvent.pointerDown(target, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
      fireEvent.pointerUp(target, {pointerType: 'touch'});
    });
  }

  it('keeps a lifted card through the pointer leave that follows a touch lift', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = container.querySelector('svg > g > g > rect') as Element;
    tap(capture, px, py);
    act(() => {
      fireEvent.pointerLeave(capture, {pointerType: 'touch'});
    });
    expect(container.textContent).toContain('team: Research');
    expect(tints(container)).toHaveLength(1);
  });

  it('lets a sideways drag scrub on a tooltip chart, and an interactive chart blocks every gesture', () => {
    const rows = [
      {col: 'A', v: 1},
      {col: 'B', v: 3},
    ];
    const chart = (interactive: boolean, tooltip: boolean) => (
      <Chart data={rows} xKey="col" yKeys={['v']} interactive={interactive}>
        {tooltip && <ChartTooltip />}
      </Chart>
    );
    const view = render(chart(false, true));
    reportWidth(464);
    const svg = () => view.container.querySelector('svg') as SVGSVGElement;
    expect(svg().style.touchAction).toBe('pan-y pinch-zoom');

    view.rerender(chart(true, true));
    expect(svg().style.touchAction).toBe('none');
    view.rerender(chart(false, true));
    expect(svg().style.touchAction).toBe('pan-y pinch-zoom');

    view.rerender(chart(false, false));
    expect(svg().style.touchAction).toBe('');
  });

  it('closes only the kept card on Escape inside another layer', () => {
    const outerDismiss = vi.fn();
    function Outer({children}: {children: React.ReactNode}) {
      useLayerDismissal({isActive: true, onDismiss: outerDismiss});
      return <>{children}</>;
    }
    const view = render(<Outer>{heatmap(DATA, true)}</Outer>);
    reportWidth(464);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = view.container.querySelector(
      'svg > g > g > rect',
    ) as Element;
    tap(capture, px, py);
    expect(tints(view.container)).toHaveLength(1);

    act(() => {
      fireEvent.keyDown(document, {key: 'Escape'});
    });
    expect(tints(view.container)).toHaveLength(0);
    expect(outerDismiss).not.toHaveBeenCalled();
  });

  it('clears a kept tint when only the tooltip is removed', () => {
    const view = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = view.container.querySelector(
      'svg > g > g > rect',
    ) as Element;
    tap(capture, px, py);
    expect(tints(view.container)).toHaveLength(1);

    view.rerender(heatmap(DATA, false));
    expect(tints(view.container)).toHaveLength(0);
  });

  it('clears a kept card on a second tap on the same cell', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = container.querySelector('svg > g > g > rect') as Element;
    tap(capture, px, py);
    expect(tints(container)).toHaveLength(1);

    tap(capture, px, py);
    expect(container.textContent).not.toContain('team: Research');
    expect(tints(container)).toHaveLength(0);
  });

  it('moves a kept card to another tapped cell', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const boxes = drawnBoxes();
    const capture = container.querySelector('svg > g > g > rect') as Element;
    const first = centerOf(boxes[2]);
    const second = centerOf(boxes[0]);
    tap(capture, first.px, first.py);
    tap(capture, second.px, second.py);
    expect(container.textContent).toContain('team: Design');
    const [tint] = tints(container);
    const {top} = plotOffset(container);
    expect(tintBox(tint).y).toBeCloseTo(top + boxes[0].y, 6);
  });

  it('clears a kept card on Escape, on a page scroll, and on a cancelled touch', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = container.querySelector('svg > g > g > rect') as Element;

    tap(capture, px, py);
    expect(tints(container)).toHaveLength(1);
    act(() => {
      fireEvent.keyDown(document, {key: 'Escape'});
    });
    expect(tints(container)).toHaveLength(0);

    tap(capture, px, py);
    expect(tints(container)).toHaveLength(1);
    act(() => {
      fireEvent.scroll(window);
    });
    expect(tints(container)).toHaveLength(0);

    act(() => {
      fireEvent.pointerDown(capture, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
    });
    expect(tints(container)).toHaveLength(1);
    act(() => {
      fireEvent.pointerCancel(capture, {pointerType: 'touch'});
    });
    expect(tints(container)).toHaveLength(0);
  });

  it('keeps one touch card per page', () => {
    const first = renderHeatmap(DATA, {tooltip: true});
    const second = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const captureOf = (c: HTMLElement) =>
      c.querySelector('svg > g > g > rect') as Element;
    tap(captureOf(first.container), px, py);
    tap(captureOf(second.container), px, py);
    expect(tints(first.container)).toHaveLength(0);
    expect(tints(second.container)).toHaveLength(1);
  });

  it('keeps the card and the tint together through a data change mid-touch', () => {
    const view = renderHeatmap(DATA, {tooltip: true});
    const boxes = drawnBoxes();
    const capture = () =>
      view.container.querySelector('svg > g > g > rect') as Element;
    const start = centerOf(boxes[2]);
    act(() => {
      fireEvent.pointerDown(capture(), {
        clientX: start.px,
        clientY: start.py,
        pointerType: 'touch',
      });
    });

    view.rerender(
      heatmap(
        DATA.map(d => ({...d})),
        true,
      ),
    );

    // Drag to Design A while the finger stays down.
    const next = centerOf(boxes[0]);
    act(() => {
      fireEvent.pointerMove(capture(), {
        clientX: next.px,
        clientY: next.py,
        pointerType: 'touch',
      });
    });
    expect(view.container.textContent).toContain('team: Design');
    const [tint] = tints(view.container);
    const {left, top} = plotOffset(view.container);
    expect(tintBox(tint).x).toBeCloseTo(left + boxes[0].x, 6);
    expect(tintBox(tint).y).toBeCloseTo(top + boxes[0].y, 6);

    act(() => {
      fireEvent.pointerUp(capture(), {pointerType: 'touch'});
    });
    expect(view.container.textContent).toContain('team: Design');
    expect(tints(view.container)).toHaveLength(1);
  });

  it('shows neither the card nor the tint for a pen that hovers without contact', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = container.querySelector('svg > g > g > rect') as Element;

    act(() => {
      fireEvent.pointerMove(capture, {
        clientX: px,
        clientY: py,
        pointerType: 'pen',
      });
    });
    expect(container.textContent).not.toContain('team: Research');
    expect(tints(container)).toHaveLength(0);
  });

  it('starts no touch from outside the plot, for the card or the tint', () => {
    const {container} = renderHeatmap(DATA, {tooltip: true});
    const {px, py} = centerOf(drawnBoxes()[2]);
    const svg = container.querySelector('svg') as SVGSVGElement;
    const capture = container.querySelector('svg > g > g > rect') as Element;

    // The press lands on the left axis area, outside the plot.
    act(() => {
      fireEvent.pointerDown(svg, {
        clientX: -20,
        clientY: py,
        pointerType: 'touch',
      });
    });
    act(() => {
      fireEvent.pointerMove(capture, {
        clientX: px,
        clientY: py,
        pointerType: 'touch',
      });
    });
    expect(container.textContent).not.toContain('team: Research');
    expect(tints(container)).toHaveLength(0);
  });

  it('keeps the chart container positioned after the heatmap unmounts', () => {
    const view = renderHeatmap(DATA);
    const host = () =>
      view.container.querySelector('svg')?.parentElement as HTMLElement;
    expect(host().style.position).toBe('relative');

    view.rerender(
      <Chart data={DATA} xKey="col" yKeys={['v']}>
        <g />
      </Chart>,
    );
    expect(host().style.position).toBe('relative');
  });

  it('keeps an empty card for a render that returns null on a chart without a heatmap', () => {
    const {container} = render(
      <Chart
        data={[
          {col: 'A', v: 1},
          {col: 'B', v: 3},
        ]}
        xKey="col"
        yKeys={['v']}>
        <ChartTooltip render={() => null} />
      </Chart>,
    );
    reportWidth(464);
    hoverCapture(container, 100, 100);

    expect(
      container.querySelector('div[style*="--color-background-popover"]'),
    ).not.toBeNull();
  });

  it('ends a kept crosshair on a second tap with snapping off', () => {
    const {container} = render(
      <Chart
        data={[
          {col: 'A', v: 1},
          {col: 'B', v: 3},
        ]}
        xKey="col"
        yKeys={['v']}>
        <ChartTooltip snap={false} />
      </Chart>,
    );
    reportWidth(464);
    const capture = container.querySelector('svg > g > g > rect') as Element;
    const lines = () => container.querySelectorAll('svg line').length;
    const before = lines();
    tap(capture, 100, 100);
    expect(lines()).toBeGreaterThan(before);
    tap(capture, 100, 100);
    expect(lines()).toBe(before);
  });

  it('ends a kept card when its heatmap is removed, so Escape reaches the outer layer', async () => {
    const outerDismiss = vi.fn();
    function Outer({children}: {children: React.ReactNode}) {
      useLayerDismissal({isActive: true, onDismiss: outerDismiss});
      return <>{children}</>;
    }
    const withHeatmap = (show: boolean) => (
      <Outer>
        <Chart data={DATA} xKey="col" yKeys={['v']}>
          {show && (
            <ChartHeatmapGL
              xKey="col"
              yKey="team"
              valueKey="v"
              colorRange={['#000000', '#ffffff']}
              domain={[0, 4]}
            />
          )}
          <ChartTooltip />
        </Chart>
      </Outer>
    );
    const view = render(withHeatmap(true));
    reportWidth(464);
    const {px, py} = centerOf(drawnBoxes()[2]);
    const capture = () =>
      view.container.querySelector('svg > g > g > rect') as Element;
    tap(capture(), px, py);
    expect(tints(view.container)).toHaveLength(1);

    view.rerender(withHeatmap(false));
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      fireEvent.keyDown(document, {key: 'Escape'});
    });
    expect(outerDismiss).toHaveBeenCalledTimes(1);

    view.rerender(withHeatmap(true));
    expect(tints(view.container)).toHaveLength(0);
  });

  it('keeps the crosshair and dot on a chart without a heatmap', () => {
    const {container} = render(
      <Chart
        data={[
          {col: 'A', v: 1},
          {col: 'B', v: 3},
        ]}
        xKey="col"
        yKeys={['v']}>
        <ChartTooltip />
      </Chart>,
    );
    reportWidth(464);
    hoverCapture(container, 100, 100);

    expect(container.querySelector('svg line')).not.toBeNull();
    expect(container.querySelector('svg circle')).not.toBeNull();
  });
});
