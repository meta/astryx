// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file nestedControlPress.test.tsx
 * @input vitest (jsdom), React Testing Library, ClickableCard,
 *   SelectableCard, Item, TreeList, Token, SideNavItem and Thumbnail
 * @output Checks the press rule of every container, for a finger, a pen and
 *   a mouse: a finger's press that starts on a nested control paints no press
 *   on the container, and a mouse's or a pen's turns off the container's
 *   `:active` paint until the press ends; a press on the container's own surface or its
 *   own action leaves it on; a row whose root is a link keeps its press. The
 *   paint itself is checked in a real browser
 *   (__tests__/NestedControlPress.a11y.chromium.spec.ts)
 * @position Testing; validates cancelNestedPress (hooks/useClickableContainer)
 *   through each container that composes it
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {useRef, type ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {PRESS_ONSET_MS} from '../utils/pressGesture';
import {PRESSED_ATTRIBUTE} from '../utils/pressFeedback';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {Item} from '../Item/Item';
import {TreeList} from '../TreeList/TreeList';
import {Token} from '../Token/Token';
import {Thumbnail} from '../Thumbnail/Thumbnail';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {createReorderable} from '../reorderable/createReorderable';
import {SideNavItem} from '../SideNav/SideNavItem';

const PAINT = '--_nested-press-paint';

function Nested() {
  return (
    <button type="button" aria-label="Nested">
      ⋯
    </button>
  );
}

interface Case {
  name: string;
  render: () => ReactNode;
  /** The element whose press paint the rule turns off. */
  container: (nested: HTMLElement) => HTMLElement;
  /** An element on the container's own surface. */
  surface: () => HTMLElement;
  /** The nested control, when it is not the Nested button. */
  nested?: () => HTMLElement;
}

function closestOrThrow(element: Element, selector: string): HTMLElement {
  const found = element.closest(selector);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`no ${selector} around the element`);
  }
  return found;
}

