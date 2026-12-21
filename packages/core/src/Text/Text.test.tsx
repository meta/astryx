// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Text.test.tsx
 * Tests for Text component
 */

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {Dialog} from '../Dialog/Dialog';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {CheckboxList} from '../CheckboxList/CheckboxList';
import {CheckboxListItem} from '../CheckboxList/CheckboxListItem';
import {RadioList} from '../RadioList/RadioList';
import {RadioListItem} from '../RadioList/RadioListItem';
import {Item} from '../Item/Item';
import {describe, it, expect, vi} from 'vitest';
import userEvent from '@testing-library/user-event';
import {Text} from './Text';
import {TextMeasureOnInterestContext} from './textClampContext';
// Loaded up front, so the truncation tooltip's lazy import resolves at once.
import '../Tooltip/Tooltip';
import type {TextType} from './Text';
import type {TextColor} from '../theme/types';

// jsdom does not resolve var(); the browser spec checks the resolved value.
// Untruncated text reads the private container override, else break-word.
const DEFAULT_WRAP = 'var(--_astryx-text-overflow-wrap,break-word)';
const wrapOf = (element: Element) =>
  getComputedStyle(element).overflowWrap.replace(/\s/g, '');

describe('Text', () => {
  describe('rendering', () => {
    it('renders without type prop (defaults to body)', () => {
      render(<Text>Default body text</Text>);
      expect(screen.getByText('Default body text')).toBeInTheDocument();
    });

    it('renders children correctly', () => {
      render(<Text type="body">Hello World</Text>);
      expect(screen.getByText('Hello World')).toBeInTheDocument();
    });

    it('keeps a forwarded ref attached across rerenders', () => {
      const ref = vi.fn();
      const {rerender} = render(
        <Text ref={ref} type="body">
          Before
        </Text>,
      );

      const element = screen.getByText('Before');
      expect(ref).toHaveBeenLastCalledWith(element);
      ref.mockClear();

      rerender(
        <Text ref={ref} type="body">
          After
        </Text>,
      );

      expect(ref).not.toHaveBeenCalled();
      expect(screen.getByText('After')).toBe(element);
    });

    it('renders as span by default', () => {
      render(<Text type="body">Text</Text>);
      const element = screen.getByText('Text');
      expect(element.tagName).toBe('SPAN');
    });

    it('renders as paragraph when as="p"', () => {
      render(
        <Text type="body" as="p">
          Paragraph
        </Text>,
      );
      const element = screen.getByText('Paragraph');
      expect(element.tagName).toBe('P');
    });

    it('renders as div when as="div"', () => {
      render(
        <Text type="body" as="div">
          Div
        </Text>,
      );
      const element = screen.getByText('Div');
      expect(element.tagName).toBe('DIV');
    });

    it('renders as label when as="label"', () => {
      render(
        <Text type="body" as="label">
          Label
        </Text>,
      );
      const element = screen.getByText('Label');
      expect(element.tagName).toBe('LABEL');
    });
  });

  describe('types', () => {
    it('renders body type', () => {
      render(<Text type="body">Body text</Text>);
      expect(screen.getByText('Body text')).toBeInTheDocument();
    });

    it('renders large type', () => {
      render(<Text type="large">Large text</Text>);
      expect(screen.getByText('Large text')).toBeInTheDocument();
    });

    it('renders supporting type', () => {
      render(<Text type="supporting">Supporting text</Text>);
      expect(screen.getByText('Supporting text')).toBeInTheDocument();
    });

    it('renders code type', () => {
      render(<Text type="code">const x = 1;</Text>);
      expect(screen.getByText('const x = 1;')).toBeInTheDocument();
    });

    it('renders label type', () => {
      render(<Text type="label">Label text</Text>);
      expect(screen.getByText('Label text')).toBeInTheDocument();
    });
  });

  describe('props', () => {
    it('forwards additional props', () => {
      render(
        <Text type="body" data-testid="custom-text">
          Text
        </Text>,
      );
      expect(screen.getByTestId('custom-text')).toBeInTheDocument();
    });

    it('accepts color prop', () => {
      render(
        <Text type="body" color="secondary">
          Secondary text
        </Text>,
      );
      expect(screen.getByText('Secondary text')).toBeInTheDocument();
    });

    it('accepts weight prop', () => {
      render(
        <Text type="body" weight="bold">
          Bold text
        </Text>,
      );
      expect(screen.getByText('Bold text')).toBeInTheDocument();
    });

    it('reflects explicit size overrides for styling and theming', () => {
      render(
        <Text type="code" size="2xs">
          Tiny code
        </Text>,
      );
      const element = screen.getByText('Tiny code');
      expect(element).toHaveAttribute('data-size', '2xs');
    });

    it('accepts display prop', () => {
      render(
        <Text type="body" display="block">
          Block text
        </Text>,
      );
      expect(screen.getByText('Block text')).toBeInTheDocument();
    });

    it('accepts hasStrikethrough prop', () => {
      render(
        <Text type="body" hasStrikethrough>
          Strikethrough text
        </Text>,
      );
      expect(screen.getByText('Strikethrough text')).toBeInTheDocument();
    });

    it('accepts hasTabularNumbers prop', () => {
      render(
        <Text type="body" hasTabularNumbers>
          12345
        </Text>,
      );
      expect(screen.getByText('12345')).toBeInTheDocument();
    });

    it('accepts hasCapsize prop', () => {
      render(
        <Text type="body" hasCapsize>
          Capsize text
        </Text>,
      );
      expect(screen.getByText('Capsize text')).toBeInTheDocument();
    });

    it('accepts textWrap prop', () => {
      render(
        <Text type="body" textWrap="balance">
          Balanced text wrap
        </Text>,
      );
      expect(screen.getByText('Balanced text wrap')).toBeInTheDocument();
    });

    it('accepts maxLines prop', () => {
      render(
        <Text type="body" maxLines={2}>
          This is a long text that should be truncated to two lines
        </Text>,
      );
      expect(
        screen.getByText(
          'This is a long text that should be truncated to two lines',
        ),
      ).toBeInTheDocument();
    });

    it('accepts wordBreak prop', () => {
      render(
        <Text type="body" maxLines={1} wordBreak="break-word">
          Text with word break
        </Text>,
      );
      expect(screen.getByText('Text with word break')).toBeInTheDocument();
    });

    it('accepts hasTruncateTooltip=false to disable tooltip', () => {
      render(
        <Text type="body" maxLines={1} hasTruncateTooltip={false}>
          No tooltip
        </Text>,
      );
      expect(screen.getByText('No tooltip')).toBeInTheDocument();
    });
  });

  // Text FR3 (spec:AST-020 FR1, WCAG 2.2 1.4.10): a token longer than its line
  // wraps in text that is not truncated; truncation keeps its own treatment.
  describe('long unbroken tokens', () => {
    const token =
      'https://example.com/aVeryLongUnbrokenTokenThatIsWiderThan320px';

    it('wraps them in inline and block text that is not truncated', () => {
      render(
        <>
          <Text>{token}</Text>
          <Text display="block">{`${token}/block`}</Text>
        </>,
      );
      expect(wrapOf(screen.getByText(token))).toBe(DEFAULT_WRAP);
      expect(wrapOf(screen.getByText(`${token}/block`))).toBe(DEFAULT_WRAP);
    });

    it('keeps single-line truncation on one line by default', () => {
      render(<Text maxLines={1}>{token}</Text>);
      const style = getComputedStyle(screen.getByText(token));
      expect(style.whiteSpace).toBe('nowrap');
      expect(style.textOverflow).toBe('ellipsis');
      expect(style.wordBreak).toBe('normal');
      expect(style.overflowWrap).toBe('break-word');
    });

    it('breaks between words when a caller allows the line to wrap', () => {
      const sentence =
        'Quarterly reliability review notes for the platform team';
      render(
        <Text maxLines={1} style={{whiteSpace: 'normal'}}>
          {sentence}
        </Text>,
      );
      const style = getComputedStyle(screen.getByText(sentence));
      expect(style.whiteSpace).toBe('normal');
      expect(style.wordBreak).toBe('normal');
      expect(style.overflowWrap).toBe('break-word');
    });

    it('splits inside words when a caller passes wordBreak="break-all"', () => {
      render(
        <Text maxLines={1} wordBreak="break-all">
          {token}
        </Text>,
      );
      expect(getComputedStyle(screen.getByText(token)).wordBreak).toBe(
        'break-all',
      );
    });
  });

  it('renders the stable target and type data attribute for theme targeting', () => {
    render(<Text type="body">Themed Text</Text>);
    const element = screen.getByText('Themed Text');
    expect(element.className).toContain('astryx-text');
    expect(element).toHaveAttribute('data-type', 'body');
  });
});

