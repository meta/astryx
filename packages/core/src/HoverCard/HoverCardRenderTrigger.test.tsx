// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file HoverCardRenderTrigger.test.tsx
 * @input HoverCard with `renderTrigger` in jsdom, with the Popover API mocked
 * @output The handed props, the opening and closing paths, focus return, and
 *   the development warnings of a caller-rendered trigger
 * @position Testing; `component:HoverCard` FR2 and FR3 with `renderTrigger`
 */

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
import {act, fireEvent, render, screen} from '@testing-library/react';
import {StrictMode, useState} from 'react';
import {Button} from '../Button/Button';
import {HoverCard, type HoverCardRenderTriggerProps} from './HoverCard';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';

const originalMatches = HTMLElement.prototype.matches;
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    return originalMatches.call(this, selector);
  };
});

afterAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

beforeEach(() => {
  vi.useFakeTimers();
  __resetInteractionModalityForTest();
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function renderLinkCard(
  props: Partial<{
    hideDelay: number;
    isOpen: boolean;
    touchTrigger: 'auto' | 'tap' | 'none';
  }> = {},
) {
  const onOpenChange = vi.fn();
  const handed: HoverCardRenderTriggerProps[] = [];
  const result = render(
    <p data-testid="row">
      <a href="/alex">Alex Kim</a>
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        hideDelay={props.hideDelay ?? 0}
        isOpen={props.isOpen}
        touchTrigger={props.touchTrigger}
        onOpenChange={onOpenChange}
        content={<button type="button">Follow</button>}
        renderTrigger={triggerProps => {
          handed.push(triggerProps);
          return (
            <a href="/ruby" {...triggerProps}>
              Ruby Cheung
            </a>
          );
        }}
      />
    </p>,
  );
  return {
    ...result,
    handed,
    onOpenChange,
    control: screen.getByRole('link', {name: 'Ruby Cheung'}),
  };
}

function card(): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    '[role="dialog"][aria-label="Ruby Cheung"]',
  );
}

