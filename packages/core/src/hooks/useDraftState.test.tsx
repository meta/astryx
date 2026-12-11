// Copyright (c) Meta Platforms, Inc. and affiliates.
import {act, render} from '@testing-library/react';
import {
  Activity,
  StrictMode,
  startTransition,
  useLayoutEffect,
  useState,
} from 'react';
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

function initialFor(source: string): string {
  return `initial ${source}`;
}

type Mode = 'plain' | 'strict' | 'hidden';

function setup(mode: Mode = 'plain') {
  const counts = {renders: 0};
  const handles = {} as {
    setSource: (source: string) => void;
    setDraft: (next: string | ((current: string) => string)) => void;
    reset: () => void;
    setVisible: (visible: boolean) => void;
  };
  function Child({source}: {source: string}) {
    const [value, setValue, reset] = useDraftState<string, string>(
      source,
      initialFor,
    );
    counts.renders += 1;
    handles.setDraft = setValue;
    handles.reset = reset;
    return <output>{value}</output>;
  }
  function Parent() {
    const [source, setSource] = useState('A');
    const [isVisible, setVisible] = useState(true);
    handles.setSource = setSource;
    handles.setVisible = setVisible;
    return (
      <Activity mode={isVisible ? 'visible' : 'hidden'}>
        <Child source={source} />
      </Activity>
    );
  }
  const view = render(
    mode === 'strict' ? (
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
    setVisible: (visible: boolean) => act(() => handles.setVisible(visible)),
  };
}

describe('useDraftState', () => {
  it('shows the initial draft, then the edit', () => {
    const draft = setup();
    expect(draft.shown()).toBe('initial A');
    draft.setDraft('edited');
    expect(draft.shown()).toBe('edited');
    draft.setDraft(current => `${current} twice`);
    expect(draft.shown()).toBe('edited twice');
  });

  it('starts a new draft from a changed source in one render', () => {
    const draft = setup();
    draft.setDraft('edited');
    const before = draft.counts.renders;
    draft.setSource('B');
    expect(draft.shown()).toBe('initial B');
    expect(draft.counts.renders - before).toBe(1);
  });

  for (const mode of ['plain', 'strict'] as const) {
    it(`drops an edit when the parent changes the source and back (${mode})`, () => {
      const draft = setup(mode);
      draft.setDraft('edited');
      draft.setSource('B');
      draft.setSource('A');
      expect(draft.shown()).toBe('initial A');
    });
  }

  it('drops an edit when the source changes in a transition and back', () => {
    const draft = setup();
    draft.setDraft('edited');
    draft.setSourceInTransition('B');
    draft.setSourceInTransition('A');
    expect(draft.shown()).toBe('initial A');
  });

  it('drops an edit when the source changes and back inside a hidden Activity', () => {
    const draft = setup();
    draft.setDraft('edited');
    draft.setVisible(false);
    draft.setSource('B');
    draft.setSource('A');
    draft.setVisible(true);
    expect(draft.shown()).toBe('initial A');
  });

  it('keeps an edit across hiding and showing when the source stays', () => {
    const draft = setup();
    draft.setDraft('edited');
    draft.setVisible(false);
    draft.setVisible(true);
    expect(draft.shown()).toBe('edited');
  });

  it('edits again after a source change', () => {
    const draft = setup();
    draft.setDraft('edited');
    draft.setSource('B');
    draft.setDraft(current => `${current} edited`);
    expect(draft.shown()).toBe('initial B edited');
  });

  it('resets to the initial draft on request', () => {
    const draft = setup();
    draft.setDraft('edited');
    draft.reset();
    expect(draft.shown()).toBe('initial A');
  });

  it('keeps an edit a child makes in its layout Effect in the commit that changes the source', () => {
    const handles = {} as {setSource: (source: string) => void};
    function Editor({
      source,
      onEdit,
    }: {
      source: string;
      onEdit: (value: string) => void;
    }) {
      useLayoutEffect(() => {
        if (source === 'B') {
          onEdit('child edit for B');
        }
      }, [source, onEdit]);
      return null;
    }
    function Owner() {
      const [source, setSource] = useState('A');
      handles.setSource = setSource;
      const [value, setValue] = useDraftState<string, string>(
        source,
        initialFor,
      );
      return (
        <>
          <Editor source={source} onEdit={setValue} />
          <output>{value}</output>
        </>
      );
    }
    const view = render(<Owner />);
    act(() => handles.setSource('B'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'child edit for B',
    );
  });

  it('ignores a setter kept from an earlier source', () => {
    const handles = {} as {
      setSource: (source: string) => void;
      setDraft: (next: string) => void;
    };
    let setterFromA: ((next: string) => void) | null = null;
    function Owner() {
      const [source, setSource] = useState('A');
      handles.setSource = setSource;
      const [value, setValue] = useDraftState<string, string>(
        source,
        initialFor,
      );
      if (source === 'A' && setterFromA == null) {
        setterFromA = setValue;
      }
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    act(() => handles.setSource('B'));
    act(() => setterFromA?.('stale edit'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'initial B',
    );
    act(() => handles.setSource('A'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'initial A',
    );
  });

  it('ignores a setter kept from a source that changed and came back', () => {
    const handles = {} as {setSource: (source: string) => void};
    let setterFromFirstA: ((next: string) => void) | null = null;
    function Owner() {
      const [source, setSource] = useState('A');
      handles.setSource = setSource;
      const [value, setValue] = useDraftState<string, string>(
        source,
        initialFor,
      );
      if (setterFromFirstA == null) {
        setterFromFirstA = setValue;
      }
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    act(() => handles.setSource('B'));
    act(() => handles.setSource('A'));
    act(() => setterFromFirstA?.('stale edit'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'initial A',
    );
  });

  it('keeps an edit a component makes during render while the source stays', () => {
    const handles = {} as {rerender: () => void};
    function Owner() {
      const [tick, setTick] = useState(0);
      handles.rerender = () => setTick(t => t + 1);
      const [value, setValue] = useDraftState<string, string>('A', initialFor);
      if (tick === 1 && value === 'initial A') {
        setValue('edited in render');
      }
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    act(() => handles.rerender());
    expect(view.container.querySelector('output')?.textContent).toBe(
      'edited in render',
    );
  });

  it('keeps an edit made during the first render and during renders of an inline object source', () => {
    const isSameLabel = (a: {label: string}, b: {label: string}) =>
      a.label === b.label;
    const fromLabel = (source: {label: string}) => `initial ${source.label}`;
    const handles = {} as {rerender: () => void};
    function Owner() {
      const [tick, setTick] = useState(0);
      handles.rerender = () => setTick(t => t + 1);
      const [value, setValue] = useDraftState<{label: string}, string>(
        {label: 'A'},
        fromLabel,
        isSameLabel,
      );
      if (value === 'initial A') {
        setValue(`edited in render ${tick}`);
      }
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    expect(view.container.querySelector('output')?.textContent).toBe(
      'edited in render 0',
    );
    act(() => handles.rerender());
    expect(view.container.querySelector('output')?.textContent).toBe(
      'edited in render 0',
    );
  });

  it('drops an edit made during the render where the source changes', () => {
    const handles = {} as {setSource: (source: string) => void};
    function Owner() {
      const [source, setSource] = useState('A');
      handles.setSource = setSource;
      const [value, setValue] = useDraftState<string, string>(
        source,
        initialFor,
      );
      if (source === 'B' && value === 'initial B') {
        setValue('edited in the change render');
      }
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    act(() => handles.setSource('B'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'initial B',
    );
  });

  it('keeps the setter identity while the source stays', () => {
    const setters = new Set<unknown>();
    const handles = {} as {rerender: () => void};
    function Owner() {
      const [, setTick] = useState(0);
      handles.rerender = () => setTick(tick => tick + 1);
      const [, setValue] = useDraftState('A');
      setters.add(setValue);
      return null;
    }
    render(<Owner />);
    act(() => handles.rerender());
    expect(setters.size).toBe(1);
  });

  it('drops an edit queued in a transition before the source changes and back', () => {
    const handles = {} as {
      setSource: (source: string) => void;
      setDraft: (next: string | ((current: string) => string)) => void;
    };
    function Owner() {
      const [source, setSource] = useState('A');
      handles.setSource = setSource;
      const [value, setValue] = useDraftState<string, string>(
        source,
        initialFor,
      );
      handles.setDraft = setValue;
      return <output>{value}</output>;
    }
    const view = render(<Owner />);
    act(() => {
      startTransition(() => handles.setDraft(current => `${current} edited`));
      handles.setSource('B');
    });
    act(() => handles.setSource('A'));
    expect(view.container.querySelector('output')?.textContent).toBe(
      'initial A',
    );
  });
});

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
