// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lazySurface.test.tsx
 * @input lazySurface components whose load fails once, inside a
 *   LazySurfaceBoundary, beside a sibling; and a Timestamp whose details card
 *   fails to load
 * @output Tests that a failed load shows the fallback and keeps the rest of the
 *   tree mounted, warns once, loads again on a new resetKey, and passes an
 *   error that is not a failed load up the tree; and that a Timestamp whose
 *   card fails to load keeps its text and the app around it
 * @position Unit test of utils/lazySurface (component-import-boundaries INV6)
 */

import {Component, type ReactNode} from 'react';
import {act, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {lazySurface, LazySurfaceBoundary} from './lazySurface';
import {__resetDevWarnings} from './devWarning';

vi.mock('../Timestamp/TimestampHoverCard', () => {
  throw new TypeError(
    'Failed to fetch dynamically imported module: https://example.com/assets/TimestampHoverCard-a1b2.js',
  );
});

const flush = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
};

function Surface({label}: {label: string}) {
  return <p>{label}</p>;
}

afterEach(() => {
  vi.restoreAllMocks();
  __resetDevWarnings();
});

describe('LazySurfaceBoundary', () => {
  it('shows the fallback when the load fails and keeps the sibling, warning once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Lazy = lazySurface<typeof Surface>(async () => {
      throw new TypeError('Failed to fetch dynamically imported module');
    });
    render(
      <main>
        <p>Sibling</p>
        <LazySurfaceBoundary component="Example" fallback={<span>Plain</span>}>
          <Lazy label="Loaded" />
        </LazySurfaceBoundary>
      </main>,
    );
    await flush();
    expect(screen.getByText('Sibling')).toBeTruthy();
    expect(screen.getByText('Plain')).toBeTruthy();
    expect(screen.queryByText('Loaded')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('could not load');
  });

  it('loads the surface again when resetKey changes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi
      .fn<() => Promise<{default: typeof Surface}>>()
      .mockRejectedValueOnce(new TypeError('Importing a module script failed.'))
      .mockResolvedValue({default: Surface});
    const Lazy = lazySurface(load);
    const tree = (intent: number) => (
      <LazySurfaceBoundary component="Example" resetKey={intent}>
        <Lazy label="Loaded" />
      </LazySurfaceBoundary>
    );
    const {rerender} = render(tree(0));
    await flush();
    expect(screen.queryByText('Loaded')).toBeNull();
    rerender(tree(1));
    await flush();
    expect(screen.getByText('Loaded')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('closes its host on a failed download, and the next open downloads again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi
      .fn<() => Promise<{default: typeof Surface}>>()
      .mockRejectedValueOnce(new TypeError('Importing a module script failed.'))
      .mockResolvedValue({default: Surface});
    const Lazy = lazySurface(load);
    const onOpenChange = vi.fn<(isOpen: boolean) => void>();
    const tree = (isOpen: boolean) => (
      <LazySurfaceBoundary
        component="Example"
        resetKey={isOpen}
        onLoadFailure={() => onOpenChange(false)}>
        <Lazy label="Loaded" />
      </LazySurfaceBoundary>
    );
    const {rerender} = render(tree(true));
    await flush();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(tree(false));
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    rerender(tree(true));
    await flush();
    expect(screen.getByText('Loaded')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('downloads again in a new boundary after a failure was caught', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const load = vi
      .fn<() => Promise<{default: typeof Surface}>>()
      .mockRejectedValueOnce(
        new TypeError('Failed to fetch dynamically imported module'),
      )
      .mockResolvedValue({default: Surface});
    const Lazy = lazySurface(load);
    const first = render(
      <LazySurfaceBoundary component="Example">
        <Lazy label="Loaded" />
      </LazySurfaceBoundary>,
    );
    await flush();
    first.unmount();
    render(
      <LazySurfaceBoundary component="Example">
        <Lazy label="Loaded" />
      </LazySurfaceBoundary>,
    );
    await flush();
    expect(screen.getByText('Loaded')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('passes a module that throws while it runs up the tree', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    class Outer extends Component<{children: ReactNode}, {caught: string}> {
      state = {caught: ''};
      static getDerivedStateFromError(error: Error) {
        return {caught: error.message};
      }
      render(): ReactNode {
        return this.state.caught ? (
          <p>Outer caught: {this.state.caught}</p>
        ) : (
          this.props.children
        );
      }
    }
    const Lazy = lazySurface<typeof Surface>(async () => {
      throw new ReferenceError('window is not defined');
    });
    render(
      <Outer>
        <LazySurfaceBoundary component="Example">
          <Lazy label="Loaded" />
        </LazySurfaceBoundary>
      </Outer>,
    );
    await flush();
    expect(
      screen.getByText('Outer caught: window is not defined'),
    ).toBeTruthy();
  });

  it('passes an error that is not a failed load up the tree', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    class Outer extends Component<{children: ReactNode}, {caught: string}> {
      state = {caught: ''};
      static getDerivedStateFromError(error: Error) {
        return {caught: error.message};
      }
      render(): ReactNode {
        return this.state.caught ? (
          <p>Outer caught: {this.state.caught}</p>
        ) : (
          this.props.children
        );
      }
    }
    function Broken(): ReactNode {
      throw new Error('a render bug');
    }
    const Lazy = lazySurface(async () => ({default: Broken}));
    render(
      <Outer>
        <LazySurfaceBoundary component="Example">
          <Lazy />
        </LazySurfaceBoundary>
      </Outer>,
    );
    await flush();
    expect(screen.getByText('Outer caught: a render bug')).toBeTruthy();
  });
});

describe('a Timestamp whose details card fails to load', () => {
  it('keeps its text and the app around it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const {Timestamp} = await import('../Timestamp/Timestamp');
    render(
      <main>
        <p>Sibling</p>
        <Timestamp value={Date.now() - 60_000} />
      </main>,
    );
    await flush();
    await flush();
    expect(screen.getByText('Sibling')).toBeTruthy();
    expect(document.querySelector('time')).not.toBeNull();
  });
});
