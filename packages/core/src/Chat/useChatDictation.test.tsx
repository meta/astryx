// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  createRef,
  Suspense,
  startTransition,
  use,
  type ReactNode,
  type RefObject,
} from 'react';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import {ChatComposerInput} from './ChatComposerInput';
import {InternationalizationProvider} from '../i18n';
import {useSpeechRecognition} from './useSpeechRecognition';
import {useChatDictation} from './useChatDictation';
import type {ChatComposerInputHandle} from './ChatComposerInput';

// =============================================================================
// Mock SpeechRecognition
// =============================================================================

class MockSpeechRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onnomatch: (() => void) | null = null;

  start = vi.fn(() => {
    this.onstart?.();
  });

  stop = vi.fn(() => {
    this.onend?.();
  });

  abort = vi.fn(() => {
    this.onend?.();
  });
}

let lastInstance: MockSpeechRecognition | null = null;

function MockSRConstructor() {
  const instance = new MockSpeechRecognition();
  lastInstance = instance;
  return instance;
}

// =============================================================================
// Setup / Teardown
// =============================================================================

let originalSR: unknown;

beforeEach(() => {
  lastInstance = null;
  originalSR = (window as unknown as Record<string, unknown>).SpeechRecognition;
  (window as unknown as Record<string, unknown>).SpeechRecognition =
    MockSRConstructor;
});

afterEach(() => {
  if (originalSR === undefined) {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
  } else {
    (window as unknown as Record<string, unknown>).SpeechRecognition =
      originalSR;
  }
});

// =============================================================================
// useSpeechRecognition
// =============================================================================

describe('useSpeechRecognition', () => {
  it('reports isSupported as false when SpeechRecognition is unavailable', () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>)
      .webkitSpeechRecognition;

    const {result} = renderHook(() => useSpeechRecognition());
    expect(result.current.isSupported).toBe(false);
    expect(result.current.isListening).toBe(false);
  });

  it('reports isSupported as true when SpeechRecognition is available', () => {
    const {result} = renderHook(() => useSpeechRecognition());
    expect(result.current.isSupported).toBe(true);
  });

  it('uses the provider locale by default and preserves an explicit override', () => {
    const wrapper = ({children}: {children: ReactNode}) => (
      <InternationalizationProvider locale="fr-FR">
        {children}
      </InternationalizationProvider>
    );
    const provider = renderHook(() => useSpeechRecognition(), {wrapper});

    act(() => {
      provider.result.current.start();
    });
    expect(lastInstance?.lang).toBe('fr-FR');

    const explicit = renderHook(() => useSpeechRecognition({lang: 'ja-JP'}), {
      wrapper,
    });
    act(() => {
      explicit.result.current.start();
    });
    expect(lastInstance?.lang).toBe('ja-JP');
  });

  it('starts and sets isListening', () => {
    const {result} = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.start();
    });

    expect(result.current.isListening).toBe(true);
    expect(lastInstance?.start).toHaveBeenCalled();
  });

  it('stops and clears isListening', () => {
    const {result} = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.start();
    });
    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.stop();
    });
    expect(result.current.isListening).toBe(false);
  });

  it('toggle starts when not listening and stops when listening', () => {
    const {result} = renderHook(() => useSpeechRecognition());

    // Toggle on
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isListening).toBe(true);

    // Toggle off
    act(() => {
      result.current.toggle();
    });
    expect(result.current.isListening).toBe(false);
  });

  it('abort immediately stops recognition', () => {
    const {result} = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.start();
    });
    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.abort();
    });
    expect(result.current.isListening).toBe(false);
    expect(lastInstance?.abort).toHaveBeenCalled();
  });

  it('calls onStart and onEnd callbacks', () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();

    const {result} = renderHook(() => useSpeechRecognition({onStart, onEnd}));

    act(() => {
      result.current.start();
    });
    expect(onStart).toHaveBeenCalledOnce();

    act(() => {
      result.current.stop();
    });
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('handles result events with final transcript', () => {
    const onResult = vi.fn();
    const onTranscript = vi.fn();

    const {result} = renderHook(() =>
      useSpeechRecognition({onResult, onTranscript}),
    );

    act(() => {
      result.current.start();
    });

    // Simulate a final result
    act(() => {
      lastInstance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {
            isFinal: true,
            length: 1,
            0: {transcript: 'hello world'},
          },
        },
      });
    });

    expect(onResult).toHaveBeenCalledWith('hello world');
    expect(onTranscript).toHaveBeenCalledWith('hello world', true);
  });

  it('handles interim results and updates interimTranscript', () => {
    const onTranscript = vi.fn();

    const {result} = renderHook(() => useSpeechRecognition({onTranscript}));

    act(() => {
      result.current.start();
    });

    // Simulate an interim result
    act(() => {
      lastInstance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {
            isFinal: false,
            length: 1,
            0: {transcript: 'hel'},
          },
        },
      });
    });

    expect(result.current.interimTranscript).toBe('hel');
    expect(onTranscript).toHaveBeenCalledWith('hel', false);
  });

  it('cleans up recognition on unmount', () => {
    const {result, unmount} = renderHook(() => useSpeechRecognition());

    act(() => {
      result.current.start();
    });

    const instance = lastInstance;
    unmount();

    expect(instance?.abort).toHaveBeenCalled();
  });
});

