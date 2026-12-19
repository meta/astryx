// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useBusyAnnouncement.test.tsx
 * @input Uses vitest, @testing-library/react, useBusyAnnouncement
 * @output Unit tests for the busy-start announcement and its settle function
 * @position Testing; validates useBusyAnnouncement.ts
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, render, renderHook} from '@testing-library/react';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useBusyAnnouncement} from './useBusyAnnouncement';
import {__resetLiveRegionsForTest} from './useAnnounce';

function politeText(): string {
  return (
    document.querySelector('[data-astryx-live-region="polite"]')?.textContent ??
    ''
  );
}

interface BusyProps {
  isBusy: boolean;
  message?: string;
}

function renderBusy() {
  return renderHook<() => void, BusyProps>(
    ({isBusy, message = 'Loading'}) =>
      useBusyAnnouncement(isBusy, message, useRef(null)),
    {initialProps: {isBusy: true}},
  );
}

function runFrames() {
  act(() => {
    vi.advanceTimersByTime(50);
  });
}

describe('useBusyAnnouncement', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    __resetLiveRegionsForTest();
    vi.useRealTimers();
  });

  it('announces a busy start a frame after it begins', () => {
    renderBusy();
    runFrames();
    expect(politeText()).toBe('Loading');
  });

  it('drops a busy start its owner settled before it was announced (AST-086 FR8)', () => {
    const {result} = renderBusy();
    act(() => {
      result.current();
    });
    runFrames();
    expect(politeText()).toBe('');
  });

  it('withdraws a busy start written to the channel but not yet exposed (AST-086 FR8)', () => {
    const {result} = renderBusy();
    // The busy frame writes "Loading" to the channel; its exposing frame has
    // not run yet when the outcome announces and settles.
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    act(() => {
      result.current();
    });
    runFrames();
    expect(politeText()).toBe('');
  });

  it('withdraws only its own busy start when another owner wrote the same words (AST-086 FR8, FR9)', () => {
    const first = renderBusy();
    const second = renderBusy();
    // Both busy frames write "Loading" to the channel before it is exposed.
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    // The first owner's search settles; the second is still busy.
    act(() => {
      first.result.current();
    });
    runFrames();
    expect(politeText()).toBe('Loading');
    second.unmount();
  });

  it('keeps a settled busy start dropped until the next busy start', () => {
    const {result, rerender} = renderBusy();
    act(() => {
      result.current();
    });
    // Still busy until the settled state commits: nothing is rescheduled,
    // even when the busy message changes (a locale switch, say).
    rerender({isBusy: true, message: 'Chargement'});
    runFrames();
    expect(politeText()).toBe('');

    rerender({isBusy: false});
    rerender({isBusy: true});
    runFrames();
    expect(politeText()).toBe('Loading');
  });
});