describe('Text custom types', () => {
  it('renders custom text types with body fallback styles', () => {
    render(<Text type={'hero' as TextType}>Custom</Text>);
    const el = screen.getByText('Custom');
    expect(el).toBeInTheDocument();
    expect(el.className).toContain('astryx-text');
    expect(el).toHaveAttribute('data-type', 'hero');
  });

  it('applies primary color to custom types by default', () => {
    render(<Text type={'caption' as TextType}>Caption</Text>);
    expect(screen.getByText('Caption')).toHaveAttribute(
      'data-color',
      'primary',
    );
  });

  it('allows color override on custom types', () => {
    render(
      <Text type={'hero' as TextType} color="secondary">
        Muted
      </Text>,
    );
    expect(screen.getByText('Muted')).toHaveAttribute(
      'data-color',
      'secondary',
    );
  });
});

describe('Text custom colors', () => {
  it('reflects a custom color for theme CSS to target', () => {
    // A theme adds a custom color through TextColorMap augmentation and
    // defineTheme. The rendered element keeps the stable Text target and
    // reflects the custom value as data-color so the generated theme selector
    // can reach it without a collision-prone bare class.
    render(<Text color={'brand' as TextColor}>Branded</Text>);
    const el = screen.getByText('Branded');
    expect(el.className).toContain('astryx-text');
    expect(el).toHaveAttribute('data-color', 'brand');
  });

  it('does not crash on a custom color (falls back to the primary StyleX baseline)', () => {
    // colorStyles has no entry for a custom color; the component must resolve a
    // built-in baseline instead of indexing undefined. Built-in `primary` is
    // the baseline, so both share its StyleX color class.
    render(
      <>
        <Text color={'brand' as TextColor}>Custom</Text>
        <Text color="primary">Builtin</Text>
      </>,
    );
    const custom = screen.getByText('Custom');
    const builtin = screen.getByText('Builtin');
    // Neither throws, and the custom color reuses primary's baseline StyleX
    // class (the real color comes from theme CSS via `data-color="brand"`).
    const primaryAtomic = builtin.className
      .split(/\s+/)
      .filter(c => c.startsWith('x'));
    expect(primaryAtomic.length).toBeGreaterThan(0);
    for (const cls of primaryAtomic) {
      expect(custom.className).toContain(cls);
    }
  });

  it('still applies built-in colors directly', () => {
    render(<Text color="accent">Accent</Text>);
    expect(screen.getByText('Accent')).toHaveAttribute('data-color', 'accent');
  });
});