// =============================================================================
// useChatDictation
// =============================================================================

describe('useChatDictation', () => {
  it('reports isSupported from speech recognition', () => {
    const {result} = renderHook(() => useChatDictation());
    expect(result.current.isSupported).toBe(true);
  });

  it('draws words not yet confirmed in italic secondary text, at full opacity (spec:AST-020 FR1)', () => {
    const editable = document.createElement('div');
    editable.setAttribute('role', 'textbox');
    editable.setAttribute('contenteditable', 'true');
    document.body.appendChild(editable);
    const inputRef = {
      current: {focus: vi.fn(), insertText: vi.fn()},
    } as unknown as RefObject<ChatComposerInputHandle | null>;
    try {
      const {result} = renderHook(() => useChatDictation({inputRef}));
      act(() => {
        result.current.start();
      });
      const interim = editable.querySelector<HTMLElement>(
        '[data-astryx-dictation-interim]',
      );
      expect(interim).not.toBeNull();
      expect(interim?.style.color).toBe('var(--color-text-secondary)');
      expect(interim?.style.fontStyle).toBe('italic');
      // Opacity would thin the color below the contrast it is chosen for.
      expect(interim?.style.opacity).toBe('');
    } finally {
      editable.remove();
    }
  });

  it('writes the partial transcript into the editor behind inputRef, not the focused composer', () => {
    const first = createRef<ChatComposerInputHandle>();
    const second = createRef<ChatComposerInputHandle>();
    const {container} = render(
      <>
        <ChatComposerInput handleRef={first} data-testid="first" />
        <ChatComposerInput handleRef={second} data-testid="second" />
      </>,
    );
    const [firstEditable, secondEditable] = Array.from(
      container.querySelectorAll<HTMLElement>('[contenteditable="true"]'),
    );
    secondEditable.focus();
    expect(secondEditable).toHaveFocus();

    const {result} = renderHook(() => useChatDictation({inputRef: first}));
    act(() => {
      result.current.start();
    });
    act(() => {
      lastInstance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {isFinal: false, length: 1, 0: {transcript: 'hel'}},
        },
      });
    });

    const interim = firstEditable.querySelector(
      '[data-astryx-dictation-interim]',
    );
    expect(interim?.textContent).toBe('hel');
    expect(
      secondEditable.querySelector('[data-astryx-dictation-interim]'),
    ).toBeNull();
  });

  it('shows no partial transcript in a disabled composer behind inputRef', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const {container} = render(
      <ChatComposerInput handleRef={handle} isDisabled />,
    );
    const {result} = renderHook(() => useChatDictation({inputRef: handle}));
    act(() => {
      result.current.start();
    });
    for (const transcript of ['hel', 'hello']) {
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {
            length: 1,
            0: {isFinal: false, length: 1, 0: {transcript}},
          },
        });
      });
      expect(
        container.querySelector('[data-astryx-dictation-interim]'),
      ).toBeNull();
    }
  });

  it('drops the partial transcript when the composer behind inputRef becomes disabled', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const {container, rerender} = render(
      <ChatComposerInput handleRef={handle} />,
    );
    const {result} = renderHook(() => useChatDictation({inputRef: handle}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    expect(
      container.querySelector('[data-astryx-dictation-interim]')?.textContent,
    ).toBe('hel');
    rerender(<ChatComposerInput handleRef={handle} isDisabled />);
    interim('hello');
    expect(
      container.querySelector('[data-astryx-dictation-interim]'),
    ).toBeNull();
  });

  it('moves the partial transcript when inputRef moves to another composer', () => {
    const first = createRef<ChatComposerInputHandle>();
    const second = createRef<ChatComposerInputHandle>();
    const onFirstChange = vi.fn();
    const {container} = render(
      <>
        <ChatComposerInput
          handleRef={first}
          placeholder="Type here"
          onChange={onFirstChange}
        />
        <ChatComposerInput handleRef={second} placeholder="Type here" />
      </>,
    );
    const [firstEditable, secondEditable] = Array.from(
      container.querySelectorAll<HTMLElement>('[contenteditable="true"]'),
    );
    const inputRef = {current: first.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    expect(
      firstEditable.querySelector('[data-astryx-dictation-interim]')
        ?.textContent,
    ).toBe('hel');
    onFirstChange.mockClear();
    inputRef.current = second.current;
    interim('hello');
    expect(
      firstEditable.querySelector('[data-astryx-dictation-interim]'),
    ).toBeNull();
    expect(
      secondEditable.querySelector('[data-astryx-dictation-interim]')
        ?.textContent,
    ).toBe('hello');
    // The composer the words left shows its placeholder again, and its
    // value does not change, so it emits no change.
    expect(screen.getAllByText('Type here')).toHaveLength(1);
    expect(onFirstChange).not.toHaveBeenCalled();
  });

  it('emits no change for a partial result in the composer behind inputRef', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const onChange = vi.fn();
    render(<ChatComposerInput handleRef={handle} onChange={onChange} />);
    const inputRef = {current: handle.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const recognize = (transcript: string, isFinal: boolean) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    recognize('hel', false);
    recognize('hello', false);
    expect(onChange).not.toHaveBeenCalled();
    // The final result emits once; the next partial result emits nothing.
    recognize('hello', true);
    expect(onChange).toHaveBeenCalledTimes(1);
    recognize('wor', false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('emits nothing from a composer disabled after typing when the partial words leave it', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const onChange = vi.fn();
    const {container, rerender} = render(
      <ChatComposerInput handleRef={handle} onChange={onChange} />,
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const inputRef = {current: handle.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    const span = editable.querySelector('[data-astryx-dictation-interim]')!;
    act(() => {
      editable.insertBefore(document.createTextNode('ok '), span);
      fireEvent.input(editable);
    });
    onChange.mockClear();
    rerender(
      <ChatComposerInput handleRef={handle} onChange={onChange} isDisabled />,
    );
    interim('hello');
    expect(
      editable.querySelector('[data-astryx-dictation-interim]'),
    ).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('emits nothing from a composer that drops handleRef as it is disabled', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const onChange = vi.fn();
    const laterOnChange = vi.fn();
    const {container, rerender} = render(
      <ChatComposerInput handleRef={handle} onChange={onChange} />,
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const inputRef = {current: handle.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    const span = editable.querySelector('[data-astryx-dictation-interim]')!;
    act(() => {
      editable.insertBefore(document.createTextNode('ok '), span);
      fireEvent.input(editable);
    });
    onChange.mockClear();
    rerender(<ChatComposerInput onChange={laterOnChange} isDisabled />);
    interim('hello');
    expect(onChange).not.toHaveBeenCalled();
    expect(laterOnChange).not.toHaveBeenCalled();
  });

  it('emits no change for a partial result after the draft is sent', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const {container} = render(
      <ChatComposerInput
        handleRef={handle}
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const inputRef = {current: handle.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    const span = editable.querySelector('[data-astryx-dictation-interim]')!;
    act(() => {
      editable.insertBefore(document.createTextNode('ok '), span);
      fireEvent.input(editable);
    });
    act(() => {
      fireEvent.keyDown(editable, {key: 'Enter'});
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    onChange.mockClear();
    interim('wor');
    interim('world');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('emits the new value of a composer the partial transcript leaves', () => {
    const first = createRef<ChatComposerInputHandle>();
    const second = createRef<ChatComposerInputHandle>();
    const onFirstChange = vi.fn();
    const {container} = render(
      <>
        <ChatComposerInput handleRef={first} onChange={onFirstChange} />
        <ChatComposerInput handleRef={second} />
      </>,
    );
    const [firstEditable] = Array.from(
      container.querySelectorAll<HTMLElement>('[contenteditable="true"]'),
    );
    const inputRef = {current: first.current};
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    // The person types beside the partial words.
    const span = firstEditable.querySelector(
      '[data-astryx-dictation-interim]',
    )!;
    act(() => {
      firstEditable.insertBefore(document.createTextNode('ok '), span);
      fireEvent.input(firstEditable);
    });
    const typedValue = onFirstChange.mock.lastCall?.[0];
    expect(typedValue).toContain('hel');
    onFirstChange.mockClear();
    inputRef.current = second.current;
    interim('hello');
    expect(onFirstChange).toHaveBeenCalledTimes(1);
    expect(onFirstChange.mock.lastCall?.[0]).not.toContain('hel');
    expect(onFirstChange.mock.lastCall?.[0]).toContain('ok');
    // Stop emits nothing more for the composer the words left.
    act(() => {
      lastInstance?.onend?.();
    });
    expect(onFirstChange).toHaveBeenCalledTimes(1);
  });

  it('shows the placeholder again in a composer the fallback drew in when the words move', () => {
    const second = createRef<ChatComposerInputHandle>();
    render(
      <>
        <ChatComposerInput placeholder="Type here" />
        <ChatComposerInput handleRef={second} placeholder="Type here" />
      </>,
    );
    // A handle that ChatComposerInput did not make draws in the first
    // composer on the page.
    const callerHandle = {
      focus: () => {},
      insertText: () => {},
      insertToken: () => {},
      expandToken: () => {},
      getValue: () => '',
    } satisfies ChatComposerInputHandle;
    const inputRef: {current: ChatComposerInputHandle | null} = {
      current: callerHandle,
    };
    const {result} = renderHook(() => useChatDictation({inputRef}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    expect(screen.getAllByText('Type here')).toHaveLength(1);
    inputRef.current = second.current;
    interim('hello');
    expect(screen.getAllByText('Type here')).toHaveLength(1);
    act(() => {
      lastInstance?.onend?.();
    });
    expect(screen.getAllByText('Type here')).toHaveLength(2);
  });

  it('shows the placeholder again in a composer disabled during dictation', () => {
    const handle = createRef<ChatComposerInputHandle>();
    const {rerender} = render(
      <ChatComposerInput handleRef={handle} placeholder="Type here" />,
    );
    const {result} = renderHook(() => useChatDictation({inputRef: handle}));
    const interim = (transcript: string) =>
      act(() => {
        lastInstance?.onresult?.({
          resultIndex: 0,
          results: {length: 1, 0: {isFinal: false, length: 1, 0: {transcript}}},
        });
      });
    act(() => {
      result.current.start();
    });
    interim('hel');
    expect(screen.queryByText('Type here')).toBeNull();
    rerender(
      <ChatComposerInput
        handleRef={handle}
        placeholder="Type here"
        isDisabled
      />,
    );
    interim('hello');
    expect(screen.getByText('Type here')).toBeInTheDocument();
  });

  it('falls back to the focused composer when the input behind inputRef unmounts', () => {
    const kept = createRef<ChatComposerInputHandle>();
    const other = createRef<ChatComposerInputHandle>();
    const {container, rerender} = render(
      <>
        <ChatComposerInput
          key="kept"
          handleRef={kept}
          placeholder="Type here"
        />
        <ChatComposerInput
          key="other"
          handleRef={other}
          placeholder="Type here"
        />
      </>,
    );
    const inputRef = {current: kept.current};
    rerender(
      <ChatComposerInput
        key="other"
        handleRef={other}
        placeholder="Type here"
      />,
    );
    const remaining = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    remaining.focus();
    const {result} = renderHook(() => useChatDictation({inputRef}));
    act(() => {
      result.current.start();
    });
    act(() => {
      lastInstance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {isFinal: false, length: 1, 0: {transcript: 'hel'}},
        },
      });
    });
    expect(
      remaining.querySelector('[data-astryx-dictation-interim]')?.textContent,
    ).toBe('hel');
    // The composer that got the words hides its placeholder.
    expect(screen.queryByText('Type here')).toBeNull();
  });

  it('includes volume, bands, rawBands in return', () => {
    const {result} = renderHook(() => useChatDictation());
    expect(result.current.volume).toBe(0);
    expect(result.current.bands).toEqual([0, 0, 0, 0, 0]);
    expect(result.current.rawBands).toEqual([0, 0, 0, 0, 0]);
  });

  it('starts and sets isListening', () => {
    const {result} = renderHook(() => useChatDictation());

    act(() => {
      result.current.start();
    });

    expect(result.current.isListening).toBe(true);
  });

  it('stops and clears isListening', () => {
    const {result} = renderHook(() => useChatDictation());

    act(() => {
      result.current.start();
    });
    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.stop();
    });
    expect(result.current.isListening).toBe(false);
  });

  it('toggle starts and stops', () => {
    const {result} = renderHook(() => useChatDictation());

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isListening).toBe(false);
  });

  it('forwards onStart and onEnd callbacks', () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();

    const {result} = renderHook(() => useChatDictation({onStart, onEnd}));

    act(() => {
      result.current.start();
    });
    expect(onStart).toHaveBeenCalledOnce();

    act(() => {
      result.current.stop();
    });
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('handles final transcript via onResult', () => {
    const onResult = vi.fn();

    const {result} = renderHook(() => useChatDictation({onResult}));

    act(() => {
      result.current.start();
    });

    act(() => {
      lastInstance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {
            isFinal: true,
            length: 1,
            0: {transcript: 'hello world'},
          },
        },
      });
    });

    expect(onResult).toHaveBeenCalledWith('hello world');
  });

  it('abort immediately stops recognition', () => {
    const {result} = renderHook(() => useChatDictation());

    act(() => {
      result.current.start();
    });

    act(() => {
      result.current.abort();
    });

    expect(result.current.isListening).toBe(false);
    expect(lastInstance?.abort).toHaveBeenCalled();
  });
});

// =============================================================================
// Values from a render React discards
// =============================================================================

describe('callbacks and audio context as last committed', () => {
  const pending = new Promise<never>(() => {});
  function Pending(): null {
    use(pending);
    return null;
  }
  function Screen({
    children,
    isPending,
  }: {
    children: ReactNode;
    isPending: boolean;
  }) {
    return (
      <Suspense fallback={null}>
        {children}
        {isPending ? <Pending /> : null}
      </Suspense>
    );
  }
  // An audio graph call throws, so each hook stops at the first call it
  // makes, and the test can tell which context it reached.
  const noAudioGraph = () => {
    throw new Error('no audio graph in tests');
  };

  it('useSpeechRecognition keeps the committed callbacks and audio context when React discards a render, as a suspended transition does', async () => {
    const committedStart = vi.fn();
    const discardedStart = vi.fn();
    // The volume analyser asks for the microphone, then for its context.
    // The test waits for that second step, whichever context it reaches.
    let reached: (context: string) => void = () => {};
    const reachedContext = new Promise<string>(resolve => {
      reached = resolve;
    });
    const contextNamed = (name: string) => ({
      createMediaStreamSource: vi.fn(() => {
        reached(name);
        noAudioGraph();
      }),
    });
    const committedContext = contextNamed('committed');
    const discardedContext = contextNamed('discarded');
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {getUserMedia: async () => ({}) as MediaStream},
    });
    function Recognizer({
      onStart,
      audioContext,
    }: {
      onStart: () => void;
      audioContext: object;
    }) {
      const speech = useSpeechRecognition({
        onStart,
        audioContext: audioContext as AudioContext,
      });
      return (
        <button type="button" onClick={speech.start}>
          Start
        </button>
      );
    }
    try {
      const {getByRole, rerender} = render(
        <Screen isPending={false}>
          <Recognizer
            onStart={committedStart}
            audioContext={committedContext}
          />
        </Screen>,
      );
      // The transition renders new callbacks and a new context, then
      // suspends for good, so React keeps the committed tree and never
      // commits that render.
      await act(async () => {
        startTransition(() => {
          rerender(
            <Screen isPending>
              <Recognizer
                onStart={discardedStart}
                audioContext={discardedContext}
              />
            </Screen>,
          );
        });
      });
      act(() => {
        getByRole('button', {name: 'Start'}).click();
      });
      expect(await reachedContext).toBe('committed');
      expect(discardedStart).not.toHaveBeenCalled();
      expect(committedStart).toHaveBeenCalledTimes(1);
    } finally {
      delete (navigator as unknown as {mediaDevices?: unknown}).mediaDevices;
    }
  });

  it('useChatDictation keeps the committed callbacks and audio context when React discards a render, as a suspended transition does', async () => {
    const committedStart = vi.fn();
    const discardedStart = vi.fn();
    const committedContext = {
      currentTime: 0,
      createOscillator: vi.fn(noAudioGraph),
    };
    const discardedContext = {
      currentTime: 0,
      createOscillator: vi.fn(noAudioGraph),
    };
    function Dictation({
      onStart,
      audioContext,
    }: {
      onStart: () => void;
      audioContext: object;
    }) {
      const dictation = useChatDictation({
        onStart,
        audioContext: audioContext as AudioContext,
        hasSounds: true,
      });
      return (
        <button type="button" onClick={dictation.start}>
          Start
        </button>
      );
    }
    const {getByRole, rerender} = render(
      <Screen isPending={false}>
        <Dictation onStart={committedStart} audioContext={committedContext} />
      </Screen>,
    );
    // The transition renders new callbacks and a new context, then suspends
    // for good, so React keeps the committed tree and never commits that
    // render.
    await act(async () => {
      startTransition(() => {
        rerender(
          <Screen isPending>
            <Dictation
              onStart={discardedStart}
              audioContext={discardedContext}
            />
          </Screen>,
        );
      });
    });
    act(() => {
      getByRole('button', {name: 'Start'}).click();
    });
    expect(discardedStart).not.toHaveBeenCalled();
    expect(committedStart).toHaveBeenCalledTimes(1);
    expect(discardedContext.createOscillator).not.toHaveBeenCalled();
    expect(committedContext.createOscillator).toHaveBeenCalled();
  });
});