describe('useBusyAnnouncement when another owner announces the busy start', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    __resetLiveRegionsForTest();
    vi.useRealTimers();
  });

  interface HandOffProps {
    isBusy: boolean;
    isAnnouncedElsewhere: boolean;
  }
  function renderHandOff(initialProps: HandOffProps) {
    return renderHook<() => void, HandOffProps>(
      ({isBusy, isAnnouncedElsewhere}) =>
        useBusyAnnouncement(
          isBusy,
          'Loading',
          useRef(null),
          isAnnouncedElsewhere,
        ),
      {initialProps},
    );
  }

  /** Lets the task that committed the busy start end. */
  async function endTask() {
    await act(async () => {
      await Promise.resolve();
    });
  }

  it('does not announce a busy start another owner is busy for as it begins', () => {
    renderHandOff({isBusy: true, isAnnouncedElsewhere: true});
    runFrames();
    expect(politeText()).toBe('');
  });

  it('does not announce a busy start another owner takes in the same commit', () => {
    // The other owner publishes its busy state in a layout effect of the
    // commit that starts the busy start.
    function SameCommit() {
      const [isAnnouncedElsewhere, setIsAnnouncedElsewhere] = useState(false);
      useLayoutEffect(() => {
        // eslint-disable-next-line @eslint-react/set-state-in-effect -- stands in for an owner that publishes its busy state in a layout effect
        setIsAnnouncedElsewhere(true);
      }, []);
      useBusyAnnouncement(true, 'Loading', useRef(null), isAnnouncedElsewhere);
      return null;
    }
    render(<SameCommit />);
    runFrames();
    expect(politeText()).toBe('');
  });

  it('still announces a busy start another owner turns busy for after it began', async () => {
    const view = renderHandOff({isBusy: true, isAnnouncedElsewhere: false});
    await endTask();
    view.rerender({isBusy: true, isAnnouncedElsewhere: true});
    runFrames();
    expect(politeText()).toBe('Loading');
  });

  it('keeps a busy start written to the channel when another owner turns busy later', async () => {
    const view = renderHandOff({isBusy: true, isAnnouncedElsewhere: false});
    await endTask();
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    view.rerender({isBusy: true, isAnnouncedElsewhere: true});
    runFrames();
    expect(politeText()).toBe('Loading');
  });

  it('leaves the next busy start to an owner still busy after a busy start began and ended in one task', async () => {
    const view = renderHandOff({isBusy: false, isAnnouncedElsewhere: true});
    // A busy start begins and ends within one task.
    view.rerender({isBusy: true, isAnnouncedElsewhere: true});
    view.rerender({isBusy: false, isAnnouncedElsewhere: true});
    await endTask();
    view.rerender({isBusy: true, isAnnouncedElsewhere: true});
    runFrames();
    expect(politeText()).toBe('');
  });

  it('stays quiet for the rest of a busy start another owner took, and announces the next one', async () => {
    const view = renderHandOff({isBusy: true, isAnnouncedElsewhere: true});
    await endTask();
    view.rerender({isBusy: true, isAnnouncedElsewhere: false});
    runFrames();
    expect(politeText()).toBe('');
    view.rerender({isBusy: false, isAnnouncedElsewhere: false});
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    view.rerender({isBusy: true, isAnnouncedElsewhere: false});
    runFrames();
    expect(politeText()).toBe('Loading');
  });
});

describe('useBusyAnnouncement with React scheduling its passive Effects', () => {
  type ActGlobal = {IS_REACT_ACT_ENVIRONMENT?: boolean};
  let actEnvironment: boolean | undefined;
  beforeEach(() => {
    // Without act, React runs a default update's passive Effects in a later
    // task, as it does in a browser.
    actEnvironment = (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT;
    (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT = false;
  });
  afterEach(() => {
    (globalThis as ActGlobal).IS_REACT_ACT_ENVIRONMENT = actEnvironment;
    __resetLiveRegionsForTest();
  });

  async function wait(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  // The next task, queued the way React's scheduler queues its own.
  function postTask(callback: () => void) {
    if (typeof setImmediate === 'function') {
      setImmediate(callback);
    } else {
      setTimeout(callback, 0);
    }
  }

  it('announces a busy start another owner turns busy for while its passive Effects are pending', async () => {
    const log: string[] = [];
    let button: HTMLButtonElement | null = null;
    function Owner({isBusy}: {isBusy: boolean}) {
      const [isAnnouncedElsewhere, setIsAnnouncedElsewhere] = useState(false);
      useBusyAnnouncement(
        isBusy,
        'Loading',
        useRef(null),
        isAnnouncedElsewhere,
      );
      useLayoutEffect(() => {
        if (isBusy) {
          // Press "Load more" in the next task, before React's task that runs
          // this commit's passive Effects.
          postTask(() => {
            log.push('press');
            button?.click();
          });
        }
      }, [isBusy]);
      useEffect(() => {
        if (isBusy) {
          log.push('passive');
        }
      }, [isBusy]);
      return (
        <button
          ref={element => {
            button = element;
          }}
          type="button"
          onClick={() => setIsAnnouncedElsewhere(true)}>
          Load more
        </button>
      );
    }
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    root.render(<Owner isBusy={false} />);
    await wait(50);
    root.render(<Owner isBusy />);
    await wait(250);
    // The press came while the busy start's passive Effects were pending.
    expect(log.slice(0, 2)).toEqual(['press', 'passive']);
    expect(politeText()).toBe('Loading');
    root.unmount();
    container.remove();
  });
});
