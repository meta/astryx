// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NavigationStack.events.test.tsx
 * @input Uses vitest, @testing-library/react, NavigationStack and its hooks
 * @output jsdom coverage of `onTransition`: each change's start and settle,
 *   in order, with its kind, cause, cut and depth, for the back button, the
 *   stack's API, a `useNavigationLink` activation and the app setting `path`
 *   directly, a change a later change interrupts, and the content back
 *   swipe's begin, cancel and commit, driven by touch events
 * @position Testing
 */

import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {useState} from 'react';
import {flushSync} from 'react-dom';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {
  NavigationScreen,
  NavigationStack,
  useNavigationStack,
  type NavigationTransitionEvent,
} from './NavigationStack';
import {useNavigationLink} from './useNavigationLink';
import {coarsePrimaryPointer} from '../internal/__tests__/coarsePointer';

function Root({onJump}: {onJump: () => void}) {
  const nav = useNavigationStack<string>();
  const link = useNavigationLink('Linked');
  return (
    <>
      <button type="button" onClick={() => nav.push('A')}>
        Push A
      </button>
      <button
        type="button"
        onClick={() => flushSync(() => nav.push('A', {transition: 'cut'}))}>
        Cut A
      </button>
      <button type="button" {...link}>
        Open Linked
      </button>
      <button type="button" onClick={onJump}>
        Jump to B
      </button>
      <button
        type="button"
        onClick={() => {
          nav.push('A');
          setTimeout(() => nav.pop(), 0);
        }}>
        Push A, then pop
      </button>
    </>
  );
}

function Harness({events}: {events: NavigationTransitionEvent[]}) {
  const [path, setPath] = useState<string[]>([]);
  return (
    <NavigationStack
      label="Chats"
      root={
        <NavigationScreen title="Chats">
          <Root onJump={() => setPath(['B'])} />
        </NavigationScreen>
      }
      path={path}
      onPathChange={setPath}
      getKey={entry => entry}
      onTransition={event => events.push(event)}
      renderScreen={entry => (
        <NavigationScreen title={entry}>
          <p>{entry} content</p>
        </NavigationScreen>
      )}
    />
  );
}

const card = (entry: string) =>
  document.querySelector<HTMLElement>(
    `[data-navigation-screen="${entry === 'Chats' ? 'root' : `screen-${entry}`}"]`,
  );

async function settledOnTop(entry: string) {
  await waitFor(
    () => expect(card(entry)?.hasAttribute('data-navigation-top')).toBe(true),
    {timeout: 3000},
  );
}

const backButton = (name: string) =>
  screen
    .getAllByRole('button', {name})
    .find(button => button.hasAttribute('data-navigation-back'));

const settles = (events: NavigationTransitionEvent[], count: number) =>
  waitFor(
    () =>
      expect(events.filter(event => event.phase === 'settle')).toHaveLength(
        count,
      ),
    {timeout: 3000},
  );

describe('NavigationStack: onTransition', () => {
  it('reports a push through the API and a pop from the back button, each from start to settle', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Push A'}));
    await settledOnTop('A');
    await settles(events, 1);
    fireEvent.click(backButton('Chats') as HTMLElement);
    await settledOnTop('Chats');
    await settles(events, 2);
    expect(events).toEqual([
      {phase: 'start', kind: 'push', cause: 'api', isCut: false, depth: 1},
      {phase: 'settle', kind: 'push', cause: 'api', isCut: false, depth: 1},
      {
        phase: 'start',
        kind: 'pop',
        cause: 'back-button',
        isCut: false,
        depth: 0,
      },
      {
        phase: 'settle',
        kind: 'pop',
        cause: 'back-button',
        isCut: false,
        depth: 0,
      },
    ]);
  });

  it('reports a cut’s start and settle in the commit that makes it', () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', {name: 'Cut A'}));
    });
    expect(events).toEqual([
      {phase: 'start', kind: 'push', cause: 'api', isCut: true, depth: 1},
      {phase: 'settle', kind: 'push', cause: 'api', isCut: true, depth: 1},
    ]);
  });

  it('reports a useNavigationLink activation as an API change', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Open Linked'}));
    await settledOnTop('Linked');
    await settles(events, 1);
    expect(events.map(event => [event.phase, event.cause])).toEqual([
      ['start', 'api'],
      ['settle', 'api'],
    ]);
  });

  it('reports a path the app sets directly as a path change', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Jump to B'}));
    await settledOnTop('B');
    await settles(events, 1);
    expect(events.map(event => [event.phase, event.kind, event.cause])).toEqual(
      [
        ['start', 'push', 'path'],
        ['settle', 'push', 'path'],
      ],
    );
  });

  it('reports no settle for a change that a later change interrupts', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Push A, then pop'}));
    await settledOnTop('Chats');
    await settles(events, 1);
    expect(events.map(event => [event.phase, event.kind])).toEqual([
      ['start', 'push'],
      ['start', 'pop'],
      ['settle', 'pop'],
    ]);
  });
});