describe('HoverCard renderTrigger', () => {
  it('hands exactly the ref, the six listeners, and the three disclosure attributes', () => {
    const {handed} = renderLinkCard();
    expect(Object.keys(handed[0]).sort()).toEqual(
      [
        'aria-controls',
        'aria-expanded',
        'aria-haspopup',
        'onBlur',
        'onFocus',
        'onMouseEnter',
        'onMouseLeave',
        'onPointerDown',
        'onPointerEnter',
        'ref',
      ].sort(),
    );
    expect(handed[0]['aria-haspopup']).toBe('dialog');
    expect(handed[0]['aria-expanded']).toBe(false);
  });

  it('renders the control as given, with no wrapper and nothing written onto it', () => {
    const {control} = renderLinkCard();
    expect(control.parentElement).toBe(screen.getByTestId('row'));
    expect(control.getAttribute('class')).toBeNull();
    expect(control.getAttribute('style')).toBeNull();
    expect(control.getAttribute('role')).toBeNull();
    expect(control.getAttribute('tabindex')).toBeNull();
    expect(control.getAttribute('aria-describedby')).toBeNull();
  });

  it('opens on hover as a dialog the control names through aria-controls, and closes on leave', () => {
    const {control, onOpenChange} = renderLinkCard();
    fireEvent.mouseEnter(control);
    advance(0);
    const dialog = card();
    expect(dialog).not.toBeNull();
    expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(control).toHaveAttribute('aria-controls', dialog?.id);
    fireEvent.mouseLeave(control);
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(control).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens on focus and closes on blur', () => {
    const {control, onOpenChange} = renderLinkCard();
    act(() => {
      control.focus();
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    act(() => {
      control.blur();
    });
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('opens on a tap under touchTrigger="tap", then on a mouse entering the control', () => {
    const {control, onOpenChange} = renderLinkCard({touchTrigger: 'tap'});
    fireEvent.pointerEnter(control, {pointerType: 'touch'});
    fireEvent.pointerDown(control, {pointerType: 'touch'});
    fireEvent.pointerUp(control, {pointerType: 'touch'});
    fireEvent.mouseEnter(control);
    fireEvent.click(control);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    fireEvent.pointerDown(document.body, {pointerType: 'touch'});
    fireEvent.pointerUp(document.body, {pointerType: 'touch'});
    fireEvent.click(document.body);
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    fireEvent.pointerEnter(control, {pointerType: 'mouse'});
    fireEvent.mouseEnter(control);
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('runs a caller handler composed with a handed one', () => {
    const onFocus = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        onOpenChange={onOpenChange}
        content="Profile"
        renderTrigger={props => (
          <a
            href="/ruby"
            {...props}
            onFocus={event => {
              props.onFocus(event);
              onFocus();
            }}>
            Ruby Cheung
          </a>
        )}
      />,
    );
    act(() => {
      screen.getByRole('link').focus();
    });
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('anchors the card on a control replaced after mount', () => {
    function Swap() {
      const [isButton, setIsButton] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setIsButton(true)}>
            Swap
          </button>
          <HoverCard
            label="Ruby Cheung"
            delay={0}
            content="Profile"
            renderTrigger={props =>
              isButton ? (
                <button type="button" {...props}>
                  Ruby
                </button>
              ) : (
                <a href="/ruby" {...props}>
                  Ruby
                </a>
              )
            }
          />
        </>
      );
    }
    render(<Swap />);
    fireEvent.click(screen.getByRole('button', {name: 'Swap'}));
    const control = screen.getByRole('button', {name: 'Ruby'});
    fireEvent.mouseEnter(control);
    advance(0);
    expect(card()).not.toBeNull();
    expect(control).toHaveAttribute('aria-controls', card()?.id);
  });

  it('renders no children beside renderTrigger, and warns once in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <StrictMode>
        <HoverCard
          label="Ruby Cheung"
          content="Profile"
          renderTrigger={props => (
            <a href="/ruby" {...props}>
              Ruby
            </a>
          )}>
          <span>Ignored child</span>
        </HoverCard>
      </StrictMode>,
    );
    expect(screen.queryByText('Ignored child')).toBeNull();
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).includes('`children` are not rendered beside'),
      ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it('needs label beside renderTrigger, at the type level', () => {
    const withoutLabel = (
      // @ts-expect-error -- `renderTrigger` requires `label`.
      <HoverCard
        content="Profile"
        renderTrigger={props => (
          <a href="/ruby" {...props}>
            Ruby
          </a>
        )}
      />
    );
    expect(withoutLabel.props).not.toHaveProperty('label');
  });

  it('hands only the ref and renders no card without a label, and warns in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const handed: object[] = [];
    const untyped = {
      content: 'Profile',
      isOpen: true,
      renderTrigger: (props: HoverCardRenderTriggerProps) => {
        handed.push(props);
        return (
          <a href="/ruby" {...props}>
            Ruby
          </a>
        );
      },
    } as unknown as Parameters<typeof HoverCard>[0];
    render(<HoverCard {...untyped} />);
    expect(Object.keys(handed[0])).toEqual(['ref']);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('group')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('`renderTrigger` needs `label`'),
    );
    warn.mockRestore();
  });
});

describe('HoverCard renderTrigger focus return', () => {
  function focusIntoCard() {
    const follow = screen.getByRole('button', {name: 'Follow', hidden: true});
    act(() => {
      follow.focus();
    });
    return follow;
  }

  it('returns focus to the control on Escape without reopening the card', () => {
    const {control, onOpenChange} = renderLinkCard();
    fireEvent.mouseEnter(control);
    advance(0);
    focusIntoCard();
    fireEvent.keyDown(document.activeElement as Element, {key: 'Escape'});
    advance(0);
    expect(document.activeElement).toBe(control);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    advance(500);
    expect(control).toHaveAttribute('aria-expanded', 'false');
  });

  it('returns focus to the control when the pointer leaves the card, without reopening it', () => {
    const {control, onOpenChange} = renderLinkCard();
    fireEvent.mouseEnter(control);
    advance(0);
    const follow = focusIntoCard();
    const surface = follow.parentElement as HTMLElement;
    fireEvent.mouseLeave(control);
    fireEvent.mouseEnter(surface);
    fireEvent.mouseLeave(surface);
    advance(0);
    expect(document.activeElement).toBe(control);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    advance(500);
    expect(control).toHaveAttribute('aria-expanded', 'false');
  });

  it('returns focus to a control in a shadow root when the pointer leaves the card', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    render(
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        hideDelay={0}
        content={<button type="button">Follow</button>}
        renderTrigger={props => (
          <a href="/ruby" {...props}>
            Ruby
          </a>
        )}
      />,
      {container},
    );
    const control = shadow.querySelector('a') as HTMLElement;
    fireEvent.mouseEnter(control);
    advance(0);
    const follow = shadow.querySelector(
      '[role="dialog"] button',
    ) as HTMLElement;
    act(() => {
      follow.focus();
    });
    const surface = follow.parentElement as HTMLElement;
    fireEvent.mouseLeave(control);
    fireEvent.mouseEnter(surface);
    fireEvent.mouseLeave(surface);
    advance(0);
    expect(shadow.activeElement).toBe(control);
    host.remove();
  });

  it('closes on Escape inside a shadow root and returns focus to the control', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    render(
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        hideDelay={0}
        content={<button type="button">Follow</button>}
        renderTrigger={props => (
          <a href="/ruby" {...props}>
            Ruby
          </a>
        )}
      />,
      {container},
    );
    const control = shadow.querySelector('a') as HTMLElement;
    fireEvent.mouseEnter(control);
    advance(0);
    const follow = shadow.querySelector(
      '[role="dialog"] button',
    ) as HTMLElement;
    act(() => {
      follow.focus();
    });
    fireEvent.keyDown(follow, {key: 'Escape'});
    advance(0);
    expect(shadow.activeElement).toBe(control);
    expect(control).toHaveAttribute('aria-expanded', 'false');
    host.remove();
  });

  it('returns focus to a control in a shadow root on a controlled close', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'open'});
    const container = document.createElement('div');
    shadow.append(container);
    const cardFor = (isOpen: boolean) => (
      <HoverCard
        label="Ruby Cheung"
        isOpen={isOpen}
        content={<button type="button">Follow</button>}
        renderTrigger={props => (
          <a href="/ruby" {...props}>
            Ruby
          </a>
        )}
      />
    );
    const {rerender} = render(cardFor(true), {container});
    const control = shadow.querySelector('a') as HTMLElement;
    const follow = shadow.querySelector(
      '[role="dialog"] button',
    ) as HTMLElement;
    act(() => {
      follow.focus();
    });
    rerender(cardFor(false));
    expect(shadow.activeElement).toBe(control);
    host.remove();
  });

  it('lets a disabled control open the card on its next focus after a controlled close', () => {
    const onOpenChange = vi.fn();
    const cardFor = (isOpen: boolean | undefined, isDisabled: boolean) => (
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        content={<button type="button">Follow</button>}
        renderTrigger={props => (
          <button type="button" disabled={isDisabled} {...props}>
            Ruby
          </button>
        )}
      />
    );
    const {rerender} = render(cardFor(true, false));
    focusIntoCard();
    // The control is disabled as the card closes, so the returned focus
    // cannot land on it.
    rerender(cardFor(false, true));
    const control = screen.getByRole('button', {name: 'Ruby'});
    expect(document.activeElement).not.toBe(control);
    rerender(cardFor(undefined, false));
    onOpenChange.mockClear();
    act(() => {
      control.focus();
    });
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('leaves focus alone on a later close after a controlled close the control could not take', () => {
    const cardFor = (isOpen: boolean | undefined, isDisabled: boolean) => (
      <HoverCard
        label="Ruby Cheung"
        delay={0}
        hideDelay={0}
        isOpen={isOpen}
        content={<button type="button">Follow</button>}
        renderTrigger={props => (
          <button type="button" disabled={isDisabled} {...props}>
            Ruby
          </button>
        )}
      />
    );
    const {rerender} = render(cardFor(true, false));
    focusIntoCard();
    rerender(cardFor(false, true));
    rerender(cardFor(undefined, false));
    const control = screen.getByRole('button', {name: 'Ruby'});
    act(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    // A hover that simply ends.
    fireEvent.mouseEnter(control);
    advance(0);
    fireEvent.mouseLeave(control);
    advance(0);
    expect(document.activeElement).not.toBe(control);
    // A focus-open, then a blur to the page body.
    act(() => {
      control.focus();
    });
    advance(0);
    act(() => {
      control.blur();
    });
    advance(0);
    expect(document.activeElement).not.toBe(control);
  });

  it('returns focus to the control after a press outside sends it to the page body', () => {
    const {control, onOpenChange} = renderLinkCard();
    fireEvent.mouseEnter(control);
    advance(0);
    const follow = focusIntoCard();
    fireEvent.mouseLeave(control);
    // A press on an empty area blurs the card's control to the body.
    act(() => {
      follow.blur();
    });
    advance(0);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).toBe(control);
  });

  it('keeps focus on another element that a press moved it to', () => {
    const {control} = renderLinkCard();
    fireEvent.mouseEnter(control);
    advance(0);
    focusIntoCard();
    fireEvent.mouseLeave(control);
    const alex = screen.getByRole('link', {name: 'Alex Kim'});
    act(() => {
      alex.focus();
    });
    advance(0);
    expect(document.activeElement).toBe(alex);
  });

  it('returns focus on a controlled close', () => {
    const {control, rerender, handed} = renderLinkCard({isOpen: true});
    focusIntoCard();
    rerender(
      <p data-testid="row">
        <a href="/alex">Alex Kim</a>
        <HoverCard
          label="Ruby Cheung"
          isOpen={false}
          content={<button type="button">Follow</button>}
          renderTrigger={triggerProps => {
            handed.push(triggerProps);
            return (
              <a href="/ruby" {...triggerProps}>
                Ruby Cheung
              </a>
            );
          }}
        />
      </p>,
    );
    expect(document.activeElement).toBe(control);
  });

  it('sends no focus to a natively disabled control, and does not reopen the card later', () => {
    function DisabledOnClose() {
      const [isDisabled, setIsDisabled] = useState(false);
      return (
        <HoverCard
          label="Ruby Cheung"
          delay={0}
          hideDelay={0}
          content={
            <button type="button" onClick={() => setIsDisabled(true)}>
              Disable
            </button>
          }
          renderTrigger={props => (
            <button type="button" disabled={isDisabled} {...props}>
              Ruby
            </button>
          )}
        />
      );
    }
    render(<DisabledOnClose />);
    const control = screen.getByRole('button', {name: 'Ruby'});
    fireEvent.mouseEnter(control);
    advance(0);
    const disable = screen.getByRole('button', {name: 'Disable', hidden: true});
    act(() => {
      disable.focus();
    });
    fireEvent.click(disable);
    fireEvent.keyDown(disable, {key: 'Escape'});
    advance(0);
    expect(document.activeElement).not.toBe(control);
    expect(card()).toBeNull();
  });

  it('leaves focus on the page and the card shut when the control is gone', () => {
    function RemovedOnClose() {
      const [isShown, setIsShown] = useState(true);
      return (
        <HoverCard
          label="Ruby Cheung"
          delay={0}
          hideDelay={0}
          content={
            <button type="button" onClick={() => setIsShown(false)}>
              Remove
            </button>
          }
          renderTrigger={props =>
            isShown ? (
              <button type="button" {...props}>
                Ruby
              </button>
            ) : null
          }
        />
      );
    }
    render(<RemovedOnClose />);
    fireEvent.mouseEnter(screen.getByRole('button', {name: 'Ruby'}));
    advance(0);
    const remove = screen.getByRole('button', {name: 'Remove', hidden: true});
    act(() => {
      remove.focus();
    });
    fireEvent.click(remove);
    fireEvent.keyDown(remove, {key: 'Escape'});
    advance(0);
    expect(screen.queryByRole('button', {name: 'Ruby'})).toBeNull();
    expect(card()).toBeNull();
    expect(document.activeElement).toBe(document.body);
    advance(500);
    expect(card()).toBeNull();
  });

  describe('with a disabled Button as the control', () => {
    function renderDisabledButton() {
      const onOpenChange = vi.fn();
      render(
        <HoverCard
          label="Why is Follow off?"
          delay={0}
          hideDelay={0}
          onOpenChange={onOpenChange}
          content={<button type="button">Learn more</button>}
          renderTrigger={props => (
            <Button label="Follow" isDisabled {...props} />
          )}
        />,
      );
      return {
        onOpenChange,
        control: screen.getByRole('button', {name: 'Follow'}),
      };
    }

    it('opens on focus only, not on hover', () => {
      const {control, onOpenChange} = renderDisabledButton();
      fireEvent.pointerEnter(control, {pointerType: 'mouse'});
      fireEvent.mouseEnter(control);
      advance(500);
      expect(onOpenChange).not.toHaveBeenCalled();
      act(() => {
        control.focus();
      });
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
    });

    it('takes focus back on close, since it stays focusable', () => {
      const {control} = renderDisabledButton();
      act(() => {
        control.focus();
      });
      const learn = screen.getByRole('button', {
        name: 'Learn more',
        hidden: true,
      });
      act(() => {
        learn.focus();
      });
      fireEvent.keyDown(learn, {key: 'Escape'});
      advance(0);
      expect(document.activeElement).toBe(control);
    });
  });
});
