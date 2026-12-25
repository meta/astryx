// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file probeMetric.test.tsx
 * @input Uses vitest, Testing Library, useProbeMetric and the label metrics
 *   read
 * @output Tests that a probe's value reaches its reader, that an equal or
 *   unreadable read changes nothing, and how label metrics are read
 * @position Colocated test for probeMetric.ts and labelMetrics.ts
 */

import {act, render} from '@testing-library/react';
import {memo} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useProbeMetric} from './probeMetric';
import {readLabelMetrics, sameLabelMetrics} from './labelMetrics';

// Each observed element's callback, so a test can report a resize.
let observed: Map<Element, ResizeObserverCallback>;

beforeEach(() => {
  observed = new Map();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(element: Element) {
        observed.set(element, this.callback);
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Makes the boxes report these computed widths and heights. */
function computed(sizes: Map<Element, {width: string; height?: string}>) {
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    el =>
      ({
        width: sizes.get(el)?.width ?? '',
        height: sizes.get(el)?.height ?? '',
      }) as unknown as CSSStyleDeclaration,
  );
}

const readWidth = (probe: Element) => {
  const width = Number.parseFloat(
    getComputedStyle(probe.firstElementChild!).width,
  );
  return Number.isFinite(width) ? {width} : undefined;
};
const same = (a: {width: number}, b: {width: number}) => a.width === b.width;

// Renders again only when it gets a new value object.
let shownRenders = 0;
const Shown = memo(function Shown({value}: {value: {width: number}}) {
  shownRenders++;
  return <output>{value.width}</output>;
});

function Reader() {
  const {value, probeRef} = useProbeMetric({width: 3}, readWidth, same);
  return (
    <>
      <Shown value={value} />
      <span ref={probeRef}>
        <span data-box="" />
      </span>
    </>
  );
}

function reportResize(box: Element) {
  act(() => {
    observed.get(box)?.(
      [
        {
          target: box,
          contentRect: {width: 1, height: 1},
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  });
}

describe('useProbeMetric', () => {
  it('reads the probe on a resize, and changes nothing on an equal or unreadable read', () => {
    const {container} = render(<Reader />);
    const box = container.querySelector('[data-box]')!;
    expect(container.querySelector('output')).toHaveTextContent('3');

    computed(new Map([[box, {width: '8px'}]]));
    reportResize(box);
    expect(container.querySelector('output')).toHaveTextContent('8');

    const before = shownRenders;
    reportResize(box);
    expect(shownRenders).toBe(before);

    computed(new Map([[box, {width: ''}]]));
    reportResize(box);
    expect(container.querySelector('output')).toHaveTextContent('8');
  });
});

describe('useProbeMetric reads', () => {
  function TwoBoxReader() {
    const {value, probeRef} = useProbeMetric(
      {gap: 8, lineHeight: 20, fontSize: 12},
      readLabelMetrics,
      sameLabelMetrics,
    );
    return (
      <>
        <output>{value.gap}</output>
        <span ref={probeRef}>
          <span data-box="gap" />
          <span data-box="size" />
        </span>
      </>
    );
  }

  it('reads its two boxes once when the probe attaches, and once per real resize report', () => {
    const style = vi.spyOn(window, 'getComputedStyle');
    const {container} = render(<TwoBoxReader />);
    // One read of both boxes, though Core calls each new handler once at
    // registration.
    expect(style).toHaveBeenCalledTimes(2);
    expect(observed.size).toBe(2);

    style.mockClear();
    reportResize(container.querySelector('[data-box="size"]')!);
    expect(style).toHaveBeenCalledTimes(2);
  });
});

describe('readLabelMetrics', () => {
  function probe() {
    const element = document.createElement('div');
    element.append(
      document.createElement('span'),
      document.createElement('span'),
    );
    return element;
  }

  it('reads the gap and line height from the first box and the font size from the second', () => {
    const element = probe();
    const [gapAndLeading, size] = element.children;
    computed(
      new Map([
        [gapAndLeading, {width: '8px', height: '20px'}],
        [size, {width: '12px'}],
      ]),
    );
    expect(readLabelMetrics(element)).toEqual({
      gap: 8,
      lineHeight: 20,
      fontSize: 12,
    });
  });

  it('gives undefined while a value is not in pixels', () => {
    const element = probe();
    const [gapAndLeading, size] = element.children;
    computed(
      new Map([
        [gapAndLeading, {width: 'var(--spacing-2)', height: '20px'}],
        [size, {width: '12px'}],
      ]),
    );
    expect(readLabelMetrics(element)).toBeUndefined();
  });

  it('compares every metric', () => {
    const a = {gap: 8, lineHeight: 20, fontSize: 12};
    expect(sameLabelMetrics(a, {...a})).toBe(true);
    expect(sameLabelMetrics(a, {...a, gap: 4})).toBe(false);
    expect(sameLabelMetrics(a, {...a, lineHeight: 24})).toBe(false);
    expect(sameLabelMetrics(a, {...a, fontSize: 14})).toBe(false);
  });
});
