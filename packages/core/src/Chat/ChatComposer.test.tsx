// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, it, expect, vi} from 'vitest';
import {act, render, fireEvent, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode, useEffect, useRef, type ReactNode} from 'react';
import {ChatComposer} from './ChatComposer';
import {
  ChatComposerInput,
  type ChatComposerInputHandle,
} from './ChatComposerInput';
import {Tooltip} from '../Tooltip/Tooltip';
import {ChatLayout} from './ChatLayout';
import {KeyboardSurfaceContext} from './keyboardSurface';
import {useChatComposerContext} from './ChatContext';
import {createStaticSource} from '../Typeahead/createStaticSource';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';
import type * as AnnounceModule from '../hooks/useAnnounce';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {resolveThemeToken} from '../theme/tokens';
import {contrastRatio} from '../theme/contrast';

const announce = vi.fn();
vi.mock('../hooks/useAnnounce', async importOriginal => ({
  ...(await importOriginal<typeof AnnounceModule>()),
  useAnnounce: () => announce,
}));

beforeEach(() => {
  __resetInteractionModalityForTest();
  announce.mockClear();
});

// The composer body — the elevated surface — is the div that wraps the input
// area (styles.body). A custom `input` slot renders inside the inputArea div,
// so the body is two ancestors up from the slot marker. Walking from a known
// marker keeps this independent of StyleX's generated class names.
function renderBodyClass(elevation?: 'none' | 'low'): string {
  const {container} = render(
    <ChatComposer
      onSubmit={() => {}}
      elevation={elevation}
      input={<div data-testid="composer-input-marker" />}
    />,
  );
  const marker = container.querySelector(
    '[data-testid="composer-input-marker"]',
  )!;
  const inputArea = marker.parentElement!;
  const body = inputArea.parentElement!;
  return body.className;
}

describe('ChatComposer elevation', () => {
  it('applies a distinct body class for each supported level', () => {
    expect(renderBodyClass('none')).not.toBe(renderBodyClass('low'));
  });

  it("defaults to 'low' (preserves the raised look)", () => {
    expect(renderBodyClass(undefined)).toBe(renderBodyClass('low'));
  });
});