const CASES: Case[] = [
  {
    name: 'ClickableCard',
    render: () => (
      <ClickableCard label="Open billing" onClick={() => {}}>
        <span>Surface</span>
        <Nested />
      </ClickableCard>
    ),
    container: nested => closestOrThrow(nested, '[data-pressable-container]'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'SelectableCard',
    render: () => (
      <SelectableCard label="Plan" isSelected={false} onChange={() => {}}>
        <span>Surface</span>
        <Nested />
      </SelectableCard>
    ),
    container: nested => closestOrThrow(nested, '[data-pressable-container]'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'Item with onClick',
    render: () => (
      <Item label="Surface" onClick={() => {}} endContent={<Nested />} />
    ),
    container: nested => closestOrThrow(nested, '.astryx-item'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'Item with href',
    render: () => <Item label="Surface" href="#row" endContent={<Nested />} />,
    container: nested => closestOrThrow(nested, '.astryx-item'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'TreeList row',
    render: () => (
      <TreeList
        items={[
          {
            id: 'row',
            label: 'Surface',
            onClick: () => {},
            endContent: <Nested />,
          },
        ]}
      />
    ),
    container: nested => closestOrThrow(nested, '.astryx-tree-list-item'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'Token with a remove button',
    render: () => (
      <Token label="Surface" onClick={() => {}} onRemove={() => {}} />
    ),
    container: nested => closestOrThrow(nested, '.astryx-token'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'SideNavItem with actions',
    render: () => (
      <SideNavItem label="Surface" href="#row" actions={<Nested />} />
    ),
    container: nested => closestOrThrow(nested, '.astryx-side-nav-item'),
    surface: () => screen.getByText('Surface'),
  },
  {
    name: 'SideNavItem with an expand toggle',
    render: () => (
      <SideNavItem label="Surface" href="#row" collapsible>
        <SideNavItem label="Child" href="#child" />
      </SideNavItem>
    ),
    container: nested => closestOrThrow(nested, '.astryx-side-nav-item'),
    // The children group repeats the label, so the surface is the row's link.
    surface: () => screen.getByRole('link', {name: 'Surface'}),
    nested: () => screen.getByRole('button', {name: /collapse surface/i}),
  },
  {
    name: 'Thumbnail with a remove button',
    render: () => (
      <Thumbnail
        src="/photo.jpg"
        alt="Surface"
        onClick={() => {}}
        onRemove={() => {}}
        showRemoveOn="always"
      />
    ),
    // The remove button presses on its own, so the container is the
    // pressable element around its slot.
    container: nested =>
      closestOrThrow(nested.parentElement ?? nested, '[data-astryx-pressable]'),
    surface: () => screen.getByRole('img', {name: 'Surface'}),
  },
];

function nestedOf(name: string): HTMLElement {
  const testCase = CASES.find(candidate => candidate.name === name);
  if (testCase?.nested != null) {
    return testCase.nested();
  }
  return name.startsWith('Token') || name.startsWith('Thumbnail')
    ? screen.getByRole('button', {name: /remove/i})
    : screen.getByRole('button', {name: 'Nested'});
}

afterEach(() => {
  vi.useRealTimers();
});

describe.each(CASES)('$name', testCase => {
  it.each(['mouse', 'pen'] as const)(
    'turns off its press paint for a %s press on a nested control, until the press ends',
    pointerType => {
      render(testCase.render());
      const nested = nestedOf(testCase.name);
      const container = testCase.container(nested);
      fireEvent.pointerDown(nested, {pointerType, button: 0});
      expect(container.style.getPropertyValue(PAINT)).toBe(
        'var(--_nested-press-rest)',
      );
      fireEvent.pointerUp(nested, {pointerType, button: 0});
      expect(container.style.getPropertyValue(PAINT)).toBe('');
    },
  );

  it.each([
    ['mouse', 1],
    ['mouse', 2],
    ['pen', 2],
  ] as const)(
    'turns off its press paint for a %s press with button %i on a nested control',
    (pointerType, button) => {
      render(testCase.render());
      const nested = nestedOf(testCase.name);
      const container = testCase.container(nested);
      fireEvent.pointerDown(nested, {pointerType, button});
      expect(container.style.getPropertyValue(PAINT)).toBe(
        'var(--_nested-press-rest)',
      );
      fireEvent.pointerUp(nested, {pointerType, button});
      expect(container.style.getPropertyValue(PAINT)).toBe('');
    },
  );

  it('paints no press on the container for a finger press on a nested control, and paints one for a finger on its surface', () => {
    vi.useFakeTimers();
    render(testCase.render());
    const nested = nestedOf(testCase.name);
    const container = testCase.container(nested);
    fireEvent.pointerDown(nested, {
      pointerType: 'touch',
      pointerId: 1,
      button: 0,
    });
    act(() => {
      vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
    });
    expect(container.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
    fireEvent.pointerUp(nested, {
      pointerType: 'touch',
      pointerId: 1,
      button: 0,
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const surface = testCase.surface();
    fireEvent.pointerDown(surface, {
      pointerType: 'touch',
      pointerId: 2,
      button: 0,
    });
    act(() => {
      vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
    });
    expect(container.hasAttribute(PRESSED_ATTRIBUTE)).toBe(true);
    fireEvent.pointerUp(surface, {
      pointerType: 'touch',
      pointerId: 2,
      button: 0,
    });
  });

  it('keeps its press paint for a mouse press on its own surface', () => {
    render(testCase.render());
    const surface = testCase.surface();
    const container = testCase.container(nestedOf(testCase.name));
    fireEvent.pointerDown(surface, {pointerType: 'mouse', button: 0});
    expect(container.style.getPropertyValue(PAINT)).toBe('');
    fireEvent.pointerUp(surface, {pointerType: 'mouse', button: 0});
  });

  it('ends a mark that outlived its press at the next press', () => {
    render(testCase.render());
    const nested = nestedOf(testCase.name);
    const container = testCase.container(nested);
    container.style.setProperty(PAINT, 'var(--_nested-press-rest)');
    fireEvent.pointerDown(testCase.surface(), {
      pointerType: 'mouse',
      button: 0,
    });
    expect(container.style.getPropertyValue(PAINT)).toBe('');
  });
});

describe('the press rule’s other edges', () => {
  it('turns off the press paint of a disabled SideNavItem row for a mouse press on its operable actions', () => {
    render(
      <SideNavItem
        label="Surface"
        href="#row"
        isDisabled
        actions={<Nested />}
      />,
    );
    const nested = screen.getByRole('button', {name: 'Nested'});
    const row = closestOrThrow(nested, '.astryx-side-nav-item');
    fireEvent.pointerDown(nested, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('var(--_nested-press-rest)');
    fireEvent.pointerUp(nested, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('');
  });

  it('keeps the press paint of an Item row for a press on its delegated control', () => {
    function DelegatingRow() {
      const ref = useRef<HTMLInputElement>(null);
      return (
        <Item
          label="Row"
          interactiveRef={ref}
          startContent={
            <input ref={ref} type="checkbox" aria-label="Pick row" />
          }
          endContent={<Nested />}
        />
      );
    }
    render(<DelegatingRow />);
    const checkbox = screen.getByRole('checkbox', {name: 'Pick row'});
    const row = closestOrThrow(checkbox, '.astryx-item');
    fireEvent.pointerDown(checkbox, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('');
    fireEvent.pointerUp(checkbox, {pointerType: 'mouse', button: 0});
    fireEvent.pointerDown(screen.getByRole('button', {name: 'Nested'}), {
      pointerType: 'mouse',
      button: 0,
    });
    expect(row.style.getPropertyValue(PAINT)).toBe('var(--_nested-press-rest)');
  });

  it('keeps the press paint of a Token for a press on its own action', () => {
    render(<Token label="Surface" onClick={() => {}} onRemove={() => {}} />);
    const token = closestOrThrow(screen.getByText('Surface'), '.astryx-token');
    const action = token.querySelector(':scope > button');
    if (!(action instanceof HTMLElement)) {
      throw new Error('no own action in the token');
    }
    fireEvent.pointerDown(action, {pointerType: 'mouse', button: 0});
    expect(token.style.getPropertyValue(PAINT)).toBe('');
  });

  it('paints no press on an Item row for a press on a read-only input, which does not run the row', () => {
    vi.useFakeTimers();
    render(
      <Item
        label="Invoice 42"
        onClick={() => {}}
        endContent={
          <input
            type="checkbox"
            aria-readonly="true"
            aria-label="Paid"
            readOnly
          />
        }
      />,
    );
    const input = screen.getByRole('checkbox', {name: 'Paid'});
    const row = closestOrThrow(input, '.astryx-item');
    fireEvent.pointerDown(input, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('var(--_nested-press-rest)');
    fireEvent.pointerUp(input, {pointerType: 'mouse', button: 0});
    fireEvent.pointerDown(input, {
      pointerType: 'touch',
      pointerId: 1,
      button: 0,
    });
    act(() => {
      vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
    });
    expect(row.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
    fireEvent.pointerUp(input, {
      pointerType: 'touch',
      pointerId: 1,
      button: 0,
    });
  });

  it('paints no press on a reorderable List row for a mouse press on its Reorder handle, which stops the press', () => {
    render(
      <List reorderable={createReorderable({onReorder: () => {}})}>
        <ListItem itemKey="row" label="Invoice 42" onClick={() => {}} />
      </List>,
    );
    const handle = screen.getByRole('button', {name: /^Reorder/});
    const row = closestOrThrow(handle, '.astryx-item');
    fireEvent.pointerDown(handle, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('var(--_nested-press-rest)');
    fireEvent.pointerUp(handle, {pointerType: 'mouse', button: 0});
    expect(row.style.getPropertyValue(PAINT)).toBe('');
  });

  it('keeps the press paint of an Item row whose root is a link, since a press on its nested control runs the row', () => {
    function RowLink(props: {href?: string; children?: ReactNode}) {
      return <a {...props} />;
    }
    render(
      <Item as={RowLink} label="Row" href="#row" endContent={<Nested />} />,
    );
    const nested = screen.getByRole('button', {name: 'Nested'});
    fireEvent.pointerDown(nested, {pointerType: 'mouse', button: 0});
    expect(
      closestOrThrow(nested, '.astryx-item').style.getPropertyValue(PAINT),
    ).toBe('');
  });
});

describe('in another document', () => {
  // A same-origin iframe or a Document Picture-in-Picture window: its nodes
  // fail this window's instanceof checks.
  it.each(CASES)(
    '$name turns off its press paint for a mouse press on a nested control',
    testCase => {
      const frame = document.createElement('iframe');
      document.body.append(frame);
      const frameDocument = frame.contentDocument as Document;
      const host = frameDocument.createElement('div');
      frameDocument.body.append(host);
      try {
        const view = render(testCase.render(), {container: host});
        const nested =
          testCase.name.startsWith('Token') ||
          testCase.name.startsWith('Thumbnail')
            ? view.getByRole('button', {name: /remove/i})
            : testCase.nested != null
              ? view.getByRole('button', {name: /collapse surface/i})
              : view.getByRole('button', {name: 'Nested'});
        const selector = testCase.name.startsWith('Token')
          ? '.astryx-token'
          : testCase.name.startsWith('TreeList')
            ? '.astryx-tree-list-item'
            : testCase.name.startsWith('Item')
              ? '.astryx-item'
              : testCase.name.startsWith('SideNavItem')
                ? '.astryx-side-nav-item'
                : '[data-pressable-container]';
        const container = testCase.name.startsWith('Thumbnail')
          ? (nested.parentElement ?? nested).closest<HTMLElement>(
              '[data-astryx-pressable]',
            )
          : nested.closest<HTMLElement>(selector);
        expect(container).not.toBeNull();
        fireEvent.pointerDown(nested, {pointerType: 'mouse', button: 0});
        expect(container?.style.getPropertyValue(PAINT)).toBe(
          'var(--_nested-press-rest)',
        );
        fireEvent.pointerUp(nested, {pointerType: 'mouse', button: 0});
        expect(container?.style.getPropertyValue(PAINT)).toBe('');
        view.unmount();
      } finally {
        frame.remove();
      }
    },
  );

  it("keeps a TreeList parent row's press paint for a mouse press on its own Chevron", () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument as Document;
    const host = frameDocument.createElement('div');
    frameDocument.body.append(host);
    try {
      const view = render(
        <TreeList
          items={[
            {
              id: 'docs',
              label: 'Documents',
              children: [{id: 'a', label: 'Annual'}],
            },
          ]}
        />,
        {container: host},
      );
      const chevron = host.querySelector<HTMLElement>(
        '[aria-label="Toggle children"]',
      );
      expect(chevron).not.toBeNull();
      const row = chevron?.closest<HTMLElement>('.astryx-tree-list-item');
      expect(row).not.toBeNull();
      if (chevron != null) {
        fireEvent.pointerDown(chevron, {pointerType: 'mouse', button: 0});
        expect(row?.style.getPropertyValue(PAINT)).toBe('');
        fireEvent.pointerUp(chevron, {pointerType: 'mouse', button: 0});
      }
      view.unmount();
    } finally {
      frame.remove();
    }
  });
});
