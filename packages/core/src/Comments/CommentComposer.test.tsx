// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  Suspense,
  startTransition,
  use,
  useState,
  type ComponentProps,
} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
const announce = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useAnnounce', async importOriginal => ({
  ...(await importOriginal<typeof import('../hooks/useAnnounce')>()),
  useAnnounce: () => announce,
}));

import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {CommentComposer, CommentComposerBase} from './CommentComposer';
import type {CommentEmojiPickerRenderProps} from './CommentsTypes';

function renderStandInPicker({onSelect}: CommentEmojiPickerRenderProps) {
  return (
    <button type="button" onClick={() => onSelect('🎉')}>
      Party popper
    </button>
  );
}

const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
  Object.defineProperty(HTMLElement.prototype, 'matches', {
    configurable: true,
    writable: true,
    value(this: HTMLElement, selector: string): boolean {
      if (selector === ':popover-open') {
        return popoverOpenState.get(this) ?? false;
      }
      return originalMatches.call(this, selector);
    },
  });
});

afterAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'matches', {
    configurable: true,
    writable: true,
    value: originalMatches,
  });
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  announce.mockClear();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The composer's failure Banner, which carries no live role. */
function composerErrorBanner(): HTMLElement {
  const banner = document.querySelector<HTMLElement>(
    '[data-composer-error="banner"]',
  );
  if (banner == null) {
    throw new Error('Composer error Banner not found');
  }
  return banner;
}

async function settle() {
  await act(async () => new Promise<void>(resolve => setTimeout(resolve, 0)));
}

