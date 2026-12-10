// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lazySurface.test.tsx
 * @input lazySurface components whose import fails once, inside a
 *   LazySurfaceBoundary, beside a sibling; a Timestamp whose details card and a
 *   ProgressBar whose mark tooltip fail to import
 * @output Tests that a failed import shows the fallback and keeps the rest of
 *   the tree mounted, warns once, closes its host and imports again on the next
 *   open or in a new boundary, and passes a render error up the tree; and that
 *   the Timestamp and the ProgressBar keep their text and mark and import again
 *   on the next hover or focus
 * @position Unit test of utils/lazySurface
 */

import {Component, type ReactNode} from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {lazySurface, LazySurfaceBoundary} from './lazySurface';
import {__resetDevWarnings} from './devWarning';

const imports = vi.hoisted(() => ({
  card: {fail: true, calls: 0},
  tooltip: {fail: true, calls: 0},
}));

vi.mock('../Timestamp/TimestampHoverCard', async importOriginal => {
  imports.card.calls += 1;
  if (imports.card.fail) {
    throw new TypeError('Failed to fetch dynamically imported module');
  }
  return importOriginal();
});

vi.mock('../ProgressBar/ProgressBarMarkTooltip', async importOriginal => {
  imports.tooltip.calls += 1;
  if (imports.tooltip.fail) {
    throw new TypeError('Importing a module script failed.');
  }
  return importOriginal();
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
    expect(String(warn.mock.calls[0]?.[0])).toContain('did not load');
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

  it('passes an error while the loaded surface renders up the tree', async () => {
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

describe('a surface that fails to import inside a component', () => {
  it('keeps the Timestamp and the app around it, and imports again on the next hover', async () => {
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
    const time = document.querySelector('time');
    expect(time).not.toBeNull();
    const failedCalls = imports.card.calls;
    imports.card.fail = false;
    fireEvent.pointerEnter(time!);
    await waitFor(() => {
      expect(imports.card.calls).toBeGreaterThan(failedCalls);
    });
  });

  it('keeps the ProgressBar mark, and imports the tooltip again on the next focus', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const {ProgressBar} = await import('../ProgressBar/ProgressBar');
    render(
      <main>
        <p>Sibling</p>
        <ProgressBar
          label="Upload"
          value={40}
          marks={[{value: 50, label: 'Halfway'}]}
        />
      </main>,
    );
    await flush();
    await flush();
    expect(screen.getByText('Sibling')).toBeTruthy();
    const mark = screen.getByRole('img', {name: 'Halfway'});
    const failedCalls = imports.tooltip.calls;
    imports.tooltip.fail = false;
    fireEvent.focus(mark);
    await waitFor(() => {
      expect(imports.tooltip.calls).toBeGreaterThan(failedCalls);
    });
  });
});
