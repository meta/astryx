// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file LineChart.test.tsx
 * @input Uses vitest, @testing-library/react, LineChart
 * @output Unit tests for LineChart composition — accessible name, legend
 *         defaults, series labels, and root DOM/ref passthrough
 * @position Testing; validates LineChart.tsx composed defaults
 */

import {createRef} from 'react';
import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {render, screen, act, within} from '@testing-library/react';
import {LineChart} from './LineChart';
import {Chart} from './Chart';
import {line} from './marks/line';

const data = [
  {month: 'Jan', revenue: 100, trend: 90},
  {month: 'Feb', revenue: 200, trend: 150},
  {month: 'Mar', revenue: 150, trend: 140},
];

let resizeCallback: ResizeObserverCallback | undefined;
let observedElement: Element | undefined;

beforeEach(() => {
  resizeCallback = undefined;
  observedElement = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe(element: Element) {
        observedElement = element;
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function reportWidth(width: number) {
  if (!observedElement) {
    throw new Error('LineChart did not subscribe to ResizeObserver');
  }
  act(() => {
    resizeCallback?.(
      [
        {
          target: observedElement,
          contentRect: {width},
        } as unknown as ResizeObserverEntry,
      ],
      {} as unknown as ResizeObserver,
    );
  });
}

describe('LineChart accessible name', () => {
  it('prefers the title prop as the accessible name', () => {
    render(
      <LineChart
        data={data}
        xKey="month"
        yKeys={['revenue', 'trend']}
        title="Revenue vs trend"
      />,
    );
    reportWidth(600);

    expect(
      screen.getByRole('img', {name: 'Revenue vs trend'}),
    ).toBeInTheDocument();
  });

  it('derives a default name from the series labels', () => {
    render(<LineChart data={data} xKey="month" yKeys={['revenue']} />);
    reportWidth(600);

    expect(
      screen.getByRole('img', {name: 'Chart of revenue by month'}),
    ).toBeInTheDocument();
  });
});

describe('LineChart series composition', () => {
  it('shows a legend entry per series when more than one y key is given', () => {
    render(<LineChart data={data} xKey="month" yKeys={['revenue', 'trend']} />);
    reportWidth(600);

    expect(
      within(screen.getByRole('list')).getByText('revenue'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('list')).getByText('trend'),
    ).toBeInTheDocument();
  });

  it('omits the legend for a single series by default', () => {
    render(<LineChart data={data} xKey="month" yKeys={['revenue']} />);
    reportWidth(600);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('uses custom labels for legend entries', () => {
    render(
      <LineChart
        data={data}
        xKey="month"
        yKeys={['revenue', 'trend']}
        labels={{revenue: 'Revenue', trend: 'Trend'}}
      />,
    );
    reportWidth(600);

    expect(
      within(screen.getByRole('list')).getByText('Revenue'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('list')).getByText('Trend'),
    ).toBeInTheDocument();
  });

  it('renders dots and custom stroke variants without crashing', () => {
    render(
      <LineChart
        data={data}
        xKey="month"
        yKeys={['revenue']}
        dots
        strokeWidth={3}
        curve="step"
        title="Stepped revenue"
      />,
    );
    reportWidth(600);

    const svg = screen.getByRole('img', {name: 'Stepped revenue'});
    expect(
      svg.querySelector('path[fill="none"]')?.getAttribute('stroke-width'),
    ).toBe('3');
    expect(svg.querySelectorAll('circle')).toHaveLength(data.length);
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  });

  it('hides the legend when legend is false', () => {
    render(
      <LineChart
        data={data}
        xKey="month"
        yKeys={['revenue', 'trend']}
        legend={false}
      />,
    );
    reportWidth(600);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('draws the same path as a directly composed line() series by default', () => {
    const seen: {callback: ResizeObserverCallback; element: Element}[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        callback: ResizeObserverCallback;
        constructor(callback: ResizeObserverCallback) {
          this.callback = callback;
        }
        observe(element: Element) {
          seen.push({callback: this.callback, element});
        }
        unobserve() {}
        disconnect() {}
      },
    );
    render(
      <>
        <LineChart
          data={data}
          xKey="month"
          yKeys={['revenue']}
          title="Composed line"
        />
        <Chart
          data={data}
          xKey="month"
          series={[line('revenue')]}
          title="Direct line"
        />
      </>,
    );
    expect(seen).toHaveLength(2);
    act(() => {
      for (const {callback, element} of seen) {
        callback(
          [
            {
              target: element,
              contentRect: {width: 600},
            } as unknown as ResizeObserverEntry,
          ],
          {} as unknown as ResizeObserver,
        );
      }
    });

    const composed = screen.getByRole('img', {name: 'Composed line'});
    const direct = screen.getByRole('img', {name: 'Direct line'});
    expect(composed.querySelector('path[fill="none"]')?.getAttribute('d')).toBe(
      direct.querySelector('path[fill="none"]')?.getAttribute('d'),
    );
  });
});

describe('LineChart root passthrough', () => {
  it('forwards the ref to the root chart container', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <LineChart data={data} xKey="month" yKeys={['revenue']} ref={ref} />,
    );
    reportWidth(600);

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });
});
