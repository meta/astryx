// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NavigationStack.focus.test.tsx
 * @input Uses vitest, @testing-library/react, NavigationStack and its hooks;
 *   Core's announcer, replaced by a recorder
 * @output jsdom coverage of a change's `focus` target and a bar-hidden
 *   screen's `titleFocusRef`: where focus lands, and that a push which focuses
 *   an element other than the title announces the screen's title once
 * @position Testing
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {useRef, useState, type RefObject} from 'react';
import type * as CoreHooks from '@astryxdesign/core/hooks';
import {flushSync} from 'react-dom';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {
  NavigationScreen,
  NavigationStack,
  useNavigationStack,
  type NavigationFocusTarget,
} from './NavigationStack';

const {announced, announce} = vi.hoisted(() => {
  const announced: string[] = [];
  return {
    announced,
    announce: (message: string) => void announced.push(message),
  };
});

vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<typeof CoreHooks>()),
  useAnnounce: () => announce,
}));

afterEach(() => {
  announced.length = 0;
});

interface Refs {
  reply: RefObject<HTMLTextAreaElement | null>;
  outside: RefObject<HTMLButtonElement | null>;
  scope: RefObject<HTMLButtonElement | null>;
}

function Root({refs}: {refs: Refs}) {
  const nav = useNavigationStack<string>();
  return (
    <>
      <button
        type="button"
        onClick={() => nav.push('Reply', {focus: refs.reply})}>
        Reply
      </button>
      <button
        type="button"
        onClick={() =>
          flushSync(() =>
            nav.push('Reply', {transition: 'cut', focus: refs.reply}),
          )
        }>
        Cut reply
      </button>
      <button
        ref={refs.outside}
        type="button"
        onClick={() => nav.push('Reply', {focus: refs.outside})}>
        Reply, focus outside
      </button>
      <button type="button" onClick={() => nav.push('Search')}>
        Search
      </button>
      <button type="button" onClick={() => nav.push('Bare search')}>
        Bare search
      </button>
    </>
  );
}

function PopTo({target}: {target: NavigationFocusTarget}) {
  const nav = useNavigationStack<string>();
  return (
    <button type="button" onClick={() => nav.pop({focus: target})}>
      Back to the list
    </button>
  );
}

function Harness() {
  const [path, setPath] = useState<string[]>([]);
  const refs: Refs = {
    reply: useRef<HTMLTextAreaElement>(null),
    outside: useRef<HTMLButtonElement>(null),
    scope: useRef<HTMLButtonElement>(null),
  };
  const emptyRef = useRef<HTMLButtonElement>(null);
  return (
    <NavigationStack
      label="Chats"
      root={
        <NavigationScreen title="Chats">
          <Root refs={refs} />
        </NavigationScreen>
      }
      path={path}
      onPathChange={setPath}
      getKey={entry => entry}
      renderScreen={entry =>
        entry === 'Search' ? (
          <NavigationScreen
            title="Search"
            isBarHidden
            titleFocusRef={refs.scope}>
            <button ref={refs.scope} type="button">
              Scope
            </button>
            <PopTo target={refs.outside} />
          </NavigationScreen>
        ) : entry === 'Bare search' ? (
          <NavigationScreen
            title="Bare search"
            isBarHidden
            titleFocusRef={emptyRef}>
            <p>No header control.</p>
          </NavigationScreen>
        ) : (
          <NavigationScreen title={entry}>
            <textarea ref={refs.reply} aria-label="Message" />
            <PopTo target={refs.outside} />
          </NavigationScreen>
        )
      }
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

describe('NavigationStack: a change that names its focus target', () => {
  it('focuses the element a push names in the new top once the push lands, and announces the screen’s title once', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'Reply'}));
    await settledOnTop('Reply');
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('textbox', {name: 'Message'}),
        ),
      {timeout: 3000},
    );
    expect(announced).toEqual(['Reply']);
  });

  it('focuses the named element in the commit of a cut push', () => {
    render(<Harness />);
    act(() => {
      fireEvent.click(screen.getByRole('button', {name: 'Cut reply'}));
    });
    expect(card('Reply')?.hasAttribute('data-navigation-top')).toBe(true);
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', {name: 'Message'}),
    );
    expect(announced).toEqual(['Reply']);
  });

  it('falls back to the new title, with no announcement, when the named element is not in the new top', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'Reply, focus outside'}));
    await settledOnTop('Reply');
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'Reply'}),
        ),
      {timeout: 3000},
    );
    expect(announced).toEqual([]);
  });

  it('focuses the element a pop names in the revealed screen, with no announcement', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'Reply'}));
    await settledOnTop('Reply');
    announced.length = 0;
    fireEvent.click(screen.getByRole('button', {name: 'Back to the list'}));
    await settledOnTop('Chats');
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', {name: 'Reply, focus outside'}),
        ),
      {timeout: 3000},
    );
    expect(announced).toEqual([]);
  });
});

describe('NavigationStack: a bar-hidden screen’s titleFocusRef', () => {
  it('takes the title’s focus on a push, and the push announces the screen’s title once', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    await settledOnTop('Search');
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('button', {name: 'Scope'}),
        ),
      {timeout: 3000},
    );
    expect(announced).toEqual(['Search']);
  });

  it('falls back to the hidden title when the ref holds no element', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'Bare search'}));
    await settledOnTop('Bare search');
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'Bare search'}),
        ),
      {timeout: 3000},
    );
    expect(announced).toEqual([]);
  });
});