describe('CommentComposer', () => {
  it("calls the caller's onClick and lets the click bubble", () => {
    const onClick = vi.fn();
    const onAncestorClick = vi.fn();
    render(
      <div onClick={onAncestorClick}>
        <CommentComposer
          value=""
          onChange={vi.fn()}
          onSubmit={vi.fn()}
          onClick={onClick}
          data-testid="composer"
        />
      </div>,
    );
    fireEvent.click(screen.getByTestId('composer'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAncestorClick).toHaveBeenCalledTimes(1);
  });

  it('words the agent command menu through the catalog', async () => {
    const user = userEvent.setup();
    function Host() {
      const [value, setValue] = useState('');
      return (
        <InternationalizationProvider
          locale="fr"
          overrides={{
            fr: {
              '@astryx.commentComposer.agentCommandUsage':
                "/{command} '<demande>'",
              '@astryx.commentComposer.agentCommandSummary':
                '{name} : {description}',
            },
          }}>
          <CommentComposer
            value={value}
            onChange={setValue}
            onSubmit={vi.fn()}
            agentCommands={[
              {
                command: 'ask',
                name: 'Assistant',
                description: 'Répond aux questions',
              },
            ]}
          />
        </InternationalizationProvider>
      );
    }
    render(<Host />);
    await user.type(screen.getByRole('combobox'), '/');
    expect(await screen.findByText('/ask <demande>')).toBeTruthy();
    expect(screen.getByText('Assistant : Répond aux questions')).toBeTruthy();
  });

  it('posts the draft from Post, and never an empty one', async () => {
    const onSubmit = vi.fn();
    const {rerender} = render(
      <CommentComposer value="" onChange={() => {}} onSubmit={onSubmit} />,
    );
    const post = screen.getByRole('button', {name: /send/i});
    expect(post).toHaveAttribute('aria-disabled', 'true');
    rerender(
      <CommentComposer
        value="Looks good"
        onChange={() => {}}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: /send/i}));
    expect(onSubmit).toHaveBeenCalledWith('Looks good');
  });

  it('keeps Cancel in the tab order but inert while submitting (AST-085 FR1, FR2)', () => {
    const onCancel = vi.fn();
    render(
      <CommentComposerBase
        value="Draft"
        onChange={() => {}}
        onSubmit={() => {}}
        placeholder="Edit comment"
        onCancel={onCancel}
        context={{kind: 'edit', commentId: 'c1'}}
        contextLabel="Editing comment"
        highlightColor="yellow"
        triggers={[]}
        agentCommands={[]}
        isSubmitting
      />,
    );
    const cancel = screen.getByText('Cancel').closest('a, button')!;
    expect(cancel).toHaveAttribute('aria-disabled', 'true');
    expect(cancel).not.toHaveAttribute('tabindex', '-1');
    act(() => (cancel as HTMLElement).focus());
    expect(cancel).toHaveFocus();
    fireEvent.click(cancel);
    fireEvent.keyDown(cancel, {key: 'Enter'});
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('shows the placeholder as the input’s name, and keeps Post focusable while submitting', () => {
    const onSubmit = vi.fn();
    const {container} = render(
      <CommentComposer
        value="Draft"
        onChange={() => {}}
        onSubmit={onSubmit}
        renderEmojiPicker={renderStandInPicker}
        isSubmitting
      />,
    );
    expect(
      screen.getByRole('textbox', {name: 'Write a comment…'}),
    ).toBeTruthy();
    // Busy never disables Post, so focus can't drop to <body>; a second press
    // is refused, and the composer reports busy.
    const post = screen.getByRole('button', {name: /send/i});
    expect(post).not.toBeDisabled();
    fireEvent.click(post);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector('.astryx-comment-composer')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    // A button with a tooltip stays focusable while disabled.
    expect(screen.getByRole('button', {name: 'Add emoji'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('appends a picked emoji to the draft', async () => {
    function Host() {
      const [value, setValue] = useState('Ship it');
      return (
        <>
          <output data-testid="draft">{value}</output>
          <CommentComposer
            value={value}
            onChange={setValue}
            onSubmit={() => {}}
            renderEmojiPicker={renderStandInPicker}
          />
        </>
      );
    }
    render(<Host />);
    const emojiButton = screen.getByRole('button', {name: 'Add emoji'});
    fireEvent.click(emojiButton);
    await settle();
    expect(emojiButton).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(
      screen.getByRole('button', {name: 'Party popper', hidden: true}),
    );
    await settle();
    expect(screen.getByTestId('draft').textContent).toBe('Ship it 🎉');
    expect(emojiButton).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.getByRole('textbox', {name: 'Write a comment…'}),
    ).toHaveFocus();
  });

  it('renders a picker component that calls hooks', async () => {
    function HookPicker({onSelect}: CommentEmojiPickerRenderProps) {
      const [emoji] = useState('🚀');
      return (
        <button type="button" onClick={() => onSelect(emoji)}>
          Rocket
        </button>
      );
    }
    function Host() {
      const [value, setValue] = useState('Ship it');
      return (
        <>
          <output data-testid="draft">{value}</output>
          <CommentComposer
            value={value}
            onChange={setValue}
            onSubmit={() => {}}
            renderEmojiPicker={HookPicker}
          />
        </>
      );
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', {name: 'Add emoji'}));
    await settle();
    fireEvent.click(screen.getByRole('button', {name: 'Rocket', hidden: true}));
    await settle();
    expect(screen.getByTestId('draft').textContent).toBe('Ship it 🚀');
  });

  it('ends the upload busy state when onActionPendingChange is a new function each render', async () => {
    let finishUpload: (images: {url: string; alt: string}[]) => void = () => {};
    const onUploadImages = vi.fn(
      async () =>
        new Promise<{url: string; alt: string}[]>(resolve => {
          finishUpload = resolve;
        }),
    );
    function Host() {
      const [draft, setDraft] = useState('See this');
      const [pending, setPending] = useState(false);
      return (
        <>
          <CommentComposerBase
            value={draft}
            onChange={setDraft}
            onSubmit={() => {}}
            placeholder="Reply"
            context={{kind: 'comment'}}
            highlightColor="yellow"
            triggers={[]}
            agentCommands={[]}
            isSubmitting={false}
            onUploadImages={onUploadImages}
            // Inline: a new callback on every render of the host.
            onActionPendingChange={isPending => setPending(isPending)}
          />
          <output data-testid="pending">{String(pending)}</output>
        </>
      );
    }
    const {container} = render(<Host />);
    const input = container.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    await act(async () => {
      fireEvent.change(input, {target: {files: [file]}});
      await Promise.resolve();
    });
    await settle();
    expect(onUploadImages).toHaveBeenCalledWith([file]);
    expect(screen.getByTestId('pending').textContent).toBe('true');

    await act(async () => {
      finishUpload([{url: 'https://example.com/a.png', alt: 'Chart'}]);
      await Promise.resolve();
    });
    await settle();

    expect(screen.getByTestId('pending').textContent).toBe('false');
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it('uploads attached images and appends them as Markdown', async () => {
    const onChange = vi.fn();
    const onUploadImages = vi
      .fn()
      .mockResolvedValue([{url: 'https://example.com/a b.png', alt: 'Chart'}]);
    render(
      <CommentComposer
        value="See this"
        onChange={onChange}
        onSubmit={() => {}}
        onUploadImages={onUploadImages}
      />,
    );
    expect(screen.getByRole('button', {name: 'Attach images'})).toBeTruthy();
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    await act(async () => {
      fireEvent.change(input, {target: {files: [file]}});
      await Promise.resolve();
    });
    await settle();
    expect(onUploadImages).toHaveBeenCalledWith([file]);
    expect(onChange).toHaveBeenCalledWith(
      'See this\n\n![Chart](https://example.com/a%20b.png)',
    );
  });

  it('keeps the image picker free of native disabled and refuses files while busy (AST-085 FR1, FR2)', async () => {
    const onUploadImages = vi.fn();
    render(
      <CommentComposer
        value="Draft"
        onChange={() => {}}
        onSubmit={() => {}}
        onUploadImages={onUploadImages}
        isSubmitting
      />,
    );
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    expect(input).not.toHaveAttribute('disabled');
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    await act(async () => {
      fireEvent.change(input, {target: {files: [file]}});
      await Promise.resolve();
    });
    expect(onUploadImages).not.toHaveBeenCalled();
  });

  it('refuses images pasted or dropped into the input while a post is in flight (AST-085 FR2)', async () => {
    const onChange = vi.fn();
    const onUploadImages = vi
      .fn()
      .mockResolvedValue([{url: 'https://example.com/a.png', alt: 'Chart'}]);
    render(
      <CommentComposer
        value="Draft"
        onChange={onChange}
        onSubmit={() => {}}
        onUploadImages={onUploadImages}
        isSubmitting
      />,
    );
    const textbox = screen.getByRole('textbox');
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    fireEvent.paste(textbox, {
      clipboardData: {files: [file], getData: () => ''},
    });
    fireEvent.paste(textbox, {
      clipboardData: {files: [file], getData: () => ''},
    });
    fireEvent.drop(textbox, {dataTransfer: {files: [file], types: ['Files']}});
    await settle();
    expect(onUploadImages).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('starts no second upload from a paste while an upload is pending', async () => {
    const onUploadImages = vi.fn(
      async () => new Promise<{url: string; alt: string}[]>(() => {}),
    );
    render(
      <CommentComposer
        value="Draft"
        onChange={() => {}}
        onSubmit={() => {}}
        onUploadImages={onUploadImages}
      />,
    );
    const textbox = screen.getByRole('textbox');
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    fireEvent.paste(textbox, {
      clipboardData: {files: [file], getData: () => ''},
    });
    await settle();
    fireEvent.paste(textbox, {
      clipboardData: {files: [file], getData: () => ''},
    });
    fireEvent.drop(textbox, {dataTransfer: {files: [file], types: ['Files']}});
    await settle();
    expect(onUploadImages).toHaveBeenCalledTimes(1);
  });

  it('does not open the image chooser from the error banner while busy', async () => {
    const onUploadImages = vi.fn();
    const props = {
      value: 'Draft',
      onChange: () => {},
      onSubmit: () => {},
      onUploadImages,
    };
    const view = render(<CommentComposer {...props} />);
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    const openChooser = vi.spyOn(input, 'click').mockImplementation(() => {});
    await act(async () => {
      fireEvent.change(input, {
        target: {
          files: [new File(['%PDF'], 'doc.pdf', {type: 'application/pdf'})],
        },
      });
    });
    view.rerender(<CommentComposer {...props} isSubmitting />);
    fireEvent.click(screen.getByRole('button', {name: 'Choose images'}));
    expect(openChooser).not.toHaveBeenCalled();

    view.rerender(<CommentComposer {...props} />);
    fireEvent.click(screen.getByRole('button', {name: 'Choose images'}));
    expect(openChooser).toHaveBeenCalledTimes(1);
  });

  it('refuses files that are not images', async () => {
    const onUploadImages = vi.fn();
    render(
      <CommentComposer
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        onUploadImages={onUploadImages}
      />,
    );
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    await act(async () => {
      fireEvent.change(input, {
        target: {
          files: [new File(['%PDF'], 'doc.pdf', {type: 'application/pdf'})],
        },
      });
    });
    expect(onUploadImages).not.toHaveBeenCalled();
    const banner = composerErrorBanner();
    expect(banner.textContent).toContain('Only image files can be added');
    // The Banner has no live role: it is announced once through the channel.
    expect(banner).not.toHaveAttribute('role');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(
      expect.stringContaining('Only image files can be added'),
      'assertive',
    );
  });

  it('announces a second refusal with the same words again', async () => {
    render(
      <CommentComposer
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        onUploadImages={vi.fn()}
      />,
    );
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    for (const name of ['first.pdf', 'second.pdf']) {
      await act(async () => {
        fireEvent.change(input, {
          target: {
            files: [new File(['%PDF'], name, {type: 'application/pdf'})],
          },
        });
      });
    }
    // Each refusal is its own occasion (AST-086 FR6), though the words match.
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('shows an error with Retry, and a quoted passage the viewer can remove', () => {
    const onRetry = vi.fn();
    const onAnchorDismiss = vi.fn();
    render(
      <CommentComposer
        value="Draft"
        onChange={() => {}}
        onSubmit={() => {}}
        error="Your comment couldn't be posted."
        onRetry={onRetry}
        anchor={{quote: 'Guardrail alerts page within five minutes.'}}
        onAnchorDismiss={onAnchorDismiss}
        highlightColor="green"
      />,
    );
    fireEvent.click(
      within(composerErrorBanner()).getByRole('button', {name: 'Retry'}),
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(
      document
        .querySelector('[data-composer-anchor="quote"] [data-quote-rule]')
        ?.getAttribute('data-highlight-color'),
    ).toBe('green');
    fireEvent.click(screen.getByRole('button', {name: 'Remove quoted text'}));
    expect(onAnchorDismiss).toHaveBeenCalledTimes(1);
  });

  it('leaves the emoji button out without renderEmojiPicker, and adds controls', () => {
    render(
      <CommentComposer
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        controls={<button type="button">Pin to moment</button>}
      />,
    );
    expect(screen.queryByRole('button', {name: 'Add emoji'})).toBeNull();
    expect(screen.getByRole('button', {name: 'Pin to moment'})).toBeTruthy();
  });
});

describe('CommentComposer, when React discards a render', () => {
  // A transition that suspends for good: React renders the new props, then
  // keeps the committed tree and never commits that render.
  const pending = new Promise<never>(() => {});
  function Pending(): null {
    use(pending);
    return null;
  }
  function Screen({
    isPending,
    ...props
  }: Partial<ComponentProps<typeof CommentComposerBase>> & {
    isPending: boolean;
  }) {
    return (
      <Suspense fallback={null}>
        <CommentComposerBase
          value="Committed draft"
          onChange={() => {}}
          onSubmit={() => {}}
          placeholder="Reply"
          context={{kind: 'comment'}}
          highlightColor="yellow"
          triggers={[]}
          agentCommands={[]}
          isSubmitting={false}
          {...props}
        />
        {isPending ? <Pending /> : null}
      </Suspense>
    );
  }
  const neverUploads = async () =>
    new Promise<{url: string; alt: string}[]>(() => {});
  async function pickImage(container: HTMLElement) {
    const input = container.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('File input not found');
    }
    const file = new File(['png'], 'chart.png', {type: 'image/png'});
    await act(async () => {
      fireEvent.change(input, {target: {files: [file]}});
      await Promise.resolve();
    });
    return file;
  }

  it('posts the committed draft', async () => {
    const onSubmit = vi.fn();
    const {rerender} = render(<Screen isPending={false} onSubmit={onSubmit} />);
    await act(async () => {
      startTransition(() => {
        rerender(
          <Screen isPending value="Discarded draft" onSubmit={onSubmit} />,
        );
      });
    });
    fireEvent.click(screen.getByRole('button', {name: /send/i}));
    expect(onSubmit).toHaveBeenCalledWith('Committed draft');
  });

  it('reports an upload to the committed onActionPendingChange', async () => {
    const committed = vi.fn();
    const discarded = vi.fn();
    const onUploadImages = vi.fn(neverUploads);
    const {container, rerender} = render(
      <Screen
        isPending={false}
        onUploadImages={onUploadImages}
        onActionPendingChange={committed}
      />,
    );
    await act(async () => {
      startTransition(() => {
        rerender(
          <Screen
            isPending
            onUploadImages={onUploadImages}
            onActionPendingChange={discarded}
          />,
        );
      });
    });
    await pickImage(container);
    expect(discarded).not.toHaveBeenCalled();
    expect(committed).toHaveBeenCalledWith(true);
  });

  it('starts an upload while the committed composer is not submitting', async () => {
    const onUploadImages = vi.fn(neverUploads);
    const {container, rerender} = render(
      <Screen isPending={false} onUploadImages={onUploadImages} />,
    );
    await act(async () => {
      startTransition(() => {
        rerender(
          <Screen isPending isSubmitting onUploadImages={onUploadImages} />,
        );
      });
    });
    const file = await pickImage(container);
    expect(onUploadImages).toHaveBeenCalledWith([file]);
  });
});