// A truncated Text rendered its own Tooltip AND set `title` with the same
// string, so the browser drew a second, unstyled tooltip on top of ours.
describe('truncated text shows one tooltip, not two', () => {
  // The truncation tooltip repeats the full text once it mounts; find the
  // Text element itself.
  const textElement = (text: string) =>
    screen.getByText(text, {ignore: '[role="tooltip"], [role="tooltip"] *'});

  function withOverflow() {
    const proto = window.HTMLElement.prototype;
    const original = {
      scrollWidth: Object.getOwnPropertyDescriptor(proto, 'scrollWidth'),
      offsetWidth: Object.getOwnPropertyDescriptor(proto, 'offsetWidth'),
    };
    Object.defineProperty(proto, 'scrollWidth', {
      configurable: true,
      get: () => 400,
    });
    Object.defineProperty(proto, 'offsetWidth', {
      configurable: true,
      get: () => 100,
    });
    return () => {
      if (original.scrollWidth) {
        Object.defineProperty(proto, 'scrollWidth', original.scrollWidth);
      }
      if (original.offsetWidth) {
        Object.defineProperty(proto, 'offsetWidth', original.offsetWidth);
      }
    };
  }

  it('is a tab stop while truncated, so its tooltip opens from the keyboard (FR4)', async () => {
    const restore = withOverflow();
    try {
      render(
        <Text type="body" maxLines={1}>
          A label far wider than the space it has been given
        </Text>,
      );
      const text = textElement(
        'A label far wider than the space it has been given',
      );
      await waitFor(() => expect(text).toHaveAttribute('tabindex', '0'));
    } finally {
      restore();
    }
  });

  it('leaves focus to the control it sits in (a link, a menu item), not to a focusable region', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <a href="/docs">
            <Text type="body" maxLines={1}>
              Inside a link, wider than the space it has
            </Text>
          </a>
          <div role="menuitem" tabIndex={-1}>
            <Text type="body" maxLines={1}>
              Inside a menu item, wider than the space it has
            </Text>
          </div>
          <Text type="body" maxLines={1}>
            Standalone, wider than the space it has
          </Text>
          <ClickableCard label="Card" onClick={() => {}}>
            <Text type="body" maxLines={1}>
              Inside a clickable card, wider than the space it has
            </Text>
          </ClickableCard>
          <div data-pressable-container="true">
            <Text type="body" maxLines={1}>
              Inside a marked overlay, wider than the space it has
            </Text>
          </div>
          <main tabIndex={-1}>
            <Text type="body" maxLines={1}>
              Inside a focusable region, wider than the space it has
            </Text>
          </main>
        </>,
      );
      // A standalone sibling measured in the same pass becomes a tab stop, so
      // the nested ones have been measured as truncated too.
      await waitFor(() =>
        expect(
          textElement('Standalone, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(
        textElement('Inside a link, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
      expect(
        textElement('Inside a menu item, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
      expect(
        textElement('Inside a clickable card, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
      // An Overlay marks its container as pressable even when nothing there
      // takes focus; that alone does not make it a control.
      expect(
        textElement('Inside a marked overlay, wider than the space it has'),
      ).toHaveAttribute('tabindex', '0');
      // A focusable region (a main landmark, a scroll container) is not a
      // control, so a Text inside it is still a tab stop.
      expect(
        textElement('Inside a focusable region, wider than the space it has'),
      ).toHaveAttribute('tabindex', '0');
    } finally {
      restore();
    }
  });

  it('adds no second tab stop inside a grid cell or row that already takes focus', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <div role="grid">
            <div role="row" tabIndex={-1}>
              <div role="gridcell" tabIndex={0}>
                <Text type="body" maxLines={1}>
                  In a focusable cell, wider than the space it has
                </Text>
              </div>
            </div>
            <div role="row" tabIndex={0}>
              {/* A row header is not a grid cell, so only the row owns it. */}
              <div role="rowheader">
                <Text type="body" maxLines={1}>
                  In a focusable row, wider than the space it has
                </Text>
              </div>
            </div>
          </div>
          <Text type="body" maxLines={1}>
            Beside the grid, wider than the space it has
          </Text>
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('Beside the grid, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(
        textElement('In a focusable cell, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
      expect(
        textElement('In a focusable row, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
    } finally {
      restore();
    }
  });

  it('adds no tab stop inside a card or list option whose own control takes focus', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <SelectableCard label="Plan" isSelected={false} onChange={() => {}}>
            <Text type="body" maxLines={1}>
              In a selectable card, wider than the space it has
            </Text>
          </SelectableCard>
          <CheckboxList label="Toppings" value={[]} onChange={() => {}}>
            <CheckboxListItem
              label="Cheese"
              value="cheese"
              description={
                <Text type="body" maxLines={1}>
                  In a checkbox option, wider than the space it has
                </Text>
              }
            />
          </CheckboxList>
          <RadioList label="Size" value="" onChange={() => {}}>
            <RadioListItem
              label="Large"
              value="large"
              description={
                <Text type="body" maxLines={1}>
                  In a radio option, wider than the space it has
                </Text>
              }
            />
          </RadioList>
          <Text type="body" maxLines={1}>
            Standalone beside them, wider than the space it has
          </Text>
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('Standalone beside them, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      for (const text of [
        'In a selectable card, wider than the space it has',
        'In a checkbox option, wider than the space it has',
        'In a radio option, wider than the space it has',
      ]) {
        expect(textElement(text)).not.toHaveAttribute('tabindex');
      }
    } finally {
      restore();
    }
  });

  it('counts grid rows and tree items only inside their grid or tree', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <div role="row" tabIndex={0}>
            <Text type="body" maxLines={1}>
              In a row outside a grid, wider than the space it has
            </Text>
          </div>
          <div role="treeitem" tabIndex={0}>
            <Text type="body" maxLines={1}>
              In a tree item outside a tree, wider than the space it has
            </Text>
          </div>
        </>,
      );
      for (const text of [
        'In a row outside a grid, wider than the space it has',
        'In a tree item outside a tree, wider than the space it has',
      ]) {
        await waitFor(() =>
          expect(textElement(text)).toHaveAttribute('tabindex', '0'),
        );
      }
    } finally {
      restore();
    }
  });

  it('counts only the control a pressable row delegates to, not every control in it', async () => {
    const restore = withOverflow();
    try {
      render(
        <div data-pressable-container="true" data-astryx-pressable="">
          <button type="button">Not delegated</button>
          <Text type="body" maxLines={1}>
            Beside a control the row does not delegate to, wider than the space
            it has
          </Text>
        </div>,
      );
      await waitFor(() =>
        expect(
          textElement(
            'Beside a control the row does not delegate to, wider than the space it has',
          ),
        ).toHaveAttribute('tabindex', '0'),
      );
    } finally {
      restore();
    }
  });

  it('decides again when the text measures again, so a control marked after it attached counts', async () => {
    const restore = withOverflow();
    try {
      const {container, rerender} = render(
        <div data-testid="row">
          <input type="checkbox" aria-label="Pick" data-testid="control" />
          <Text type="body" maxLines={1}>
            A label far wider than the space it has been given
          </Text>
        </div>,
      );
      const text = textElement(
        'A label far wider than the space it has been given',
      );
      await waitFor(() => expect(text).toHaveAttribute('tabindex', '0'));
      // The row starts to delegate to its checkbox after the text attached.
      const row = container.querySelector('[data-testid="row"]')!;
      row.setAttribute('data-pressable-container', 'true');
      row.setAttribute('data-astryx-pressable', '');
      container
        .querySelector('[data-testid="control"]')!
        .setAttribute('data-astryx-press-delegate', '');
      rerender(
        <div data-testid="row">
          <input type="checkbox" aria-label="Pick" data-testid="control" />
          <Text type="body" maxLines={1}>
            A new label far wider than the space it has been given
          </Text>
        </div>,
      );
      await waitFor(() =>
        expect(
          textElement('A new label far wider than the space it has been given'),
        ).not.toHaveAttribute('tabindex'),
      );
    } finally {
      restore();
    }
  });

  it('adds no tab stop inside an item whose own button or link takes focus', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <Item
            label={
              <Text type="body" maxLines={1}>
                In an action item, wider than the space it has
              </Text>
            }
            onClick={() => {}}
          />
          <Item
            label={
              <Text type="body" maxLines={1}>
                In a link item, wider than the space it has
              </Text>
            }
            href="/docs"
          />
          <Item
            label={
              <Text type="body" maxLines={1}>
                In a static item, wider than the space it has
              </Text>
            }
          />
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('In a static item, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      for (const text of [
        'In an action item, wider than the space it has',
        'In a link item, wider than the space it has',
      ]) {
        expect(textElement(text)).not.toHaveAttribute('tabindex');
      }
    } finally {
      restore();
    }
  });

  it('gives a truncated Text in a dialog opened from a clickable card its own tab stop', async () => {
    const restore = withOverflow();
    // jsdom has no showModal; open the dialog the way Dialog's own tests do.
    const proto = HTMLDialogElement.prototype;
    const originalShowModal = proto.showModal;
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    try {
      render(
        <ClickableCard label="Card" onClick={() => {}}>
          <Text type="body" maxLines={1}>
            Card title, wider than the space it has
          </Text>
          <Dialog isOpen onOpenChange={() => {}}>
            <Text type="body" maxLines={1}>
              In a dialog from the card, wider than the space it has
            </Text>
          </Dialog>
        </ClickableCard>,
      );
      await waitFor(() =>
        expect(
          textElement('In a dialog from the card, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(
        textElement('Card title, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
    } finally {
      proto.showModal = originalShowModal;
      restore();
    }
  });

  it('adds no tab stop to truncated text hidden from assistive technology', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <div aria-hidden="true">
            <Text type="body" maxLines={1}>
              Under aria-hidden, wider than the space it has
            </Text>
          </div>
          <div inert>
            <Text type="body" maxLines={1}>
              Under inert, wider than the space it has
            </Text>
          </div>
          <Text type="body" maxLines={1}>
            Visible beside them, wider than the space it has
          </Text>
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('Visible beside them, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      for (const text of [
        'Under aria-hidden, wider than the space it has',
        'Under inert, wider than the space it has',
      ]) {
        expect(textElement(text)).not.toHaveAttribute('tabindex');
      }
    } finally {
      restore();
    }
  });

  it('gets its stop back when content hidden after it attached, whose text changed while hidden, is revealed', async () => {
    const restore = withOverflow();
    try {
      const {container, rerender} = render(
        <div data-testid="panel">
          <Text type="body" maxLines={1}>
            First label, far wider than the space it has been given
          </Text>
        </div>,
      );
      await waitFor(() =>
        expect(
          textElement(
            'First label, far wider than the space it has been given',
          ),
        ).toHaveAttribute('tabindex', '0'),
      );
      // A tab panel or carousel slide hides the content, and its text changes
      // while it is hidden.
      const panel = container.querySelector('[data-testid="panel"]')!;
      act(() => panel.setAttribute('aria-hidden', 'true'));
      rerender(
        <div data-testid="panel" aria-hidden="true">
          <Text type="body" maxLines={1}>
            Second label, far wider than the space it has been given
          </Text>
        </div>,
      );
      const text = textElement(
        'Second label, far wider than the space it has been given',
      );
      await waitFor(() => expect(text).not.toHaveAttribute('tabindex'));
      rerender(
        <div data-testid="panel">
          <Text type="body" maxLines={1}>
            Second label, far wider than the space it has been given
          </Text>
        </div>,
      );
      await waitFor(() => expect(text).toHaveAttribute('tabindex', '0'));
    } finally {
      restore();
    }
  });

  it('leaves focus to a link around its shadow host, and takes no stop under a hidden host', async () => {
    const restore = withOverflow();
    const linkHost = document.createElement('span');
    const link = document.createElement('a');
    link.href = '/docs';
    link.append(linkHost);
    const hiddenHost = document.createElement('div');
    const hidden = document.createElement('div');
    hidden.setAttribute('aria-hidden', 'true');
    hidden.append(hiddenHost);
    document.body.append(link, hidden);
    const inLink = document.createElement('div');
    linkHost.attachShadow({mode: 'open'}).append(inLink);
    const inHidden = document.createElement('div');
    hiddenHost.attachShadow({mode: 'open'}).append(inHidden);
    try {
      render(
        <Text type="body" maxLines={1}>
          Inside a shadow root in a link, wider than the space it has
        </Text>,
        {container: inLink},
      );
      render(
        <Text type="body" maxLines={1}>
          Inside a shadow root under aria-hidden, wider than the space it has
        </Text>,
        {container: inHidden},
      );
      render(
        <Text type="body" maxLines={1}>
          Beside them, wider than the space it has
        </Text>,
      );
      await waitFor(() =>
        expect(
          textElement('Beside them, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      const inShadow = (root: HTMLElement) => root.firstElementChild;
      expect(inShadow(inLink)).not.toHaveAttribute('tabindex');
      expect(inShadow(inHidden)).not.toHaveAttribute('tabindex');
    } finally {
      link.remove();
      hidden.remove();
      restore();
    }
  });

  it('takes no stop when slotted into a link or a grid row inside a shadow root', async () => {
    const restore = withOverflow();
    const linkHost = document.createElement('div');
    linkHost
      .attachShadow({mode: 'open'})
      .append(Object.assign(document.createElement('a'), {href: '/docs'}));
    linkHost.shadowRoot?.firstElementChild?.append(
      document.createElement('slot'),
    );
    const gridHost = document.createElement('div');
    const grid = document.createElement('div');
    grid.setAttribute('role', 'grid');
    const row = document.createElement('div');
    row.setAttribute('role', 'row');
    row.tabIndex = 0;
    const header = document.createElement('div');
    header.setAttribute('role', 'rowheader');
    header.append(document.createElement('slot'));
    row.append(header);
    grid.append(row);
    gridHost.attachShadow({mode: 'open'}).append(grid);
    const inLink = document.createElement('div');
    linkHost.append(inLink);
    const inRow = document.createElement('div');
    gridHost.append(inRow);
    document.body.append(linkHost, gridHost);
    try {
      render(
        <Text type="body" maxLines={1}>
          Slotted into a link, wider than the space it has
        </Text>,
        {container: inLink},
      );
      render(
        <Text type="body" maxLines={1}>
          Slotted into a grid row, wider than the space it has
        </Text>,
        {container: inRow},
      );
      render(
        <Text type="body" maxLines={1}>
          Beside the slots, wider than the space it has
        </Text>,
      );
      await waitFor(() =>
        expect(
          textElement('Beside the slots, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(
        textElement('Slotted into a link, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
      expect(
        textElement('Slotted into a grid row, wider than the space it has'),
      ).not.toHaveAttribute('tabindex');
    } finally {
      linkHost.remove();
      gridHost.remove();
      restore();
    }
  });

  it('keeps its stop when the only control it holds cannot take focus from the keyboard', async () => {
    const restore = withOverflow();
    try {
      render(
        <>
          <Text type="body" maxLines={1}>
            Holds a disabled button, wider than the space it has{' '}
            <button type="button" disabled>
              Go
            </button>
          </Text>
          <Text type="body" maxLines={1}>
            Holds a hidden link, wider than the space it has{' '}
            <a href="/docs" hidden>
              docs
            </a>
          </Text>
          <Text type="body" maxLines={1}>
            Holds an inert link, wider than the space it has{' '}
            <span inert>
              <a href="/docs">docs</a>
            </span>
          </Text>
          <Text type="body" maxLines={1}>
            Holds a link out of the tab order, wider than the space it has{' '}
            <a href="/docs" tabIndex={-1}>
              docs
            </a>
          </Text>
          <Text type="body" maxLines={1}>
            Holds a link at tabindex -2, wider than the space it has{' '}
            <a href="/docs" tabIndex={-2}>
              docs
            </a>
          </Text>
          <Text type="body" maxLines={1}>
            Holds an invisible link, wider than the space it has{' '}
            <a href="/docs" style={{visibility: 'hidden'}}>
              docs
            </a>
          </Text>
          <Text type="body" maxLines={1}>
            Holds a button role that takes no focus, wider than the space it has{' '}
            <span role="button">Go</span>
          </Text>
        </>,
      );
      for (const label of [
        /Holds a disabled button/,
        /Holds a hidden link/,
        /Holds an inert link/,
        /Holds a link out of the tab order/,
        /Holds a link at tabindex -2/,
        /Holds an invisible link/,
        /Holds a button role that takes no focus/,
      ]) {
        await waitFor(() =>
          expect(
            screen.getByText(label, {
              ignore: '[role="tooltip"], [role="tooltip"] *',
            }),
          ).toHaveAttribute('tabindex', '0'),
        );
      }
    } finally {
      restore();
    }
  });

  it('counts a grid row inside a shadow root as inside its grid', async () => {
    const restore = withOverflow();
    const host = document.createElement('div');
    host.setAttribute('role', 'grid');
    const root = host.attachShadow({mode: 'open'});
    const row = document.createElement('div');
    row.setAttribute('role', 'row');
    row.tabIndex = 0;
    const header = document.createElement('div');
    header.setAttribute('role', 'rowheader');
    row.append(header);
    root.append(row);
    document.body.append(host);
    try {
      render(
        <Text type="body" maxLines={1}>
          In a shadow row of a light grid, wider than the space it has
        </Text>,
        {container: header},
      );
      render(
        <Text type="body" maxLines={1}>
          Next to the grid, wider than the space it has
        </Text>,
      );
      await waitFor(() =>
        expect(
          textElement('Next to the grid, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(header.firstElementChild).not.toHaveAttribute('tabindex');
    } finally {
      host.remove();
      restore();
    }
  });

  it('takes no stop when it holds a link inside a shadow root', async () => {
    const restore = withOverflow();
    const attachLink = (host: HTMLSpanElement | null) => {
      if (host != null && host.shadowRoot == null) {
        host.attachShadow({mode: 'open'}).append(
          Object.assign(document.createElement('a'), {
            href: '/docs',
            textContent: 'docs',
          }),
        );
      }
    };
    try {
      render(
        <>
          <Text type="body" maxLines={1}>
            Holds a link in a shadow root, wider than the space it has{' '}
            <span ref={attachLink} />
          </Text>
          <Text type="body" maxLines={1}>
            Beside it, wider than the space it has
          </Text>
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('Beside it, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      expect(
        screen.getByText(/Holds a link in a shadow root/, {
          ignore: '[role="tooltip"], [role="tooltip"] *',
        }),
      ).not.toHaveAttribute('tabindex');
    } finally {
      restore();
    }
  });

  it('becomes a tab stop when the content hiding it is revealed', async () => {
    const restore = withOverflow();
    // jsdom has no popover API; record which tooltips open.
    const shown: HTMLElement[] = [];
    const proto = HTMLElement.prototype as {showPopover?: unknown};
    const originalShowPopover = proto.showPopover;
    proto.showPopover = function (this: HTMLElement) {
      shown.push(this);
    };
    try {
      const {container} = render(
        <>
          <div data-testid="scrim" inert>
            <div aria-hidden="true" data-testid="panel">
              <Text type="body" maxLines={1}>
                Revealed later, wider than the space it has
              </Text>
            </div>
          </div>
          <Text type="body" maxLines={1}>
            Measured beside it, wider than the space it has
          </Text>
        </>,
      );
      await waitFor(() =>
        expect(
          textElement('Measured beside it, wider than the space it has'),
        ).toHaveAttribute('tabindex', '0'),
      );
      const text = textElement('Revealed later, wider than the space it has');
      expect(text).not.toHaveAttribute('tabindex');
      const scrim = container.querySelector('[data-testid="scrim"]')!;
      const panel = container.querySelector('[data-testid="panel"]')!;
      act(() => scrim.removeAttribute('inert'));
      await waitFor(() => expect(text).not.toHaveAttribute('tabindex'));
      act(() => panel.removeAttribute('aria-hidden'));
      await waitFor(() => expect(text).toHaveAttribute('tabindex', '0'));
      // Its tooltip opens on keyboard focus, like any other stop.
      const realMatches = text.matches.bind(text);
      vi.spyOn(text, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? true : realMatches(selector),
      );
      fireEvent.keyDown(document, {key: 'Tab'});
      act(() => text.focus());
      await waitFor(() =>
        expect(shown.map(popover => popover.textContent)).toContain(
          'Revealed later, wider than the space it has',
        ),
      );
    } finally {
      proto.showPopover = originalShowPopover;
      restore();
    }
  });

  it("keeps a caller's tabIndex passed after the text is truncated", async () => {
    const restore = withOverflow();
    try {
      const text = 'A label far wider than the space it has been given';
      const {rerender} = render(
        <Text type="body" maxLines={1}>
          {text}
        </Text>,
      );
      await waitFor(() =>
        expect(textElement(text)).toHaveAttribute('tabindex', '0'),
      );
      rerender(
        <Text type="body" maxLines={1} tabIndex={-1}>
          {text}
        </Text>,
      );
      expect(textElement(text)).toHaveAttribute('tabindex', '-1');
    } finally {
      restore();
    }
  });

  it('leaves the native title to the tooltip it already renders', () => {
    const restore = withOverflow();
    try {
      render(
        <Text type="body" maxLines={1}>
          A label far wider than the space it has been given
        </Text>,
      );
      expect(
        textElement('A label far wider than the space it has been given'),
      ).not.toHaveAttribute('title');
    } finally {
      restore();
    }
  });
});

// With hasTruncateTooltip={false} nothing reads the measured overflow, so a
// long table of truncated cells must not pay a layout read per cell.
function countScrollWidthReads(run: () => void): number {
  const proto = window.HTMLElement.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
  let reads = 0;
  Object.defineProperty(proto, 'scrollWidth', {
    configurable: true,
    get() {
      reads += 1;
      return 0;
    },
  });
  try {
    run();
  } finally {
    if (original) {
      Object.defineProperty(proto, 'scrollWidth', original);
    } else {
      delete (proto as {scrollWidth?: number}).scrollWidth;
    }
  }
  return reads;
}

describe('Text maxLines without a truncation tooltip', () => {
  it('takes no truncation measurement when hasTruncateTooltip is false', () => {
    const reads = countScrollWidthReads(() => {
      render(
        <>
          {Array.from({length: 20}, (_, index) => (
            <Text
              type="body"
              maxLines={1}
              hasTruncateTooltip={false}
              key={index}>
              Cell {index} with text far wider than its column
            </Text>
          ))}
        </>,
      );
    });
    expect(reads).toBe(0);
  });

  it('still measures when the tooltip is enabled', () => {
    const reads = countScrollWidthReads(() => {
      render(
        <Text type="body" maxLines={1}>
          Text far wider than its column
        </Text>,
      );
    });
    expect(reads).toBeGreaterThan(0);
  });
});

describe('Text keeps its children mounted when maxLines changes', () => {
  it('keeps the same child elements, focus, and input values across a clamp toggle', () => {
    const {rerender} = render(
      <Text maxLines={2} hasTruncateTooltip={false}>
        Lead text <input aria-label="Note" defaultValue="" />
      </Text>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Note',
    });
    input.value = 'typed';
    input.focus();

    rerender(
      <Text maxLines={0} hasTruncateTooltip={false}>
        Lead text <input aria-label="Note" defaultValue="" />
      </Text>,
    );
    const after = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Note',
    });
    expect(after).toBe(input);
    expect(after.value).toBe('typed');
    expect(document.activeElement).toBe(after);

    rerender(
      <Text maxLines={2} hasTruncateTooltip={false}>
        Lead text <input aria-label="Note" defaultValue="" />
      </Text>,
    );
    expect(screen.getByRole('textbox', {name: 'Note'})).toBe(input);
  });
});

// A page of truncated text mounted one closed tooltip layer per element at
// load. The tooltip now mounts on the first hover, tap or focus, and that
// interaction opens it as it would once mounted.
/**
 * The marker a mounted tooltip leaves beside its text. A truncated Text's
 * tooltip adds no description, and its layer mounts at its first show, so
 * before a show the marker is the only sign that the tooltip mounted.
 */
function tooltipMarkerIn(container: HTMLElement): Element | null {
  return container.querySelector('template');
}

describe('the truncation tooltip mounts on the first interaction', () => {
  const LABEL = 'A label far wider than the space it has been given';

  function withOverflowAndPopover() {
    const proto = window.HTMLElement.prototype;
    const original = {
      scrollWidth: Object.getOwnPropertyDescriptor(proto, 'scrollWidth'),
      offsetWidth: Object.getOwnPropertyDescriptor(proto, 'offsetWidth'),
      showPopover: proto.showPopover,
      hidePopover: proto.hidePopover,
    };
    Object.defineProperty(proto, 'scrollWidth', {
      configurable: true,
      get: () => 400,
    });
    Object.defineProperty(proto, 'offsetWidth', {
      configurable: true,
      get: () => 100,
    });
    const showPopover = vi.fn();
    const hidePopover = vi.fn();
    proto.showPopover = showPopover;
    proto.hidePopover = hidePopover;
    return {
      showPopover,
      hidePopover,
      restore: () => {
        if (original.scrollWidth) {
          Object.defineProperty(proto, 'scrollWidth', original.scrollWidth);
        }
        if (original.offsetWidth) {
          Object.defineProperty(proto, 'offsetWidth', original.offsetWidth);
        }
        proto.showPopover = original.showPopover;
        proto.hidePopover = original.hidePopover;
      },
    };
  }

  describe('where the text measures on interest', () => {
    // Sets the text's own box, which wins over any prototype geometry.
    function setWidths(element: HTMLElement, scrollWidth: number) {
      Object.defineProperty(element, 'scrollWidth', {
        configurable: true,
        get: () => scrollWidth,
      });
      Object.defineProperty(element, 'offsetWidth', {
        configurable: true,
        get: () => 100,
      });
    }

    it('takes no truncation measurement when it mounts', () => {
      const reads = countScrollWidthReads(() => {
        render(
          <TextMeasureOnInterestContext value={true}>
            {Array.from({length: 20}, (_, index) => (
              <Text type="body" maxLines={1} key={index}>
                Cell {index} with text far wider than its column
              </Text>
            ))}
          </TextMeasureOnInterestContext>,
        );
      });
      expect(reads).toBe(0);
    });

    it('measures on the first hover and opens the tooltip of truncated text', async () => {
      const {showPopover, restore} = withOverflowAndPopover();
      try {
        render(
          <TextMeasureOnInterestContext value={true}>
            <Text type="body" maxLines={1}>
              {LABEL}
            </Text>
          </TextMeasureOnInterestContext>,
        );
        const text = screen.getByText(LABEL);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
        // Its text is the element's own: no description, read once.
        expect(text).not.toHaveAttribute('aria-describedby');
        expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
          LABEL,
        );
      } finally {
        restore();
      }
    });

    it('mounts no tooltip when the hovered text fits', async () => {
      render(
        <TextMeasureOnInterestContext value={true}>
          <Text type="body" maxLines={1}>
            {LABEL}
          </Text>
        </TextMeasureOnInterestContext>,
      );
      const text = screen.getByText(LABEL);
      setWidths(text, 80);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      // No tooltip mounted for this text: it describes nothing.
      expect(text).not.toHaveAttribute('aria-describedby');
    });

    it('measures again when the content changes after a hover, so an open tooltip follows the text', async () => {
      const {showPopover, restore} = withOverflowAndPopover();
      try {
        function Changing({label}: {label: string}) {
          return (
            <TextMeasureOnInterestContext value={true}>
              <Text type="body" maxLines={1}>
                {label}
              </Text>
            </TextMeasureOnInterestContext>
          );
        }
        const {rerender} = render(<Changing label={LABEL} />);
        const text = screen.getByText(LABEL);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
        const next = `${LABEL}, changed`;
        rerender(<Changing label={next} />);
        await waitFor(() => {
          expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
            next,
          );
        });
      } finally {
        restore();
      }
    });

    it('opens the tooltip again when a resize cuts off text that a hover found fitting after it was open', async () => {
      const {showPopover, restore} = withOverflowAndPopover();
      try {
        render(
          <TextMeasureOnInterestContext value={true}>
            <Text type="body" maxLines={1}>
              {LABEL}
            </Text>
          </TextMeasureOnInterestContext>,
        );
        const text = screen.getByText(LABEL);
        setWidths(text, 400);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
        fireEvent.pointerLeave(text, {pointerType: 'mouse'});
        fireEvent.mouseLeave(text);
        // The column widens: a hover finds the text fitting.
        setWidths(text, 80);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(() => {
          expect(text).not.toHaveAttribute('aria-describedby');
        });
        fireEvent.pointerLeave(text, {pointerType: 'mouse'});
        fireEvent.mouseLeave(text);
        // The column narrows again: the next hover opens the tooltip. In a
        // browser the hover's mouseenter fires before the tooltip mounts
        // again, so the tooltip must read the hover itself.
        showPopover.mockClear();
        setWidths(text, 400);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
      } finally {
        restore();
      }
    });

    it('opens the tooltip on the next hover when text that changed to fit is cut off by a resize', async () => {
      const {showPopover, restore} = withOverflowAndPopover();
      try {
        function Changing({label}: {label: string}) {
          return (
            <TextMeasureOnInterestContext value={true}>
              <Text type="body" maxLines={1}>
                {label}
              </Text>
            </TextMeasureOnInterestContext>
          );
        }
        const {rerender} = render(<Changing label={LABEL} />);
        const text = screen.getByText(LABEL);
        setWidths(text, 400);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
        fireEvent.pointerLeave(text, {pointerType: 'mouse'});
        fireEvent.mouseLeave(text);
        // The data changes to text that fits; the tooltip goes.
        setWidths(text, 80);
        rerender(<Changing label="Short" />);
        await waitFor(() => {
          expect(text).not.toHaveAttribute('aria-describedby');
        });
        // A column resize cuts it off, with no content change.
        showPopover.mockClear();
        setWidths(text, 400);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
      } finally {
        restore();
      }
    });

    it('adds no tab stop to text that measures only on interest, even after a hover finds it cut', async () => {
      const {showPopover, restore} = withOverflowAndPopover();
      try {
        render(
          <TextMeasureOnInterestContext value={true}>
            <Text type="body" maxLines={1}>
              {LABEL}
            </Text>
          </TextMeasureOnInterestContext>,
        );
        const text = screen.getByText(LABEL);
        setWidths(text, 400);
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
        // A keyboard user never makes it measure, so the pointer must not
        // add stops a keyboard user never gets.
        expect(text).not.toHaveAttribute('tabindex');
      } finally {
        restore();
      }
    });

    it('measures again at each hover, so text that stops fitting shows its tooltip', async () => {
      render(
        <TextMeasureOnInterestContext value={true}>
          <Text type="body" maxLines={1}>
            {LABEL}
          </Text>
        </TextMeasureOnInterestContext>,
      );
      const text = screen.getByText(LABEL);
      setWidths(text, 80);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      fireEvent.pointerLeave(text, {pointerType: 'mouse'});
      expect(text).not.toHaveAttribute('aria-describedby');
      const {showPopover, restore} = withOverflowAndPopover();
      setWidths(text, 400);
      try {
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        await waitFor(
          () => {
            expect(showPopover).toHaveBeenCalled();
          },
          {timeout: 3000},
        );
      } finally {
        restore();
      }
    });
  });

  it('mounts no tooltip layer and no description before any interaction', async () => {
    const {restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      // Let a lazily loaded tooltip settle, if one were mounting.
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
      expect(screen.getByText(LABEL)).not.toHaveAttribute('aria-describedby');
    } finally {
      restore();
    }
  });

  it('mounts the tooltip on the first hover and opens it after the hover delay', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(screen.queryByRole('tooltip', {hidden: true})).not.toBeNull();
        },
        {timeout: 3000},
      );
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
      // Its text is the element's own: no description, read once.
      expect(text).not.toHaveAttribute('aria-describedby');
    } finally {
      restore();
    }
  });

  it('adds no description after a hover and then a keyboard focus', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const user = userEvent.setup();
      render(
        <Text type="body" maxLines={1}>
          <a href="#details">{LABEL}</a>
        </Text>,
      );
      const link = screen.getByRole('link', {name: LABEL});
      const text = link.parentElement as HTMLElement;
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
      expect(text).not.toHaveAttribute('aria-describedby');
      expect(link).not.toHaveAttribute('aria-describedby');
      fireEvent.pointerLeave(text, {pointerType: 'mouse'});
      // Tab focus matches :focus-visible in a browser; jsdom does not model it
      // for a tab.
      const realMatches = link.matches.bind(link);
      vi.spyOn(link, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? true : realMatches(selector),
      );
      await user.tab();
      expect(link).toHaveFocus();
      // The mounted tooltip still adds nothing to read.
      expect(text).not.toHaveAttribute('aria-describedby');
      expect(link).not.toHaveAttribute('aria-describedby');
      expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
        LABEL,
      );
    } finally {
      restore();
    }
  });

  it('opens on the first hover after the hover delay, not later', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      // Truncation is measured and the Tooltip module loads.
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
      });
      vi.useFakeTimers();
      const text = screen.getByText(LABEL);
      act(() => {
        fireEvent.pointerEnter(text, {pointerType: 'mouse'});
        fireEvent.pointerMove(text, {pointerType: 'mouse'});
        fireEvent.mouseEnter(text);
      });
      act(() => {
        vi.advanceTimersByTime(199);
      });
      expect(showPopover).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(showPopover).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      restore();
    }
  });

  it('opens no tooltip when the pointer leaves before the hover delay ends', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const {container} = render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      // A browser follows a mouse's pointerleave with mouseleave.
      fireEvent.pointerLeave(text, {pointerType: 'mouse'});
      fireEvent.mouseLeave(text);
      await waitFor(
        () => {
          expect(tooltipMarkerIn(container)).not.toBeNull();
        },
        {timeout: 3000},
      );
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(showPopover).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  // A finger's arrival is not yet a tap: only the tap's click mounts the
  // tooltip, and the touch trigger answers it, arming the outside dismissal.
  function tap(element: Element) {
    fireEvent.pointerDown(element, {pointerType: 'touch'});
    fireEvent.pointerUp(element, {pointerType: 'touch'});
    fireEvent.click(element);
  }

  it('opens on the tap that mounts it, and a tap outside closes it', async () => {
    const {showPopover, hidePopover, restore} = withOverflowAndPopover();
    try {
      render(
        <>
          <Text type="body" maxLines={1}>
            {LABEL}
          </Text>
          <button type="button">Elsewhere</button>
        </>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'touch'});
      tap(text);
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
      tap(screen.getByRole('button', {name: 'Elsewhere'}));
      await waitFor(
        () => {
          expect(hidePopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  // Focus inside the clamped text mounts the tooltip. Whether it then opens
  // is Tooltip's own focus rule: focus on a descendant of a trigger that is
  // not itself focusable does not open it.
  it('mounts on keyboard focus inside the clamped text', async () => {
    const {restore} = withOverflowAndPopover();
    try {
      const user = userEvent.setup();
      const {container} = render(
        <Text type="body" maxLines={1}>
          <a href="#details">{LABEL}</a>
        </Text>,
      );
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
      // Tab focus matches :focus-visible in a browser; jsdom does not model it
      // for a tab.
      const link = screen.getByRole('link', {name: LABEL});
      const realMatches = link.matches.bind(link);
      vi.spyOn(link, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? true : realMatches(selector),
      );
      await user.tab();
      expect(link).toHaveFocus();
      await waitFor(
        () => {
          expect(tooltipMarkerIn(container)).not.toBeNull();
        },
        {timeout: 3000},
      );
      // The focused text is announced once: the tooltip adds no description.
      expect(link).not.toHaveAttribute('aria-describedby');
      expect(link.parentElement).not.toHaveAttribute('aria-describedby');
    } finally {
      restore();
    }
  });

  // Chrome on Android focuses a focusable element between a press and its
  // click. That focus is not :focus-visible, so it must not take the tap.
  it.each([
    [
      'opens on the first tap on a button inside truncated text, though the tap focuses it first',
      <button key="edit" type="button">
        Edit
      </button>,
      'button',
      'Edit',
      false,
      true,
    ],
    // A tapped text field matches :focus-visible, unlike a tapped button.
    [
      'opens nothing on a tap on a text field inside truncated text; the tap only focuses it',
      <input key="note" aria-label="Note" />,
      'textbox',
      'Note',
      true,
      false,
    ],
  ] as const)('%s', async (_name, child, role, name, isFocusVisible, opens) => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL} {child}
        </Text>,
      );
      // Let the Tooltip module load, as it does once text is truncated.
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      const target = screen.getByRole(role, {name});
      const realMatches = target.matches.bind(target);
      vi.spyOn(target, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? isFocusVisible : realMatches(selector),
      );
      fireEvent.pointerDown(target, {pointerType: 'touch'});
      fireEvent.pointerUp(target, {pointerType: 'touch'});
      act(() => target.focus());
      fireEvent.click(target);
      if (opens) {
        await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
          timeout: 3000,
        });
      } else {
        await act(async () => {
          await new Promise(resolve => setTimeout(resolve, 1000));
        });
        expect(showPopover).not.toHaveBeenCalled();
        expect(target).toHaveFocus();
      }
    } finally {
      restore();
    }
  });

  it('with the tooltip mounted, a tap on a text field opens nothing and focuses it; a tap on the text still toggles', async () => {
    const {showPopover, hidePopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          <span>{LABEL}</span> <input aria-label="Note" />
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'touch'});
      tap(text);
      await waitFor(() => expect(showPopover).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      tap(text);
      await waitFor(() => expect(hidePopover).toHaveBeenCalled(), {
        timeout: 3000,
      });

      const field = screen.getByRole('textbox', {name: 'Note'});
      fireEvent.pointerDown(field, {pointerType: 'touch'});
      fireEvent.pointerUp(field, {pointerType: 'touch'});
      act(() => field.focus());
      fireEvent.click(field);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 500));
      });
      expect(showPopover).toHaveBeenCalledTimes(1);
      expect(field).toHaveFocus();

      tap(text);
      await waitFor(() => expect(showPopover).toHaveBeenCalledTimes(2), {
        timeout: 3000,
      });
    } finally {
      restore();
    }
  });

  it('mounts on a keyboard Tab to a text field inside the clamped text, and opens nothing', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const user = userEvent.setup();
      const {container} = render(
        <Text type="body" maxLines={1}>
          {LABEL} <input aria-label="Note" />
        </Text>,
      );
      const field = screen.getByRole('textbox', {name: 'Note'});
      // A field matches :focus-visible on any focus; jsdom does not model it.
      const realMatches = field.matches.bind(field);
      vi.spyOn(field, 'matches').mockImplementation((selector: string) =>
        selector === ':focus-visible' ? true : realMatches(selector),
      );
      await user.tab();
      expect(field).toHaveFocus();
      await waitFor(
        () => {
          expect(tooltipMarkerIn(container)).not.toBeNull();
        },
        {timeout: 3000},
      );
      expect(showPopover).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it('opens nothing for a click that follows a scroll with no press of its own', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerDown(text, {pointerType: 'touch'});
      fireEvent.pointerCancel(text, {pointerType: 'touch'});
      fireEvent.click(text);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(showPopover).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it("still mounts on a tap when the caller's handlers prevent the default", async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text
          type="body"
          maxLines={1}
          onPointerDown={event => event.preventDefault()}
          onClick={event => event.preventDefault()}>
          {LABEL}
        </Text>,
      );
      tap(screen.getByText(LABEL));
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  it('opens for a mouse that leaves and comes back before the tooltip mounts', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      // A browser follows each pointer event of a mouse with its mouse event.
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      fireEvent.pointerMove(text);
      fireEvent.pointerLeave(text, {pointerType: 'mouse'});
      fireEvent.mouseLeave(text);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      fireEvent.pointerMove(text);
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  it('mounts no tooltip for a mouse that arrives without a move, and opens on its first move', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      // The text appeared under a still mouse: the browser sends the arrival
      // and no move.
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      // A finger that moves over the text is not a hover.
      fireEvent.pointerMove(text, {pointerType: 'touch'});
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 600));
      });
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
      expect(showPopover).not.toHaveBeenCalled();

      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  it('a mouse press before the first move ends the hover: the move that follows mounts no tooltip', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      fireEvent.pointerDown(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await new Promise(resolve => setTimeout(resolve, 1500));
      expect(showPopover).not.toHaveBeenCalled();
      expect(text).not.toHaveAttribute('aria-describedby');
    } finally {
      restore();
    }
  });

  it('a mouse press ends the hover only until the pointer leaves', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      // A browser follows each pointer event of a mouse with its mouse event.
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      fireEvent.pointerDown(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      fireEvent.pointerLeave(text, {pointerType: 'mouse'});
      fireEvent.mouseLeave(text);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.mouseEnter(text);
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  it('opens nothing after a mouse press made while the tooltip loads', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const {container} = render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      fireEvent.pointerDown(text, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(tooltipMarkerIn(container)).not.toBeNull();
        },
        {timeout: 3000},
      );
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(showPopover).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it('runs a caller\u2019s onPointerEnter and onPointerMove, and mounts the tooltip on the first move', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const onPointerEnter = vi.fn();
      const onPointerMove = vi.fn();
      render(
        <Text
          type="body"
          maxLines={1}
          onPointerEnter={onPointerEnter}
          onPointerMove={onPointerMove}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      expect(onPointerEnter).toHaveBeenCalledTimes(1);
      expect(onPointerMove).toHaveBeenCalledTimes(1);
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
    } finally {
      restore();
    }
  });

  it('a mouse press made while the tooltip first loads ends the hover: a later move opens nothing', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      // A fresh module graph, so the Tooltip module has not loaded yet.
      vi.resetModules();
      const {Text: FirstText} = await import('./Text');
      const {container} = render(
        <FirstText type="body" maxLines={1}>
          {LABEL}
        </FirstText>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      fireEvent.pointerDown(text, {pointerType: 'mouse'});
      fireEvent.pointerMove(text, {pointerType: 'mouse'});
      expect(tooltipMarkerIn(container)).toBeNull();
      await waitFor(
        () => {
          expect(tooltipMarkerIn(container)).not.toBeNull();
        },
        {timeout: 3000},
      );
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(showPopover).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it('mounts nothing for a touch that becomes a scroll', async () => {
    const {restore} = withOverflowAndPopover();
    try {
      render(
        <Text type="body" maxLines={1}>
          {LABEL}
        </Text>,
      );
      const text = screen.getByText(LABEL);
      fireEvent.pointerEnter(text, {pointerType: 'touch'});
      fireEvent.pointerDown(text, {pointerType: 'touch'});
      fireEvent.pointerCancel(text, {pointerType: 'touch'});
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    } finally {
      restore();
    }
  });
});