let clock = 0;
/** One finger's touch event at x, as Core's gesture host reads it. */
function touch(type: string, target: Element, x: number, isLift = false) {
  clock += 16;
  const event = new Event(type, {bubbles: true, cancelable: true});
  const entry = {identifier: 1, clientX: x, clientY: 300, target};
  Object.defineProperty(event, 'changedTouches', {value: [entry]});
  Object.defineProperty(event, 'touches', {value: isLift ? [] : [entry]});
  Object.defineProperty(event, 'timeStamp', {value: clock});
  act(() => {
    target.dispatchEvent(event);
  });
}

/** A drag from x 100 by each step in turn, then a lift. */
function swipe(target: Element, steps: number[]) {
  let x = 100;
  touch('touchstart', target, x);
  for (const step of steps) {
    x += step;
    touch('touchmove', target, x);
  }
  touch('touchend', target, x, true);
}

describe('NavigationStack: onTransition and the content back swipe', () => {
  let restorePointer = () => {};
  let restoreWidth = () => {};
  beforeEach(() => {
    clock = performance.now();
    restorePointer = coarsePrimaryPointer();
    const own = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth',
    );
    // jsdom lays nothing out: the cards are a phone's width.
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 390,
    });
    restoreWidth = () => {
      if (own == null) {
        delete (HTMLElement.prototype as {clientWidth?: number}).clientWidth;
      } else {
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', own);
      }
    };
  });
  afterEach(() => {
    restorePointer();
    restoreWidth();
  });

  it('reports a swipe that springs back as its begin, then its cancel', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Push A'}));
    await settledOnTop('A');
    await settles(events, 1);
    events.length = 0;
    // A short drag that rests before the lift: no flick, short of half.
    swipe(card('A') as HTMLElement, [12, 12, 12, 12, 0, 0, 0, 0, 0, 0, 0, 0]);
    await settledOnTop('A');
    expect(events).toEqual([
      {
        phase: 'swipe-begin',
        kind: 'pop',
        cause: 'content-swipe',
        isCut: false,
        depth: 0,
      },
      {
        phase: 'swipe-cancel',
        kind: 'pop',
        cause: 'content-swipe',
        isCut: false,
        depth: 0,
      },
    ]);
  });

  it('reports a swipe that pops as its begin and commit, then the pop’s start and settle', async () => {
    const events: NavigationTransitionEvent[] = [];
    render(<Harness events={events} />);
    fireEvent.click(screen.getByRole('button', {name: 'Push A'}));
    await settledOnTop('A');
    await settles(events, 1);
    events.length = 0;
    swipe(
      card('A') as HTMLElement,
      Array.from({length: 20}, () => 14),
    );
    await settledOnTop('Chats');
    await settles(events, 1);
    expect(events.map(event => [event.phase, event.kind, event.cause])).toEqual(
      [
        ['swipe-begin', 'pop', 'content-swipe'],
        ['swipe-commit', 'pop', 'content-swipe'],
        ['start', 'pop', 'content-swipe'],
        ['settle', 'pop', 'content-swipe'],
      ],
    );
  });
});
