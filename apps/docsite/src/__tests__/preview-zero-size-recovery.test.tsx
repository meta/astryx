// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @file Zero-size recovery in the docsite's preview frames (spec:AST-146).
 *
 * jsdom has no layout, so these cases stand in for the browser: a fake
 * ResizeObserver, behind Core's shared observer, reports the elements it
 * observes, and each element reads the size the test sets for it. They prove
 * which observed states recover a preview, how long recovery holds, and that
 * a stale, pending or obsolete preview never recovers. The production layout
 * itself is proven by e2e/preview-zero-size-recovery.spec.ts.
 */

import {useCallback, useState} from 'react';
import {flushSync} from 'react-dom';
import {act, cleanup, render, screen} from '@testing-library/react';
import {observeResize} from '@astryxdesign/core/utils';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useZeroSizeRecovery} from '../components/component-detail/zeroSizeRecovery';
import {ShowcasePreview} from '../components/component-detail/ShowcasePreview';
import {ExampleBlock} from '../components/component-detail/ExampleBlock';
import type {ExampleEntry} from '../generated/exampleRegistry';

const loads = vi.hoisted(() => {
  type Deferred = {
    promise: Promise<unknown>;
    resolve: (module: unknown) => void;
    reject: (error: unknown) => void;
  };
  const deferred = (): Deferred => {
    let resolve: Deferred['resolve'] = () => {};
    let reject: Deferred['reject'] = () => {};
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return {promise, resolve, reject};
  };
  return {deferred, byName: new Map<string, Deferred>()};
});

vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
  defineVars: <T,>(vars: T) => vars,
  defineConsts: <T,>(consts: T) => consts,
}));
vi.mock('../generated/showcaseRegistry', () => ({
  showcaseRegistry: new Proxy(
    {},
    {
      get: (_registry, name: string) => () => {
        const load = loads.deferred();
        loads.byName.set(name, load);
        return load.promise;
      },
    },
  ),
}));
vi.mock('../generated/shadcnRegistry', () => ({
  shadcnRegistryIsPreview: false,
  shadcnRegistryOrigin: '',
}));
vi.mock('../components/CodeExampleBlock', () => ({
  CodeExampleBlock: () => null,
}));
vi.mock('../lib/analytics', () => ({trackOpenPlayground: () => {}}));

/** Sizes the test gives elements, by their `data-size` name. */
let sizes: Record<string, {width: number; height: number}>;

/** Every ResizeObserver Core's shared observer made, live or not. */
let observers: FakeResizeObserver[];

class FakeResizeObserver {
  readonly observed = new Set<Element>();
  disconnected = false;
  constructor(readonly callback: ResizeObserverCallback) {
    observers.push(this);
  }
  observe(target: Element) {
    this.observed.add(target);
  }
  unobserve(target: Element) {
    this.observed.delete(target);
  }
  disconnect() {
    this.disconnected = true;
    this.observed.clear();
  }
  /** Reports every observed element, as the browser does after a layout. */
  deliver() {
    const entries = [...this.observed].map(
      target => ({target}) as ResizeObserverEntry,
    );
    this.callback(entries, this as unknown as ResizeObserver);
  }
}

function deliverToLiveObservers() {
  act(() => {
    for (const observer of observers) {
      if (!observer.disconnected) {
        observer.deliver();
      }
    }
  });
}

/** The observed elements that are a frame or a preview box in a test. */
const observedFrameParts = () =>
  observers
    .filter(observer => !observer.disconnected)
    .flatMap(observer => [...observer.observed])
    .filter(target => (target as HTMLElement).dataset.size != null);

