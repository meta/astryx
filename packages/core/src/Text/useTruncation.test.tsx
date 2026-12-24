// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTruncation.test.tsx
 * Tests for useTruncation
 */

import {act, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, it, expect, vi} from 'vitest';
import {useCallback} from 'react';
import type * as layoutEffects from '../hooks/useIsomorphicLayoutEffect';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {useTruncation} from './useTruncation';

// The shipped layout effect, observable: a test counts who runs one.
vi.mock('../hooks/useIsomorphicLayoutEffect', async importOriginal => {
  const actual = await importOriginal<typeof layoutEffects>();
  return {
    ...actual,
    useIsomorphicLayoutEffect: vi.fn(actual.useIsomorphicLayoutEffect),
  };
});

function Probe({text}: {text: string}) {
  const truncation = useTruncation({maxLines: 1});
  return (
    <>
      <span ref={truncation.ref}>{text}</span>
      <output data-testid="full-text">{truncation.fullText}</output>
    </>
  );
}

// A status line at a fixed width never resizes when its message changes, so
// the tooltip text must follow the content, not only the element's size.
describe('useTruncation', () => {
  it('re-measures when the text changes without a resize', async () => {
    const {rerender} = render(<Probe text="planning the first step" />);
    expect(screen.getByTestId('full-text')).toHaveTextContent(
      'planning the first step',
    );

    rerender(<Probe text="writing the second step" />);

    await waitFor(() =>
      expect(screen.getByTestId('full-text')).toHaveTextContent(
        'writing the second step',
      ),
    );
  });

  describe('first measurement', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    // Measuring inside React's commit, or in a microtask after it, forces a
    // layout pass on a page that mounts many texts. A newly observed element
    // waits for the observer's first notification, sent after layout.
    it("takes a new text's first measurement from the observer's first notification", async () => {
      const observed: Element[] = [];
      let notify: ResizeObserverCallback | null = null;
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: ResizeObserverCallback) {
            notify = callback;
          }
          observe(target: Element) {
            observed.push(target);
          }
          unobserve() {}
          disconnect() {}
        },
      );

      const {unmount} = render(<Probe text="a status line" />);

      // Observed, but measured neither in the commit nor in a microtask.
      expect(observed).toHaveLength(1);
      await act(async () => {});
      expect(screen.getByTestId('full-text')).toHaveTextContent('');

      act(() => {
        notify?.(
          [{target: observed[0]} as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      });
      expect(screen.getByTestId('full-text')).toHaveTextContent(
        'a status line',
      );
      unmount();
    });

    // FR4/PR1: with measuring turned off before the first measurement runs,
    // nothing is measured and the hook reports no truncation.
    it('skips the first measurement when measuring turns off in the same task', async () => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const proto = window.HTMLElement.prototype;
      const scrollWidth = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
      const offsetWidth = Object.getOwnPropertyDescriptor(proto, 'offsetWidth');
      Object.defineProperty(proto, 'scrollWidth', {
        configurable: true,
        get: () => 400,
      });
      Object.defineProperty(proto, 'offsetWidth', {
        configurable: true,
        get: () => 100,
      });
      const {observeResize} = await import('../utils/sharedResizeObserver');
      function Unclamping({maxLines}: {maxLines: number}) {
        const truncation = useTruncation({maxLines});
        const {ref} = truncation;
        // Another subscriber watches the span first, so the hook's first
        // measurement takes the microtask path, which the guard decides.
        const attach = useCallback(
          (element: HTMLElement | null) => {
            if (element) {
              observeResize(element, () => {});
            }
            ref(element);
          },
          [ref],
        );
        return (
          <>
            <span ref={attach}>overflowing text</span>
            <output data-testid="state">
              {String(truncation.isTruncated)}|{truncation.fullText}
            </output>
          </>
        );
      }
      try {
        // Measuring turns off in the same task, before the first measurement.
        const {rerender, unmount} = render(<Unclamping maxLines={1} />);
        rerender(<Unclamping maxLines={0} />);
        await act(async () => {});
        expect(screen.getByTestId('state')).toHaveTextContent(/^false\|$/);
        unmount();
      } finally {
        if (scrollWidth) {
          Object.defineProperty(proto, 'scrollWidth', scrollWidth);
        }
        if (offsetWidth) {
          Object.defineProperty(proto, 'offsetWidth', offsetWidth);
        }
      }
    });

    // The browser sends no second first-notification for an element the
    // shared observer already watches, so the first measurement cannot wait
    // for one.
    it('measures an element another subscriber already observes', async () => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const {observeResize} = await import('../utils/sharedResizeObserver');
      const watched = document.createElement('span');
      function Shared({text}: {text: string}) {
        const truncation = useTruncation({maxLines: 1});
        const {ref} = truncation;
        const attach = useCallback(
          (element: HTMLElement | null) => {
            if (element && element !== watched) {
              observeResize(element, () => {});
            }
            ref(element);
          },
          [ref],
        );
        return (
          <>
            <span ref={attach}>{text}</span>
            <output data-testid="full-text">{truncation.fullText}</output>
          </>
        );
      }
      const {unmount} = render(<Shared text="already watched" />);
      await act(async () => {});
      expect(screen.getByTestId('full-text')).toHaveTextContent(
        'already watched',
      );
      unmount();
    });
  });

  describe('multi-line measurement', () => {
    function ClampProbe() {
      const truncation = useTruncation({maxLines: 2});
      return (
        <>
          <span
            ref={truncation.ref}
            style={{display: 'block', width: '80px', height: '40px'}}>
            clamped text
          </span>
          <output data-testid="truncated">
            {String(truncation.isTruncated)}
          </output>
        </>
      );
    }

    const rect = (top: number, height: number) =>
      ({
        top,
        height,
        bottom: top + height,
        left: 0,
        right: 80,
        width: 80,
      }) as DOMRect;

    // Two 20 px lines in a 40 px clamp box, as a browser lays them out. The
    // padded link's box reaches 4 px past each edge of its line, so the
    // bounding box of the content is 45 px tall.
    // The box is 80 by 40 layout px; `screen` is its size on screen.
    function stubLines(
      lineRects: DOMRect[],
      boundingHeight: number,
      screen = {width: 80, height: 40},
    ) {
      const box = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue({
          top: 0,
          left: 0,
          right: screen.width,
          bottom: screen.height,
          width: screen.width,
          height: screen.height,
        } as DOMRect);
      const clientHeight = vi
        .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
        .mockReturnValue(40);
      const offsetHeight = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockReturnValue(40);
      const offsetWidth = vi
        .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
        .mockReturnValue(80);
      const scrollHeightSpy = vi
        .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
        .mockReturnValue(40);
      const proto = Range.prototype as Range & {
        getClientRects?: () => DOMRectList;
        getBoundingClientRect?: () => DOMRect;
      };
      const originalRects = proto.getClientRects;
      const originalBox = proto.getBoundingClientRect;
      proto.getClientRects = () => lineRects as unknown as DOMRectList;
      proto.getBoundingClientRect = () => rect(-2, boundingHeight);
      return () => {
        box.mockRestore();
        clientHeight.mockRestore();
        offsetHeight.mockRestore();
        offsetWidth.mockRestore();
        scrollHeightSpy.mockRestore();
        proto.getClientRects = originalRects;
        proto.getBoundingClientRect = originalBox;
      };
    }

    it('does not count the block padding of an inline child as overflow', async () => {
      const restore = stubLines([rect(3, 14), rect(-2, 22), rect(23, 14)], 45);
      try {
        render(<ClampProbe />);
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, 0));
        });
        expect(screen.getByTestId('truncated').textContent).toBe('false');
      } finally {
        restore();
      }
    });

    // A zero-height flex column squeezes the clamp to 0 px on screen too.
    it('counts clipped text in a box with no height as overflow', async () => {
      const restore = stubLines([rect(3, 14), rect(23, 14)], 40, {
        width: 80,
        height: 0,
      });
      const height = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockReturnValue(0);
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        height.mockRestore();
        restore();
      }
    });

    // An ancestor scaled to 0.75: the rects shrink, the layout sizes do not.
    it('counts a line below the clamp inside a scaled ancestor', async () => {
      const restore = stubLines(
        [rect(2.25, 10.5), rect(17.25, 10.5), rect(32.25, 10.5)],
        40.5,
        {width: 60, height: 30},
      );
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        restore();
      }
    });

    // An ancestor rotated 10 degrees: the line rects do not follow the
    // lines, so the content height decides, as before.
    it('keeps the content height comparison inside a rotated ancestor', async () => {
      const restore = stubLines(
        [rect(10, 14), rect(26, 14), rect(42, 14)],
        60,
        {width: 85.7, height: 53.3},
      );
      document.body.style.transform = 'rotate(10deg)';
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        document.body.style.transform = '';
        restore();
      }
    });

    // An ancestor turned 180 degrees keeps both ratios at 1, but the lines
    // past the clamp lie above the box.
    it('keeps the content height comparison inside a half-turned ancestor', async () => {
      const restore = stubLines([rect(23, 14), rect(3, 14), rect(-17, 14)], 54);
      document.body.style.transform = 'matrix(-1, 0, 0, -1, 0, 0)';
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        document.body.style.transform = '';
        restore();
      }
    });

    // The text is slotted into a shadow tree whose box turns 20 degrees, so
    // its parent element chain never meets the turned box.
    it('keeps the content height comparison under a turned shadow-tree box', async () => {
      const restore = stubLines([rect(3, 14), rect(-2, 22), rect(23, 14)], 45);
      const host = document.createElement('div');
      host.attachShadow({mode: 'open'}).innerHTML =
        '<div style="transform: rotate(20deg)"><slot></slot></div>';
      document.body.append(host);
      try {
        render(<ClampProbe />, {container: host});
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        host.remove();
        restore();
      }
    });

    // A narrow box with a fractional width: offsetWidth rounds 20.45 px to 20.
    it('does not count padding in a narrow box with a fractional width', async () => {
      const restore = stubLines([rect(3, 14), rect(-2, 22), rect(23, 14)], 45, {
        width: 20.45,
        height: 40,
      });
      const width = vi
        .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
        .mockReturnValue(20);
      try {
        render(<ClampProbe />);
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, 0));
        });
        expect(screen.getByTestId('truncated').textContent).toBe('false');
      } finally {
        width.mockRestore();
        restore();
      }
    });

    // A turn no style walk reaches, such as one inside a closed shadow root:
    // the box's two axes scale differently on screen.
    it('keeps the content height comparison when the axes scale unequally', async () => {
      const restore = stubLines(
        [rect(10, 14), rect(26, 14), rect(42, 14)],
        60,
        {width: 85.7, height: 53.3},
      );
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        restore();
      }
    });

    // A half turn no style walk reaches: the lines run upward.
    it('keeps the content height comparison when the lines run upward', async () => {
      const restore = stubLines([rect(23, 14), rect(3, 14), rect(-17, 14)], 54);
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        restore();
      }
    });

    // A turning transform with equal screen ratios (a square box turned 90
    // degrees): only the style walk sees it.
    it('keeps the content height comparison under a turning matrix with equal ratios', async () => {
      const restore = stubLines([rect(3, 14), rect(-2, 22), rect(23, 14)], 45);
      document.body.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        document.body.style.transform = '';
        restore();
      }
    });

    it('keeps the content height comparison under a rotate value', async () => {
      const restore = stubLines([rect(3, 14), rect(-2, 22), rect(23, 14)], 45);
      document.body.style.setProperty('rotate', '90deg');
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        document.body.style.removeProperty('rotate');
        restore();
      }
    });

    it('counts a line below the clamp as overflow', async () => {
      const restore = stubLines([rect(3, 14), rect(23, 14), rect(43, 14)], 54);
      try {
        render(<ClampProbe />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated').textContent).toBe('true'),
        );
      } finally {
        restore();
      }
    });
  });

  describe('isExpanded', () => {
    function ExpandingProbe({
      isExpanded,
      height,
      hasText = true,
    }: {
      isExpanded?: boolean;
      height: number;
      hasText?: boolean;
    }) {
      const truncation = useTruncation({maxLines: 2, isExpanded});
      return (
        <>
          {hasText && (
            <span ref={truncation.ref} data-height={height}>
              text
            </span>
          )}
          <output data-testid="truncated">
            {String(truncation.isTruncated)}
          </output>
        </>
      );
    }

    // jsdom lays nothing out: the text's content height is its scrollHeight,
    // which each case sets through the element's data-height.
    function stubHeights() {
      const scrollHeight = vi
        .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return Number(this.dataset.height ?? 0);
        });
      const offsetHeight = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.dataset.height == null ? 0 : 48;
        });
      return () => {
        scrollHeight.mockRestore();
        offsetHeight.mockRestore();
      };
    }

    // Text and Heading run useTruncation in every instance, so the option
    // adds no step to each render.
    it('adds no layout effect, expanded or not', () => {
      const layoutEffect = vi.mocked(useIsomorphicLayoutEffect);
      layoutEffect.mockClear();
      render(<Probe text="a status line" />);
      render(<ExpandingProbe isExpanded={false} height={40} />);
      render(<ExpandingProbe isExpanded={true} height={40} />);
      expect(layoutEffect).not.toHaveBeenCalled();
    });

    it('drops its answer when its element goes, as it does without the option', async () => {
      const restore = stubHeights();
      try {
        const {rerender} = render(<ExpandingProbe height={120} />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated')).toHaveTextContent('true'),
        );
        rerender(<ExpandingProbe height={120} hasText={false} />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated')).toHaveTextContent('false'),
        );
      } finally {
        restore();
      }
    });

    it('drops the answer it kept when other text replaces the expanded text', async () => {
      const restore = stubHeights();
      // An observer that sends nothing: the second text waits for a first
      // notification that this case never sends.
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const {observeResize} = await import('../utils/sharedResizeObserver');
      function Swapping({
        isExpanded,
        textKey,
        height,
      }: {
        isExpanded: boolean;
        textKey: string;
        height: number;
      }) {
        const truncation = useTruncation({maxLines: 2, isExpanded});
        const {ref} = truncation;
        // The first text has another subscriber, so its first measurement
        // runs in a microtask.
        const attach = useCallback(
          (element: HTMLElement | null) => {
            if (element?.dataset.key === 'a') {
              observeResize(element, () => {});
            }
            ref(element);
          },
          [ref],
        );
        return (
          <>
            <span
              key={textKey}
              data-key={textKey}
              ref={attach}
              data-height={height}>
              text
            </span>
            <output data-testid="truncated">
              {String(truncation.isTruncated)}
            </output>
          </>
        );
      }
      try {
        const {rerender} = render(
          <Swapping isExpanded={false} textKey="a" height={120} />,
        );
        await act(async () => {});
        expect(screen.getByTestId('truncated')).toHaveTextContent('true');
        rerender(<Swapping isExpanded={true} textKey="a" height={48} />);
        // Other text, clamped, before anything measures it: the kept answer
        // was about the text that went, so the new text starts from none.
        rerender(<Swapping isExpanded={false} textKey="b" height={40} />);
        expect(screen.getByTestId('truncated')).toHaveTextContent('false');
      } finally {
        restore();
        vi.unstubAllGlobals();
      }
    });

    it('keeps its clamped answer while the text is shown in full, and measures again after', async () => {
      const restore = stubHeights();
      try {
        const {rerender} = render(
          <ExpandingProbe isExpanded={false} height={120} />,
        );
        await waitFor(() =>
          expect(screen.getByTestId('truncated')).toHaveTextContent('true'),
        );
        // Shown in full, the text fits: the answer stays the clamped one.
        rerender(<ExpandingProbe isExpanded={true} height={48} />);
        await act(async () => {
          await Promise.resolve();
        });
        expect(screen.getByTestId('truncated')).toHaveTextContent('true');
        // Clamped again over text that now fits, it measures again.
        rerender(<ExpandingProbe isExpanded={false} height={40} />);
        await waitFor(() =>
          expect(screen.getByTestId('truncated')).toHaveTextContent('false'),
        );
      } finally {
        restore();
      }
    });
  });

  describe('content observation', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('shares one observer across every truncating instance', () => {
      const NativeMutationObserver = globalThis.MutationObserver;
      let created = 0;
      vi.stubGlobal(
        'MutationObserver',
        class extends NativeMutationObserver {
          constructor(callback: MutationCallback) {
            super(callback);
            created += 1;
          }
        },
      );

      render(
        <>
          {Array.from({length: 50}, (_, index) => (
            <Probe key={index} text={`cell ${index}`} />
          ))}
        </>,
      );

      expect(created).toBe(1);
    });
  });
});
