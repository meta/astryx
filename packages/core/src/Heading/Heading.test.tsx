// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Heading.test.tsx
 * Tests for Heading component
 */

import * as stylex from '@stylexjs/stylex';
import {typeScaleVars} from '../theme/tokens.stylex';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, it, expect, vi} from 'vitest';
import {Heading} from './Heading';
// Loaded up front, so the truncation tooltip's lazy import resolves at once.
import '../Tooltip/Tooltip';

const headingStyles = stylex.create({
  // Overrides a property Heading's own level styles set, so the consumer
  // value survives only when xstyle merges after them.
  consumer: {fontSize: typeScaleVars['--text-heading-1-size']},
});

declare module './index' {
  interface HeadingTypeMap {
    hero: true;
  }
}

describe('Heading', () => {
  describe('rendering', () => {
    it('renders children correctly', () => {
      render(<Heading level={1}>Page Title</Heading>);
      expect(screen.getByText('Page Title')).toBeInTheDocument();
    });

    it('keeps a forwarded ref attached across rerenders', () => {
      const ref = vi.fn();
      const {rerender} = render(
        <Heading ref={ref} level={1}>
          Before
        </Heading>,
      );

      const element = screen.getByText('Before');
      expect(ref).toHaveBeenLastCalledWith(element);
      ref.mockClear();

      rerender(
        <Heading ref={ref} level={1}>
          After
        </Heading>,
      );

      expect(ref).not.toHaveBeenCalled();
      expect(screen.getByText('After')).toBe(element);
    });

    it('renders h1 for level 1', () => {
      render(<Heading level={1}>H1</Heading>);
      const element = screen.getByText('H1');
      expect(element.tagName).toBe('H1');
    });

    it('renders h2 for level 2', () => {
      render(<Heading level={2}>H2</Heading>);
      const element = screen.getByText('H2');
      expect(element.tagName).toBe('H2');
    });

    it('renders h3 for level 3', () => {
      render(<Heading level={3}>H3</Heading>);
      const element = screen.getByText('H3');
      expect(element.tagName).toBe('H3');
    });

    it('renders h4 for level 4', () => {
      render(<Heading level={4}>H4</Heading>);
      const element = screen.getByText('H4');
      expect(element.tagName).toBe('H4');
    });

    it('renders h5 for level 5', () => {
      render(<Heading level={5}>H5</Heading>);
      const element = screen.getByText('H5');
      expect(element.tagName).toBe('H5');
    });

    it('renders h6 for level 6', () => {
      render(<Heading level={6}>H6</Heading>);
      const element = screen.getByText('H6');
      expect(element.tagName).toBe('H6');
    });
  });

  describe('props', () => {
    it('forwards additional props', () => {
      render(
        <Heading level={1} data-testid="custom-heading">
          Title
        </Heading>,
      );
      expect(screen.getByTestId('custom-heading')).toBeInTheDocument();
    });

    it('supports id', () => {
      render(
        <Heading level={2} id="section-title">
          Section
        </Heading>,
      );
      const element = screen.getByText('Section');
      expect(element).toHaveAttribute('id', 'section-title');
    });

    it('accepts color prop', () => {
      render(
        <Heading level={1} color="secondary">
          Secondary heading
        </Heading>,
      );
      expect(screen.getByText('Secondary heading')).toBeInTheDocument();
    });

    it('accepts display prop', () => {
      render(
        <Heading level={1} display="inline">
          Inline heading
        </Heading>,
      );
      expect(screen.getByText('Inline heading')).toBeInTheDocument();
    });

    it('accepts hasStrikethrough prop', () => {
      render(
        <Heading level={1} hasStrikethrough>
          Strikethrough heading
        </Heading>,
      );
      expect(screen.getByText('Strikethrough heading')).toBeInTheDocument();
    });

    it('accepts hasCapsize prop', () => {
      render(
        <Heading level={1} hasCapsize>
          Capsize heading
        </Heading>,
      );
      expect(screen.getByText('Capsize heading')).toBeInTheDocument();
    });

    it('accepts textWrap prop', () => {
      render(
        <Heading level={1} textWrap="balance">
          Balanced heading
        </Heading>,
      );
      expect(screen.getByText('Balanced heading')).toBeInTheDocument();
    });

    it('accepts maxLines prop', () => {
      render(
        <Heading level={1} maxLines={1}>
          Very long heading that should be truncated
        </Heading>,
      );
      expect(
        screen.getByText('Very long heading that should be truncated'),
      ).toBeInTheDocument();
    });

    it('accepts wordBreak prop', () => {
      render(
        <Heading level={1} maxLines={1} wordBreak="break-word">
          Heading with word break
        </Heading>,
      );
      expect(screen.getByText('Heading with word break')).toBeInTheDocument();
    });

    it('accepts hasTruncateTooltip=false to disable tooltip', () => {
      render(
        <Heading level={1} maxLines={1} hasTruncateTooltip={false}>
          No tooltip
        </Heading>,
      );
      expect(screen.getByText('No tooltip')).toBeInTheDocument();
    });

    it('accepts accessibilityLevel prop', () => {
      render(
        <Heading level={2} accessibilityLevel={3}>
          Sidebar Section
        </Heading>,
      );
      const element = screen.getByText('Sidebar Section');
      expect(element).toHaveAttribute('aria-level', '3');
      expect(element.tagName).toBe('H2');
    });

    it('accepts type prop for display variants', () => {
      render(
        <Heading level={1} type="display-1">
          Hero Title
        </Heading>,
      );
      const element = screen.getByText('Hero Title');
      expect(element.tagName).toBe('H1');
    });

    it('renders correct heading element with display type', () => {
      render(
        <Heading level={2} type="display-2">
          Revenue
        </Heading>,
      );
      const element = screen.getByText('Revenue');
      expect(element.tagName).toBe('H2');
    });

    it('reflects a display type as a data attribute', () => {
      render(
        <Heading level={1} type="display-1">
          Display Heading
        </Heading>,
      );
      const element = screen.getByText('Display Heading');
      expect(element).toHaveAttribute('data-type', 'display-1');
    });

    it('reflects a theme-augmented visual type and keeps the level baseline', () => {
      const baseline = render(<Heading level={2}>Baseline</Heading>);
      const baselineClasses = screen
        .getByText('Baseline')
        .className.split(/\s+/)
        .filter(Boolean);
      baseline.unmount();

      render(
        <Heading level={2} type="hero">
          Custom visual role
        </Heading>,
      );
      const element = screen.getByText('Custom visual role');

      expect(element).toHaveAttribute('data-type', 'hero');
      for (const className of baselineClasses) {
        expect(element.className).toContain(className);
      }
    });

    it('reflects an explicit weight for theme-layer precedence', () => {
      render(
        <Heading level={2} type="hero" weight="bold">
          Bold custom visual role
        </Heading>,
      );
      const element = screen.getByText('Bold custom visual role');

      expect(element).toHaveAttribute('data-weight', 'bold');
      expect(element.tagName).toBe('H2');
    });
  });

  it('renders astryx-* classes and data attributes for theme targeting', () => {
    render(
      <Heading level={2} color="secondary">
        Themed Heading
      </Heading>,
    );
    const element = screen.getByText('Themed Heading');
    expect(element.className).toContain('astryx-heading');
    expect(element).toHaveAttribute('data-level', '2');
    expect(element).toHaveAttribute('data-color', 'secondary');
  });

  it('does not reflect an omitted visual type', () => {
    render(<Heading level={1}>No Variant</Heading>);
    const element = screen.getByText('No Variant');
    expect(element).not.toHaveAttribute('data-type', 'default');
    expect(element).not.toHaveAttribute('data-type', 'editorial');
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

// jsdom does not resolve var(); the browser spec checks the resolved value.
// Untruncated text reads the private container override, else break-word.
const DEFAULT_WRAP = 'var(--_astryx-text-overflow-wrap,break-word)';
const wrapOf = (element: Element) =>
  getComputedStyle(element).overflowWrap.replace(/\s/g, '');

// Heading FR3 (spec:AST-020 FR1, WCAG 2.2 1.4.10): a token longer than its
// line wraps in a heading that is not truncated; truncation is unchanged.
describe('Heading long unbroken tokens', () => {
  const token =
    'https://example.com/aVeryLongUnbrokenTokenThatIsWiderThan320px';

  it('wraps them when the heading is not truncated', () => {
    render(<Heading level={1}>{token}</Heading>);
    expect(wrapOf(screen.getByText(token))).toBe(DEFAULT_WRAP);
  });

  it('keeps single-line truncation on one line by default', () => {
    render(
      <Heading level={1} maxLines={1}>
        {token}
      </Heading>,
    );
    const style = getComputedStyle(screen.getByText(token));
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.textOverflow).toBe('ellipsis');
    expect(style.wordBreak).toBe('normal');
    expect(style.overflowWrap).toBe('break-word');
  });

  it('breaks between words when a caller allows the line to wrap', () => {
    const sentence =
      'Understanding accessibility requirements for design systems';
    render(
      <Heading level={1} maxLines={1} style={{whiteSpace: 'normal'}}>
        {sentence}
      </Heading>,
    );
    const style = getComputedStyle(screen.getByText(sentence));
    expect(style.whiteSpace).toBe('normal');
    expect(style.wordBreak).toBe('normal');
    expect(style.overflowWrap).toBe('break-word');
  });

  it('splits inside words when a caller passes wordBreak="break-all"', () => {
    render(
      <Heading level={1} maxLines={1} wordBreak="break-all">
        {token}
      </Heading>,
    );
    expect(getComputedStyle(screen.getByText(token)).wordBreak).toBe(
      'break-all',
    );
  });
});

describe('Heading maxLines without a truncation tooltip', () => {
  it('takes no truncation measurement when hasTruncateTooltip is false', () => {
    const reads = countScrollWidthReads(() => {
      render(
        <>
          {Array.from({length: 20}, (_, index) => (
            <Heading
              level={3}
              maxLines={1}
              hasTruncateTooltip={false}
              key={index}>
              Cell {index} with text far wider than its column
            </Heading>
          ))}
        </>,
      );
    });
    expect(reads).toBe(0);
  });

  it('still measures when the tooltip is enabled', () => {
    const reads = countScrollWidthReads(() => {
      render(
        <Heading level={3} maxLines={1}>
          Text far wider than its column
        </Heading>,
      );
    });
    expect(reads).toBeGreaterThan(0);
  });
});

function restoreProperty(
  proto: HTMLElement,
  name: 'scrollWidth' | 'offsetWidth',
  descriptor: PropertyDescriptor | undefined,
) {
  if (descriptor) {
    Object.defineProperty(proto, name, descriptor);
  } else {
    Reflect.deleteProperty(proto, name);
  }
}

describe('Heading outline, passthrough, and styling-input precedence', () => {
  it('adds no aria-level when accessibilityLevel equals level', () => {
    render(
      <Heading level={3} accessibilityLevel={3}>
        Matching outline
      </Heading>,
    );
    const element = screen.getByRole('heading', {name: 'Matching outline'});
    expect(element.tagName).toBe('H3');
    expect(element).not.toHaveAttribute('aria-level');
  });

  it('lets a caller aria-level win over the derived one', () => {
    render(
      <Heading level={2} accessibilityLevel={3} aria-level={4}>
        Caller outline
      </Heading>,
    );
    expect(
      screen.getByRole('heading', {name: 'Caller outline'}),
    ).toHaveAttribute('aria-level', '4');
  });

  it('merges className and xstyle after its own styles', () => {
    render(
      <Heading
        level={2}
        className="consumer-heading"
        xstyle={headingStyles.consumer}>
        Styled heading
      </Heading>,
    );
    const consumerClasses = (
      stylex.props(headingStyles.consumer).className ?? ''
    )
      .split(' ')
      .filter(Boolean);
    expect(consumerClasses.length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', {name: 'Styled heading'})).toHaveClass(
      'astryx-heading',
      'consumer-heading',
      ...consumerClasses,
    );
  });

  it('applies the line clamp after the caller style and keeps the rest of it', () => {
    render(
      <Heading
        level={2}
        maxLines={3}
        style={{WebkitLineClamp: 5, opacity: 0.5}}>
        Clamped heading
      </Heading>,
    );
    const element = screen.getByRole('heading', {name: 'Clamped heading'});
    expect(element.style.webkitLineClamp).toBe('3');
    expect(element.style.opacity).toBe('0.5');
  });

  it('keeps the full text in the heading and adds no native title when truncated', async () => {
    const proto = HTMLElement.prototype;
    const scrollWidth = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
    const offsetWidth = Object.getOwnPropertyDescriptor(proto, 'offsetWidth');
    Object.defineProperty(proto, 'scrollWidth', {
      configurable: true,
      get: () => 500,
    });
    Object.defineProperty(proto, 'offsetWidth', {
      configurable: true,
      get: () => 100,
    });
    try {
      render(
        <Heading level={2} maxLines={1}>
          A heading far wider than its column
        </Heading>,
      );
      await act(async () => {});
      const element = screen.getByRole('heading', {
        name: 'A heading far wider than its column',
      });
      expect(element).not.toHaveAttribute('title');
    } finally {
      restoreProperty(proto, 'scrollWidth', scrollWidth);
      restoreProperty(proto, 'offsetWidth', offsetWidth);
    }
  });
});

// A truncated Heading mounts its tooltip on the first interaction, as Text does.
describe('the truncation tooltip mounts on the first interaction', () => {
  const TITLE = 'A heading far wider than the space it has been given';

  function withOverflowAndPopover() {
    const proto = window.HTMLElement.prototype;
    const original = {
      scrollWidth: Object.getOwnPropertyDescriptor(proto, 'scrollWidth'),
      offsetWidth: Object.getOwnPropertyDescriptor(proto, 'offsetWidth'),
      showPopover: proto.showPopover,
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
    proto.showPopover = showPopover;
    return {
      showPopover,
      restore: () => {
        if (original.scrollWidth) {
          Object.defineProperty(proto, 'scrollWidth', original.scrollWidth);
        }
        if (original.offsetWidth) {
          Object.defineProperty(proto, 'offsetWidth', original.offsetWidth);
        }
        proto.showPopover = original.showPopover;
      },
    };
  }

  it('runs a caller\u2019s onPointerEnter and onPointerMove, and mounts the tooltip on the first move', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      const onPointerEnter = vi.fn();
      const onPointerMove = vi.fn();
      render(
        <Heading
          level={2}
          maxLines={1}
          onPointerEnter={onPointerEnter}
          onPointerMove={onPointerMove}>
          {TITLE}
        </Heading>,
      );
      const heading = screen.getByText(TITLE);
      fireEvent.pointerEnter(heading, {pointerType: 'mouse'});
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      // An arrival with no move is not a hover.
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
      fireEvent.pointerMove(heading, {pointerType: 'mouse'});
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

  it('mounts no tooltip layer before any interaction, and one on the first hover', async () => {
    const {showPopover, restore} = withOverflowAndPopover();
    try {
      render(
        <Heading level={2} maxLines={1}>
          {TITLE}
        </Heading>,
      );
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 300));
      });
      expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();

      const heading = screen.getByText(TITLE);
      fireEvent.pointerEnter(heading, {pointerType: 'mouse'});
      fireEvent.pointerMove(heading, {pointerType: 'mouse'});
      await waitFor(
        () => {
          expect(showPopover).toHaveBeenCalled();
        },
        {timeout: 3000},
      );
      // The tooltip's text is the heading's own: no description, read once.
      expect(screen.getByRole('heading', {level: 2})).not.toHaveAttribute(
        'aria-describedby',
      );
    } finally {
      restore();
    }
  });
});

describe('Heading without a valid level', () => {
  it('renders an h2 at the level 2 scale and warns in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // A JavaScript caller or a generated page can omit the required level.
    const props = {children: 'Overview'} as unknown as Parameters<
      typeof Heading
    >[0];
    render(<Heading {...props} />);
    const heading = screen.getByRole('heading', {name: 'Overview'});
    expect(heading.tagName).toBe('H2');
    expect(heading).toHaveAttribute('data-level', '2');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain(
      'Heading: level must be 1, 2, 3, 4, 5 or 6, but it is undefined.',
    );
    warn.mockRestore();
  });

  it('reads a level given as a numeric string, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const props = {level: '3', children: 'Details'} as unknown as Parameters<
      typeof Heading
    >[0];
    render(<Heading {...props} />);
    expect(screen.getByRole('heading', {name: 'Details'}).tagName).toBe('H3');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('but it is "3".');
    warn.mockRestore();
  });

  it('renders an h2 for a bare level, which passes true, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const props = {level: true, children: 'Summary'} as unknown as Parameters<
      typeof Heading
    >[0];
    render(<Heading {...props} />);
    expect(screen.getByRole('heading', {name: 'Summary'}).tagName).toBe('H2');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('but it is true.');
    warn.mockRestore();
  });

  it('does not warn for a valid level', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Heading level={4}>Notes</Heading>);
    expect(screen.getByRole('heading', {name: 'Notes'}).tagName).toBe('H4');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('Heading cut by maxLines keeps the start of a one-script label', () => {
  it.each([
    {label: 'Quarterly planning overview', dir: 'ltr'},
    {label: 'סקירת תכנון רבעונית', dir: 'rtl'},
  ])('"$label" takes dir $dir', ({label, dir}) => {
    render(
      <div dir="rtl">
        <Heading level={2} maxLines={1} hasTruncateTooltip={false}>
          {label}
        </Heading>
      </div>,
    );
    expect(screen.getByRole('heading', {name: label})).toHaveAttribute(
      'dir',
      dir,
    );
  });

  it('keeps the page direction without maxLines', () => {
    render(<Heading level={2}>Uncut heading</Heading>);
    expect(
      screen.getByRole('heading', {name: 'Uncut heading'}),
    ).not.toHaveAttribute('dir');
  });

  it('gives a cut heading with no letter no direction, so a number follows the page', () => {
    render(
      <div dir="rtl">
        <Heading level={2} maxLines={1} hasTruncateTooltip={false}>
          {'\u07C1\u07C2\u07C3'}
        </Heading>
      </div>,
    );
    expect(screen.getByRole('heading')).not.toHaveAttribute('dir');
  });

  it('keeps the cut direction when a wrapper forwards an unset dir', () => {
    render(
      <div dir="rtl">
        <Heading
          level={2}
          maxLines={1}
          dir={undefined}
          hasTruncateTooltip={false}>
          Forwarded heading
        </Heading>
      </div>,
    );
    expect(
      screen.getByRole('heading', {name: 'Forwarded heading'}),
    ).toHaveAttribute('dir', 'ltr');
  });

  it("lets the caller's dir win, with the caller's alignment", () => {
    render(
      <>
        <Heading level={2} maxLines={1} dir="rtl" hasTruncateTooltip={false}>
          Caller heading
        </Heading>
        <Heading level={2} maxLines={1} hasTruncateTooltip={false}>
          Cut heading
        </Heading>
        <Heading level={2} maxLines={1} hasTruncateTooltip={false}>
          <span>Rich heading</span>
        </Heading>
      </>,
    );
    const caller = screen.getByRole('heading', {name: 'Caller heading'});
    expect(caller).toHaveAttribute('dir', 'rtl');
    const rich = screen.getByRole('heading', {name: 'Rich heading'});
    expect(caller.className).toBe(rich.className);
    expect(caller.className).not.toBe(
      screen.getByRole('heading', {name: 'Cut heading'}).className,
    );
  });
});