function setSmallViewport(small: boolean) {
  window.matchMedia = (query: string) =>
    ({
      matches: small,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

beforeEach(() => {
  observers = [];
  rendered = [];
  loads.byName.clear();
  sizes = {
    frame: {width: 300, height: 200},
    preview: {width: 0, height: 280},
  };
  setSmallViewport(false);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const size = sizes[(this as HTMLElement).dataset.size ?? ''] ?? {
        width: 0,
        height: 0,
      };
      return {
        ...size,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: size.width,
        bottom: size.height,
        toJSON: () => size,
      } as DOMRect;
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Every value of `recovered` that Frame rendered, in order. */
let rendered: boolean[];

function Frame({
  preview,
  layout,
  frameKey = 'one',
  showFrame = true,
}: {
  preview: unknown;
  layout?: unknown;
  frameKey?: string;
  showFrame?: boolean;
}) {
  const {frameRef, recovered} = useZeroSizeRecovery(preview, layout);
  rendered.push(recovered);
  return (
    <>
      <output data-testid="recovered">{String(recovered)}</output>
      {showFrame && (
        <div key={frameKey} ref={frameRef} data-size="frame">
          <div data-size="preview" />
        </div>
      )}
    </>
  );
}

const recovered = () => screen.getByTestId('recovered').textContent;

describe('zero-size recovery (spec:AST-146 FR1)', () => {
  it('recovers a preview with zero width and some height in a frame with width, as the frame attaches', () => {
    render(<Frame preview="a" />);
    expect(rendered[0]).toBe(false);
    expect(recovered()).toBe('true');
  });

  it('waits while the frame has no width, then recovers once it has some', () => {
    sizes.frame = {width: 0, height: 0};
    render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('false');

    sizes.frame = {width: 300, height: 200};
    deliverToLiveObservers();
    expect(recovered()).toBe('true');
  });

  it('waits while the preview has no height, then recovers when its content arrives', () => {
    sizes.preview = {width: 0, height: 0};
    render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('false');

    sizes.preview = {width: 0, height: 280};
    deliverToLiveObservers();
    expect(recovered()).toBe('true');
  });

  it('leaves a preview with a width of its own as it is, however narrow', () => {
    sizes.preview = {width: 0.25, height: 40};
    render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('false');
    expect(observedFrameParts()).toHaveLength(2);
  });

  it('observes nothing while no preview is loaded', () => {
    render(<Frame preview={null} />);
    deliverToLiveObservers();
    expect(observers).toHaveLength(0);
    expect(recovered()).toBe('false');
  });
});

describe('recovery lifetime (spec:AST-146 FR3)', () => {
  it('holds once the preview fills the frame, and stops observing', () => {
    render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('true');
    expect(observedFrameParts()).toHaveLength(0);

    sizes.preview = {width: 300, height: 280};
    sizes.frame = {width: 500, height: 200};
    deliverToLiveObservers();
    expect(recovered()).toBe('true');
  });

  it('starts again for a replaced preview, and again when the first one returns', () => {
    const {rerender} = render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('true');

    sizes.preview = {width: 120, height: 40};
    rendered = [];
    rerender(<Frame preview="b" />);
    expect(rendered).not.toContain(true);
    deliverToLiveObservers();
    expect(recovered()).toBe('false');

    rerender(<Frame preview="a" />);
    expect(rendered).not.toContain(true);
    expect(recovered()).toBe('false');
    expect(observedFrameParts()).toHaveLength(2);
  });

  it('starts again for a new layout, and again when the first layout returns', () => {
    const {rerender} = render(<Frame preview="a" layout="small" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('true');

    sizes.preview = {width: 120, height: 40};
    rendered = [];
    rerender(<Frame preview="a" layout="wide" />);
    rerender(<Frame preview="a" layout="small" />);
    expect(rendered).not.toContain(true);
    expect(observedFrameParts()).toHaveLength(2);

    sizes.preview = {width: 0, height: 280};
    deliverToLiveObservers();
    expect(recovered()).toBe('true');
  });

  it('starts again for a new frame node that shows the same preview', () => {
    const {rerender} = render(<Frame preview="a" frameKey="one" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('true');

    sizes.preview = {width: 120, height: 40};
    rerender(<Frame preview="a" frameKey="two" />);
    expect(recovered()).toBe('false');
    expect(observedFrameParts()).toHaveLength(2);
  });

  it('starts again when the frame detaches and comes back', () => {
    const {rerender} = render(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('true');

    rerender(<Frame preview="a" showFrame={false} />);
    expect(recovered()).toBe('false');
    sizes.preview = {width: 120, height: 40};
    rerender(<Frame preview="a" />);
    deliverToLiveObservers();
    expect(recovered()).toBe('false');
  });

  it('stops observing a frame node it no longer uses', () => {
    sizes.preview = {width: 120, height: 40};
    const {container, rerender} = render(<Frame preview="a" frameKey="one" />);
    const oldFrame = container.querySelector('[data-size="frame"]');
    const oldBox = oldFrame?.firstElementChild;
    expect(observedFrameParts()).toEqual([oldFrame, oldBox]);

    rerender(<Frame preview="a" frameKey="two" />);
    const parts = observedFrameParts();
    expect(parts).toHaveLength(2);
    expect(parts).not.toContain(oldFrame);
    expect(parts).not.toContain(oldBox);
  });
});

/**
 * A frame whose preview another observer of the frame replaces during a
 * delivery. That observer registers first, so it runs before the hook's
 * callback in the same delivery.
 */
function FrameWithReplacingPeer() {
  const [preview, setPreview] = useState('a');
  const {frameRef} = useZeroSizeRecovery(preview);
  const ref = useCallback(
    (frame: HTMLElement | null) => {
      if (frame == null) {
        return undefined;
      }
      let armed = false;
      const stopPeer = observeResize(frame, () => {
        if (armed) {
          armed = false;
          flushSync(() => setPreview('b'));
        }
      });
      armed = true;
      const stopHook = frameRef(frame);
      return () => {
        stopHook?.();
        stopPeer();
      };
    },
    [frameRef],
  );
  return (
    <div ref={ref} data-size="frame">
      <div key={preview} data-size="preview" />
    </div>
  );
}

describe('observation after cleanup (spec:AST-146 FR3)', () => {
  it('registers nothing from a delivery that reaches it after its cleanup', () => {
    sizes.preview = {width: 120, height: 40};
    const {unmount} = render(<FrameWithReplacingPeer />);
    deliverToLiveObservers();
    unmount();
    expect(observedFrameParts()).toHaveLength(0);
  });
});

/** A showcase whose root carries the test's `data-size` name. */
const showcase = (testId: string) => ({
  default: () => <div data-testid={testId} />,
});

/** Names the showcase stage's elements for the sizes the test sets. */
function sizeStage(root: HTMLElement, small: boolean) {
  const box = small ? (root.parentElement as HTMLElement) : root;
  (box.parentElement as HTMLElement).dataset.size = 'frame';
  box.dataset.size = 'preview';
}

async function resolveShowcase(name: string, testId: string) {
  await act(async () => {
    loads.byName.get(name)?.resolve(showcase(testId));
  });
  return screen.findByTestId(testId);
}

describe('the showcase stage (spec:AST-146 FR2)', () => {
  it('gives a collapsed showcase the small stage width inside the gutters', async () => {
    setSmallViewport(true);
    render(<ShowcasePreview name="Fluid" />);
    const root = await resolveShowcase('Fluid', 'fluid');
    sizeStage(root, true);
    const wrapper = root.parentElement as HTMLElement;
    expect(wrapper.style.width).toBe('');

    deliverToLiveObservers();
    expect(wrapper.style.width).toBe('100%');
    expect(wrapper.style.flexShrink).toBe('1000');
  });

  it('wraps a collapsed showcase only when the wide stage recovers it', async () => {
    render(<ShowcasePreview name="Fluid" />);
    const root = await resolveShowcase('Fluid', 'fluid');
    sizeStage(root, false);
    const stage = root.parentElement as HTMLElement;
    expect(stage.getAttribute('style')).toContain('aspect-ratio');

    deliverToLiveObservers();
    const recoveredRoot = screen.getByTestId('fluid');
    expect(recoveredRoot.parentElement).not.toBe(stage);
    expect((recoveredRoot.parentElement as HTMLElement).style.width).toBe(
      '100%',
    );
    expect(recoveredRoot.parentElement?.parentElement).toBe(stage);
  });

  it('observes nothing while the showcase loads or after it fails', async () => {
    render(<ShowcasePreview name="Slow" />);
    expect(screen.queryByTestId('slow')).toBeNull();
    deliverToLiveObservers();
    expect(observers).toHaveLength(0);
    cleanup();

    render(<ShowcasePreview name="Broken" />);
    await act(async () => {
      loads.byName.get('Broken')?.reject(new Error('no chunk'));
    });
    expect(screen.getByText('Preview not available')).toBeTruthy();
    expect(observers).toHaveLength(0);
  });

  it('does not carry recovery to a showcase that is still loading', async () => {
    setSmallViewport(true);
    const {rerender} = render(<ShowcasePreview name="First" />);
    const first = await resolveShowcase('First', 'first');
    sizeStage(first, true);
    deliverToLiveObservers();
    expect((first.parentElement as HTMLElement).style.width).toBe('100%');

    rerender(<ShowcasePreview name="Second" />);
    const stale = screen.getByTestId('first');
    expect((stale.parentElement as HTMLElement).style.width).toBe('');
    expect(observedFrameParts()).toHaveLength(0);

    const second = await resolveShowcase('Second', 'second');
    sizeStage(second, true);
    deliverToLiveObservers();
    expect((second.parentElement as HTMLElement).style.width).toBe('100%');
  });

  it('never recovers a showcase whose load finished after a newer one', async () => {
    setSmallViewport(true);
    const {rerender} = render(<ShowcasePreview name="Old" />);
    rerender(<ShowcasePreview name="New" />);
    const current = await resolveShowcase('New', 'new');
    sizeStage(current, true);
    deliverToLiveObservers();
    expect((current.parentElement as HTMLElement).style.width).toBe('100%');

    const obsolete = await resolveShowcase('Old', 'old');
    sizeStage(obsolete, true);
    deliverToLiveObservers();
    expect((obsolete.parentElement as HTMLElement).style.width).toBe('');
    expect(observedFrameParts()).toHaveLength(0);
  });
});

/** An example entry whose load the test resolves. */
function exampleEntry(name: string): ExampleEntry {
  return {
    name,
    anchorId: `example-${name}`,
    description: '',
    source: '',
    load: () => {
      const load = loads.deferred();
      loads.byName.set(name, load);
      return load.promise;
    },
  } as unknown as ExampleEntry;
}

/**
 * Whether any live observer watches the example's preview area. Other parts
 * of the card, such as its tabs, may observe their own elements.
 */
function observesPreviewArea(container: HTMLElement): boolean {
  const area = container.querySelector('div[style*="min-height: 200px"]');
  return observers.some(
    observer =>
      !observer.disconnected &&
      [...observer.observed].some(
        target => area != null && (target === area || area.contains(target)),
      ),
  );
}

describe('the example card (spec:AST-146 FR2)', () => {
  it('observes nothing in the preview area while the example loads or after it fails', async () => {
    const slow = render(
      <ExampleBlock entry={exampleEntry('Slow')} componentName="Chart" />,
    );
    deliverToLiveObservers();
    expect(
      slow.container.querySelector('div[style*="safe center"]'),
    ).toBeNull();
    expect(observesPreviewArea(slow.container)).toBe(false);
    cleanup();

    const broken = render(
      <ExampleBlock entry={exampleEntry('Broken')} componentName="Chart" />,
    );
    await act(async () => {
      loads.byName.get('Broken')?.reject(new Error('no chunk'));
    });
    expect(screen.getByText('Preview not available')).toBeTruthy();
    expect(observesPreviewArea(broken.container)).toBe(false);
  });

  it('does not carry recovery to an example that is still loading', async () => {
    const {rerender} = render(
      <ExampleBlock entry={exampleEntry('First')} componentName="Chart" />,
    );
    const first = await resolveShowcase('First', 'first');
    const exampleRoot = first.parentElement as HTMLElement;
    (exampleRoot.parentElement as HTMLElement).dataset.size = 'frame';
    exampleRoot.dataset.size = 'preview';
    deliverToLiveObservers();
    expect(exampleRoot.style.width).toBe('100%');

    rerender(
      <ExampleBlock entry={exampleEntry('Second')} componentName="Chart" />,
    );
    expect(screen.getByTestId('first')).toBeTruthy();
    expect(exampleRoot.style.width).toBe('');
    deliverToLiveObservers();
    expect(exampleRoot.style.width).toBe('');

    await resolveShowcase('Second', 'second');
    deliverToLiveObservers();
    expect(exampleRoot.style.width).toBe('100%');
  });

  it('gives a collapsed example the width of the preview box', async () => {
    render(
      <ExampleBlock entry={exampleEntry('Fluid')} componentName="Chart" />,
    );
    const root = await resolveShowcase('Fluid', 'fluid');
    const exampleRoot = root.parentElement as HTMLElement;
    (exampleRoot.parentElement as HTMLElement).dataset.size = 'frame';
    exampleRoot.dataset.size = 'preview';
    expect(exampleRoot.style.width).toBe('');

    deliverToLiveObservers();
    expect(exampleRoot.style.width).toBe('100%');
  });
});