// A flat composer has no shadow, so its border is the only cue to where the
// editable area is: it draws the control edge, --color-border-control, which
// in Core's defaults holds 3:1 against what the composer sits on.
describe('ChatComposer flat edge', () => {
  it("draws the control edge at rest when elevation is 'none'", () => {
    const edge = stylex
      .props(
        stylex.create({
          edge: {borderColor: colorVars['--color-border-control']},
        }).edge,
      )
      .className!.split(' ')
      .filter(name => !name.includes('__'));
    const flat = renderBodyClass('none').split(' ');
    for (const name of edge) {
      expect(flat).toContain(name);
    }
  });

  it('meets 3:1 against the page body, surface and card in light and dark', () => {
    for (const mode of ['light', 'dark'] as const) {
      const edge = resolveThemeToken(null, '--color-border-control', {mode});
      for (const against of [
        '--color-background-body',
        '--color-background-surface',
        '--color-background-card',
      ] as const) {
        const fill = resolveThemeToken(null, against, {mode});
        expect(
          contrastRatio(edge, fill),
          `${mode}: ${edge} on ${against} ${fill}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('ChatComposer focus indication', () => {
  function renderComposer() {
    const result = render(
      <ChatComposer onSubmit={() => {}} value="Ready to send" />,
    );
    const editor = result.container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const body = editor.parentElement!.parentElement!.parentElement!;
    const sendButton =
      result.container.querySelector<HTMLButtonElement>('button')!;
    return {...result, body, editor, sendButton};
  }

  it('adds the composer ring when keyboard focus enters the editor', () => {
    const {body, editor} = renderComposer();
    const restingClass = body.className;

    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focus(editor);

    expect(body.className).not.toBe(restingClass);
  });

  it('adds the composer ring when Tab enters a disabled trigger editor', async () => {
    const user = userEvent.setup();
    render(
      <ChatComposer
        isDisabled
        onSubmit={() => {}}
        input={
          <ChatComposerInput
            triggers={[
              {
                character: '@',
                searchSource: createStaticSource([]),
                onSelect: () => '',
              },
            ]}
          />
        }
      />,
    );
    const editor = screen.getByRole('combobox');
    const body = editor.parentElement!.parentElement!.parentElement!;
    const restingClass = body.className;
    expect(editor).toHaveAttribute('aria-disabled', 'true');

    await user.tab();

    expect(editor).toHaveFocus();
    expect(body.className).not.toBe(restingClass);
  });

  it('does not add the composer ring when pointer focus enters the editor', () => {
    const {body, editor} = renderComposer();
    const restingClass = body.className;

    fireEvent.pointerDown(editor);
    fireEvent.focus(editor);

    expect(body.className).toBe(restingClass);
  });

  it('shows the composer ring for programmatic editor focus after keyboard input', () => {
    const {body, editor} = renderComposer();
    const restingClass = body.className;

    fireEvent.keyDown(document, {key: 'Tab'});
    act(() => editor.focus());

    expect(body.className).not.toBe(restingClass);
  });

  it('hides the composer ring for programmatic editor focus after pointer input', () => {
    const {body, editor} = renderComposer();
    const restingClass = body.className;

    fireEvent.pointerDown(document.body);
    act(() => editor.focus());

    expect(body.className).toBe(restingClass);
  });

  it('removes the composer ring when the focused editor receives a pointer press', () => {
    const {body, editor} = renderComposer();
    const restingClass = body.className;

    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focus(editor);
    expect(body.className).not.toBe(restingClass);

    fireEvent.pointerDown(editor);
    expect(body.className).toBe(restingClass);
  });

  it('drops a flat body inset ring for keyboard focus on an internal button', () => {
    const {container} = render(
      <ChatComposer elevation="none" onSubmit={() => {}} value="Ready" />,
    );
    const editor = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const body = editor.parentElement!.parentElement!.parentElement!;
    const sendButton = container.querySelector<HTMLButtonElement>('button')!;
    const restingClass = body.className;

    fireEvent.pointerDown(sendButton);
    fireEvent.focus(sendButton);
    expect(body.className).toBe(restingClass);

    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focus(sendButton);
    expect(body.className).not.toBe(restingClass);
  });

  it('leaves focus indication on an internal button instead of the composer', () => {
    const {body, sendButton} = renderComposer();
    const restingClass = body.className;

    fireEvent.keyDown(document, {key: 'Tab'});
    fireEvent.focus(sendButton);

    expect(body.className).toBe(restingClass);
  });
});

describe('ChatComposer disabled contract', () => {
  it('exposes disabled state on the default textbox and clears it when enabled', () => {
    const {getByRole, rerender} = render(
      <ChatComposer onSubmit={() => {}} isDisabled />,
    );

    expect(getByRole('textbox')).toHaveAttribute('aria-disabled', 'true');

    rerender(<ChatComposer onSubmit={() => {}} />);
    expect(getByRole('textbox')).not.toHaveAttribute('aria-disabled');
  });

  it('keeps the Stop action pointer-operable while editing is disabled', async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();
    const {getByRole} = render(
      <ChatComposer
        onSubmit={() => {}}
        onStop={onStop}
        isDisabled
        isStopShown
      />,
    );

    await user.click(getByRole('button', {name: 'Stop'}));

    expect(onStop).toHaveBeenCalledTimes(1);
  });
});

// A custom input that participates in the composer's composition contract:
// reads value/submit from the exported context, and registers a focus control
// so the shell can drive body-click-to-focus without knowing its DOM shape.
function CustomContextInput({focusSpy}: {focusSpy: () => void}) {
  const ctx = useChatComposerContext();
  const ref = useRef<HTMLInputElement>(null);
  const controlRef = ctx?.inputControlRef;
  useEffect(() => {
    if (!controlRef) {
      return;
    }
    controlRef.current = {
      focus: () => {
        focusSpy();
        ref.current?.focus();
      },
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef, focusSpy]);
  return (
    <input
      ref={ref}
      data-testid="custom-input"
      value={ctx?.value ?? ''}
      placeholder={ctx?.placeholder}
      disabled={ctx?.isDisabled}
      onChange={e => ctx?.onChange(e.target.value)}
    />
  );
}

function ContextSubmitButton() {
  const ctx = useChatComposerContext();
  return (
    <button
      type="button"
      onClick={() => ctx?.onSubmit('  custom input draft  ')}>
      Submit custom input
    </button>
  );
}

describe('ChatComposer input composition contract', () => {
  it('submits the value supplied through the public context operation', () => {
    const onSubmit = vi.fn();
    const {getByRole} = render(
      <ChatComposer
        onSubmit={onSubmit}
        value="captured composer draft"
        input={<ContextSubmitButton />}
      />,
    );

    fireEvent.click(getByRole('button', {name: 'Submit custom input'}));

    expect(onSubmit).toHaveBeenCalledWith('custom input draft');
  });

  it('exposes value/onChange/placeholder/isDisabled to a custom input via context', () => {
    const {getByTestId} = render(
      <ChatComposer
        onSubmit={() => {}}
        value="hello"
        placeholder="Say something"
        isDisabled
        input={<CustomContextInput focusSpy={() => {}} />}
      />,
    );
    const input = getByTestId('custom-input') as HTMLInputElement;
    expect(input.value).toBe('hello');
    expect(input.placeholder).toBe('Say something');
    expect(input.disabled).toBe(true);
  });

  it('focuses a custom input via its registered control on body click', () => {
    const focusSpy = vi.fn();
    const {getByTestId} = render(
      <ChatComposer
        onSubmit={() => {}}
        input={<CustomContextInput focusSpy={focusSpy} />}
      />,
    );
    const marker = getByTestId('custom-input');
    const body = marker.parentElement!.parentElement!;
    fireEvent.click(body);
    expect(focusSpy).toHaveBeenCalled();
  });

  it('keeps a click on an open tooltip in the body from focusing the input (Tooltip FR11)', () => {
    const {getByTestId} = render(
      <ChatComposer
        onSubmit={() => {}}
        input={
          <div>
            <textarea data-testid="bare-textarea" />
            <Tooltip content="Tooltip text" isOpen>
              <span tabIndex={0}>Info</span>
            </Tooltip>
          </div>
        }
      />,
    );
    const textarea = getByTestId('bare-textarea') as HTMLTextAreaElement;
    fireEvent.click(screen.getByText('Tooltip text'));
    expect(document.activeElement).not.toBe(textarea);
    // Positive control: a click on the body's own space still focuses it.
    fireEvent.click(textarea.parentElement!.parentElement!.parentElement!);
    expect(document.activeElement).toBe(textarea);
  });

  it('falls back to focusing a bare textarea when no control is registered', () => {
    const {getByTestId} = render(
      <ChatComposer
        onSubmit={() => {}}
        input={<textarea data-testid="bare-textarea" />}
      />,
    );
    const textarea = getByTestId('bare-textarea') as HTMLTextAreaElement;
    const body = textarea.parentElement!.parentElement!;
    const focus = vi.spyOn(textarea, 'focus');
    fireEvent.click(body);
    expect(document.activeElement).toBe(textarea);
    // Outside a keyboard-aware surface the browser's own focus applies.
    expect(focus).toHaveBeenCalledWith();
  });
});

describe('ChatComposer focus inside a keyboard-aware surface (spec:AST-099 FR4)', () => {
  // Under a finger, every route into the text refuses the browser's reveal,
  // which scrolls the whole page on iOS. Elsewhere, and under a mouse, the
  // browser's focus applies.
  const inSurface = (node: ReactNode) => (
    <KeyboardSurfaceContext value={true}>{node}</KeyboardSurfaceContext>
  );

  // The primary pointer `matchMedia` reports: a touch screen's coarse finger,
  // or a desktop's fine mouse.
  function primaryPointer(pointer: 'coarse' | 'fine') {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === `(pointer: ${pointer})`,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  }

  beforeEach(() => {
    primaryPointer('coarse');
    // A top-level document with a visual viewport, where the keyboard is
    // measured. jsdom has none of its own.
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        height: window.innerHeight,
        offsetTop: 0,
        scale: 1,
      }),
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'visualViewport');
    vi.unstubAllGlobals();
  });

  it('focuses the default input on an empty-space tap without the reveal', () => {
    const {container} = render(inSurface(<ChatComposer onSubmit={() => {}} />));
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const focus = vi.spyOn(editable, 'focus');
    fireEvent.click(editable.parentElement!);
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
  });

  it('focuses a bare field the shell falls back to without the reveal', () => {
    const {getByTestId} = render(
      inSurface(
        <ChatComposer
          onSubmit={() => {}}
          input={<textarea data-testid="bare-textarea" />}
        />,
      ),
    );
    const textarea = getByTestId('bare-textarea');
    const focus = vi.spyOn(textarea, 'focus');
    fireEvent.click(textarea.parentElement!.parentElement!);
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
  });

  it('focuses without the reveal when the app calls the input\u2019s focus()', () => {
    let handle: ChatComposerInputHandle | null = null;
    const {container} = render(
      inSurface(
        <ChatComposerInput
          handleRef={h => {
            handle = h;
          }}
        />,
      ),
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const focus = vi.spyOn(editable, 'focus');
    act(() => handle!.focus());
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
  });

  it('keeps the browser\u2019s focus under a mouse (spec:AST-017 FR59)', () => {
    primaryPointer('fine');
    let handle: ChatComposerInputHandle | null = null;
    const {container} = render(
      inSurface(
        <ChatComposer
          onSubmit={() => {}}
          input={
            <ChatComposerInput
              handleRef={h => {
                handle = h;
              }}
            />
          }
        />,
      ),
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const focus = vi.spyOn(editable, 'focus');
    act(() => handle!.focus());
    expect(focus).toHaveBeenCalledWith();
    expect(focus).not.toHaveBeenCalledWith({preventScroll: true});
    fireEvent.click(editable.parentElement!);
    expect(focus).not.toHaveBeenCalledWith({preventScroll: true});
  });

  it('keeps the browser\u2019s focus for a composer outside one', () => {
    const {container} = render(<ChatComposer onSubmit={() => {}} />);
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const focus = vi.spyOn(editable, 'focus');
    fireEvent.click(editable.parentElement!);
    expect(focus).toHaveBeenCalledWith();
  });

  it('is what ChatLayout gives its composer', () => {
    const {container} = render(
      <ChatLayout composer={<ChatComposer onSubmit={() => {}} />}>
        <p>Hello</p>
      </ChatLayout>,
    );
    const editable = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;
    const focus = vi.spyOn(editable, 'focus');
    fireEvent.click(editable.parentElement!);
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
  });
});

describe('ChatComposer status announcement (spec:AST-086)', () => {
  const composer = (status?: {type: 'error' | 'warning'; message?: string}) => (
    <ChatComposer onSubmit={() => {}} input={<div />} status={status} />
  );

  it('shows the status message but carries no live role (FR2)', () => {
    render(composer({type: 'error', message: 'Send failed'}));
    const message = screen.getByText('Send failed');
    expect(
      message.closest('[role="alert"], [role="status"], [aria-live]'),
    ).toBeNull();
  });

  it('announces an error assertively and a warning politely (FR5)', () => {
    const {rerender} = render(composer());
    expect(announce).not.toHaveBeenCalled();
    rerender(composer({type: 'error', message: 'Send failed'}));
    rerender(composer({type: 'warning', message: 'Offline'}));
    expect(announce.mock.calls).toEqual([
      ['Send failed', 'assertive'],
      ['Offline', 'polite'],
    ]);
  });

  it('announces a mounted status once, even under StrictMode (FR6)', () => {
    const status = {type: 'error' as const, message: 'Send failed'};
    const {rerender} = render(<StrictMode>{composer(status)}</StrictMode>);
    rerender(<StrictMode>{composer({...status})}</StrictMode>);
    expect(announce.mock.calls).toEqual([['Send failed', 'assertive']]);
  });

  it('announces the same message again after the status clears (FR6)', () => {
    const status = {type: 'error' as const, message: 'Send failed'};
    const {rerender} = render(composer(status));
    rerender(composer());
    rerender(composer(status));
    expect(announce.mock.calls).toEqual([
      ['Send failed', 'assertive'],
      ['Send failed', 'assertive'],
    ]);
  });

  it('announces nothing for a status without a message', () => {
    render(composer({type: 'warning'}));
    expect(announce).not.toHaveBeenCalled();
  });

  it('is silent for a status shown while the page loads, then announces a later one (FR11)', () => {
    let readyState: DocumentReadyState = 'loading';
    const spy = vi
      .spyOn(document, 'readyState', 'get')
      .mockImplementation(() => readyState);
    try {
      const {rerender} = render(composer({type: 'error', message: 'Offline'}));
      expect(announce).not.toHaveBeenCalled();
      readyState = 'complete';
      rerender(composer({type: 'error', message: 'Send failed'}));
      expect(announce.mock.calls).toEqual([['Send failed', 'assertive']]);
    } finally {
      spy.mockRestore();
    }
  });

  it('announces only the message, not the decorative icon (FR12)', () => {
    const {rerender} = render(composer());
    rerender(composer({type: 'warning', message: 'Offline'}));
    expect(announce.mock.calls).toEqual([['Offline', 'polite']]);
  });
});
