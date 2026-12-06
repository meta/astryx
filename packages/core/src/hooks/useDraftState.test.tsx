// Copyright (c) Meta Platforms, Inc. and affiliates.
import {act, render} from '@testing-library/react';
import {StrictMode, startTransition, useState} from 'react';
import {describe, expect, it} from 'vitest';
import {useDraftState} from './useDraftState';

interface Source {
  readonly items: ReadonlyArray<string>;
}

function sameItems(a: Source, b: Source): boolean {
  return a.items.join() === b.items.join();
}

function itemsDraft(source: Source): ReadonlyArray<string> {
  return source.items;
}

function setup(isStrict: boolean) {
  const counts = {renders: 0};
  const handles = {} as {
    setSource: (source: string) => void;
    setDraft: (next: string | ((current: string) => string)) => void;
    reset: () => void;
  };
  function Child({source}: {source: string}) {
    const [value, setValue, reset] = useDraftState<string, string>(
      source,
      s => `initial ${s}`,
    );
    counts.renders += 1;
    handles.setDraft = setValue;
    handles.reset = reset;
    return <output>{value}</output>;
  }
  function Parent() {
    const [source, setSource] = useState('A');
    handles.setSource = setSource;
    return <Child source={source} />;
  }
  const view = render(
    isStrict ? (
      <StrictMode>
        <Parent />
      </StrictMode>
    ) : (
      <Parent />
    ),
  );
  return {
    counts,
    shown: () => view.container.querySelector('output')?.textContent,
    setSource: (source: string) => act(() => handles.setSource(source)),
    setSourceInTransition: (source: string) =>
      act(() => startTransition(() => handles.setSource(source))),
    setDraft: (next: string | ((current: string) => string)) =>
      act(() => handles.setDraft(next)),
    reset: () => act(() => handles.reset()),
  };
}

for (const isStrict of [false, true]) {
  describe(`useDraftState${isStrict ? ' in StrictMode' : ''}`, () => {
    it('shows the initial draft, then the edit', () => {
      const draft = setup(isStrict);
      expect(draft.shown()).toBe('initial A');
      draft.setDraft('edited');
      expect(draft.shown()).toBe('edited');
      draft.setDraft(current => `${current} twice`);
      expect(draft.shown()).toBe('edited twice');
    });

    it('starts a new draft from a changed source in the same render', () => {
      const draft = setup(isStrict);
      draft.setDraft('edited');
      const before = draft.counts.renders;
      draft.setSource('B');
      expect(draft.shown()).toBe('initial B');
      // One render, doubled by StrictMode: the change writes no state.
      expect(draft.counts.renders - before).toBe(isStrict ? 2 : 1);
    });

    it('drops an edit when the parent changes the source and back', () => {
      const draft = setup(isStrict);
      draft.setDraft('edited');
      draft.setSource('B');
      draft.setSource('A');
      expect(draft.shown()).toBe('initial A');
    });

    it('drops an edit when the source changes in a transition and back', () => {
      const draft = setup(isStrict);
      draft.setDraft('edited');
      draft.setSourceInTransition('B');
      draft.setSourceInTransition('A');
      expect(draft.shown()).toBe('initial A');
    });

    it('edits again after a source change', () => {
      const draft = setup(isStrict);
      draft.setDraft('edited');
      draft.setSource('B');
      draft.setDraft(current => `${current} edited`);
      expect(draft.shown()).toBe('initial B edited');
    });

    it('resets to the initial draft on request', () => {
      const draft = setup(isStrict);
      draft.setDraft('edited');
      draft.reset();
      expect(draft.shown()).toBe('initial A');
    });
  });
}

describe('useDraftState with a source object', () => {
  it('keeps the edit while an equal source arrives as a new object', () => {
    const handles = {} as {
      rerender: () => void;
      setDraft: (next: ReadonlyArray<string>) => void;
    };
    function Child({source}: {source: Source}) {
      const [value, setValue] = useDraftState(source, itemsDraft, sameItems);
      handles.setDraft = setValue;
      return <output>{value.join(',')}</output>;
    }
    function Parent() {
      const [, setTick] = useState(0);
      handles.rerender = () => setTick(tick => tick + 1);
      return <Child source={{items: ['a', 'b']}} />;
    }
    const view = render(<Parent />);
    act(() => handles.setDraft(['a', 'b', 'c']));
    act(() => handles.rerender());
    act(() => handles.rerender());
    expect(view.container.querySelector('output')?.textContent).toBe('a,b,c');
  });
});
