// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A long-press affordance consumes the hold (docs/research/hig/rules.md R1–R4, audit rows 2 and 4): inside ContextMenu
 * or a Tooltip wrapper the hold that opens the menu or tooltip cancels the child's tap, like UIKit's
 * `cancelsTouchesInView`; a control's own `tooltip` prop does not turn its hold into a tooltip while the control can
 * act, so a hold behaves the same with or without one (R3: it fires on release). Responder-model facts
 * (test/responder.ts) with fake timers, not device feel.
 */
import React from 'react';
import {Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {ContextMenu} from '../ContextMenu/ContextMenu';
import {IconButton} from '../IconButton/IconButton';
import {LinkContext} from '../internal/link';
import {Item} from '../Item/Item';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {Link} from '../Link/Link';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {Tooltip} from '../Tooltip/Tooltip';
import {TOOLTIP_LONG_PRESS_MS} from '../Tooltip/Tooltip.styles';
import {LONG_PRESS_MS} from './constants';

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  for (const tree of mounted.splice(0)) {
    act(() => tree.unmount());
  }
});
function mount(node: React.ReactElement): ReactTestRenderer {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}

const CHILDREN: ReadonlyArray<
  [string, (spy: jest.Mock) => React.ReactElement]
> = [
  ['a row (Item)', spy => <Item id="t" label="Row" onClick={spy} />],
  [
    'a card (ClickableCard)',
    spy => (
      <ClickableCard id="t" label="Card" onClick={spy}>
        <Text>Body</Text>
      </ClickableCard>
    ),
  ],
  ['a Button', spy => <Button id="t" label="Open" onClick={spy} />],
];
const ITEMS = [
  {label: 'Copy'},
  {label: 'Delete', variant: 'destructive' as const},
];
const menuOpen = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'cm-menu-surface') !== null;

describe('long-press timing (R4)', () => {
  it('one constant: 500 ms, which the tooltip and the context menu hold use', () => {
    expect(LONG_PRESS_MS).toBe(500);
    expect(TOOLTIP_LONG_PRESS_MS).toBe(LONG_PRESS_MS);
  });
});

describe.each(CHILDREN)('ContextMenu around %s', (_name, child) => {
  it('a hold opens the menu and the release does not run the child’s tap', () => {
    const spy = jest.fn();
    const tree = mount(
      <ContextMenu id="cm" items={ITEMS}>
        {child(spy)}
      </ContextMenu>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10);
    advance(LONG_PRESS_MS);
    expect(menuOpen(tree)).toBe(true);
    touch.release();
    advance(300);
    expect(spy).not.toHaveBeenCalled();
    expect(menuOpen(tree)).toBe(true);
  });

  it('a hold that is released later still activates nothing (no re-arm after the menu opened)', () => {
    const spy = jest.fn();
    const tree = mount(
      <ContextMenu id="cm" items={ITEMS}>
        {child(spy)}
      </ContextMenu>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10);
    advance(2000);
    touch.move(22, 10).release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('a quick tap still runs the child’s tap and opens no menu', () => {
    const spy = jest.fn();
    const tree = mount(
      <ContextMenu id="cm" items={ITEMS}>
        {child(spy)}
      </ContextMenu>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10);
    advance(100);
    touch.release();
    expect(spy).toHaveBeenCalledTimes(1);
    advance(LONG_PRESS_MS);
    expect(menuOpen(tree)).toBe(false);
  });

  it('the next tap after a hold activates again', () => {
    const spy = jest.fn();
    const tree = mount(
      <ContextMenu id="cm" items={ITEMS}>
        {child(spy)}
      </ContextMenu>,
    );
    const host = () => pressHostOf(findByTestID(tree.root, 't'));
    const touch = finger(host(), 20, 10);
    advance(LONG_PRESS_MS);
    touch.release();
    advance(300);
    finger(host(), 20, 10).release();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('Tooltip wrapper: a hold opens no tooltip on touch (rules.md R9), so the child keeps its tap', () => {
  it('a Button inside: a hold shows nothing and the release presses the Button (R3)', () => {
    const spy = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      <Tooltip id="tip" content="Opens the file" onOpenChange={onOpenChange}>
        <Button id="t" label="Open" onClick={spy} />
      </Tooltip>,
    );
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10);
    advance(LONG_PRESS_MS);
    expect(onOpenChange).not.toHaveBeenCalled();
    touch.release();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('a quick tap on the Button inside still presses it', () => {
    const spy = jest.fn();
    const tree = mount(
      <Tooltip id="tip" content="Opens the file">
        <Button id="t" label="Open" onClick={spy} />
      </Tooltip>,
    );
    finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10).release();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

/** Controls with a `tooltip` whose hold must not become a tooltip that swallows the tap (audit row 4). */
const WITH_TOOLTIP: ReadonlyArray<
  [string, (spy: jest.Mock, tooltip: string | undefined) => React.ReactElement]
> = [
  [
    'Button',
    (spy, tooltip) => (
      <Button
        id="t"
        label="Save"
        onClick={spy}
        {...(tooltip ? {tooltip} : null)}
      />
    ),
  ],
  [
    'IconButton',
    (spy, tooltip) => (
      <IconButton
        id="t"
        label="Close"
        icon="close"
        onClick={spy}
        {...(tooltip ? {tooltip} : null)}
      />
    ),
  ],
  [
    'ToggleButton',
    (spy, tooltip) => (
      <ToggleButton
        id="t"
        label="Mute"
        onPressedChange={spy}
        {...(tooltip ? {tooltip} : null)}
      />
    ),
  ],
  [
    'Link',
    (spy, tooltip) => (
      <LinkContext.Provider value={{openURL: () => undefined}}>
        <Link
          id="t"
          href="/docs"
          onClick={spy}
          {...(tooltip ? {tooltip} : null)}>
          Docs
        </Link>
      </LinkContext.Provider>
    ),
  ],
];

describe.each(WITH_TOOLTIP)(
  '%s: a hold behaves the same with or without a tooltip (deviation #5)',
  (_name, control) => {
    const holdAndRelease = (tooltip: string | undefined) => {
      const spy = jest.fn();
      const tree = mount(control(spy, tooltip));
      const host: ReactTestInstance = pressHostOf(findByTestID(tree.root, 't'));
      const touch = finger(host, 20, 10);
      advance(LONG_PRESS_MS + 300);
      touch.release();
      return spy.mock.calls.length;
    };

    it('without a tooltip: a still hold fires on release (R3)', () => {
      expect(holdAndRelease(undefined)).toBe(1);
    });

    it('with a tooltip: a still hold fires on release too; the words stay the accessibility hint', () => {
      expect(holdAndRelease('More about this')).toBe(1);
    });

    it('with a tooltip the press target has no long-press handler while it can act', () => {
      const tree = mount(control(jest.fn(), 'More about this'));
      expect(
        pressHostOf(findByTestID(tree.root, 't')).props.accessibilityHint,
      ).toBe('More about this');
      expect(
        tree.root.findAll(node => typeof node.props.onLongPress === 'function'),
      ).toHaveLength(0);
    });
  },
);

describe('a control that cannot act keeps the hold that shows its words', () => {
  it('a disabled Button with a tooltip: the hold shows it (nothing competes with it)', () => {
    const tree = mount(
      <Button
        id="t"
        label="Save"
        isDisabled
        tooltip="Fill in the title first"
        onClick={() => undefined}
      />,
    );
    expect(
      tree.root.findAll(node => typeof node.props.onLongPress === 'function')
        .length,
    ).toBeGreaterThan(0);
  });
});

/** The library-addition hold handlers (gap wave 2): the target's own onLongPress goes through the press controller. */
const OWN_HOLD: ReadonlyArray<
  [
    string,
    (click: jest.Mock, hold: jest.Mock, extra?: object) => React.ReactElement,
  ]
> = [
  [
    'Item',
    (click, hold, extra) => (
      <Item id="t" label="Row" onClick={click} onLongPress={hold} {...extra} />
    ),
  ],
  [
    'ListItem',
    (click, hold, extra) => (
      <List>
        <ListItem
          id="t"
          label="Row"
          onClick={click}
          onLongPress={hold}
          {...extra}
        />
      </List>
    ),
  ],
  [
    'ClickableCard',
    (click, hold, extra) => (
      <ClickableCard
        id="t"
        label="Card"
        onClick={click}
        onLongPress={hold}
        {...extra}>
        <Text>Body</Text>
      </ClickableCard>
    ),
  ],
];

describe.each(OWN_HOLD)(
  '%s onLongPress: the hold is consumed (R1–R4)',
  (_name, render) => {
    const host = (tree: ReactTestRenderer) =>
      pressHostOf(findByTestID(tree.root, 't'));

    it('a still hold fires onLongPress at LONG_PRESS_MS and the release does not run onClick', () => {
      const click = jest.fn();
      const hold = jest.fn();
      const tree = mount(render(click, hold));
      const touch = finger(host(tree), 20, 10);
      advance(LONG_PRESS_MS - 1);
      expect(hold).not.toHaveBeenCalled();
      advance(1);
      expect(hold).toHaveBeenCalledTimes(1);
      touch.release();
      advance(300);
      expect(click).not.toHaveBeenCalled();
      expect(hold).toHaveBeenCalledTimes(1);
    });

    it('a quick tap runs onClick, not onLongPress; the next hold still fires', () => {
      const click = jest.fn();
      const hold = jest.fn();
      const tree = mount(render(click, hold));
      const touch = finger(host(tree), 20, 10);
      advance(100);
      touch.release();
      advance(LONG_PRESS_MS);
      expect(click).toHaveBeenCalledTimes(1);
      expect(hold).not.toHaveBeenCalled();
      const second = finger(host(tree), 20, 10);
      advance(LONG_PRESS_MS);
      second.release();
      expect(hold).toHaveBeenCalledTimes(1);
      expect(click).toHaveBeenCalledTimes(1);
    });

    it('a touch that travels past the slop before the hold runs neither', () => {
      const click = jest.fn();
      const hold = jest.fn();
      const tree = mount(render(click, hold));
      const touch = finger(host(tree), 20, 10);
      touch.move(40, 10);
      advance(LONG_PRESS_MS + 100);
      touch.release();
      expect(click).not.toHaveBeenCalled();
      expect(hold).not.toHaveBeenCalled();
    });

    it('disabled: a hold runs nothing and the press target has no long-press handler', () => {
      const click = jest.fn();
      const hold = jest.fn();
      const tree = mount(render(click, hold, {isDisabled: true}));
      const touch = finger(host(tree), 20, 10);
      advance(LONG_PRESS_MS);
      touch.release();
      expect(hold).not.toHaveBeenCalled();
      expect(host(tree).props.onLongPress).toBeUndefined();
    });

    it('screen readers: the standard longpress action (spoken by its label, "Hold") runs it and activate still runs onClick', () => {
      const click = jest.fn();
      const hold = jest.fn();
      const tree = mount(render(click, hold));
      const target = host(tree);
      expect(target.props.accessibilityActions).toEqual(
        expect.arrayContaining([
          {name: 'activate'},
          {name: 'longpress', label: 'Hold'},
        ]),
      );
      act(() =>
        target.props.onAccessibilityAction({
          nativeEvent: {actionName: 'longpress'},
        }),
      );
      expect(hold).toHaveBeenCalledTimes(1);
      act(() =>
        target.props.onAccessibilityAction({
          nativeEvent: {actionName: 'activate'},
        }),
      );
      expect(click).toHaveBeenCalledTimes(1);
    });
  },
);

describe('Item onLongPress without onClick, and stateLabel (library additions)', () => {
  it('a row with only onLongPress is one button element; a tap does nothing, a hold fires it', () => {
    const hold = jest.fn();
    const tree = mount(<Item id="t" label="Row" onLongPress={hold} />);
    const target = pressHostOf(findByTestID(tree.root, 't'));
    expect(target.props.accessibilityRole).toBe('button');
    finger(target, 20, 10).release();
    expect(hold).not.toHaveBeenCalled();
    const touch = finger(pressHostOf(findByTestID(tree.root, 't')), 20, 10);
    advance(LONG_PRESS_MS);
    touch.release();
    expect(hold).toHaveBeenCalledTimes(1);
  });

  it('stateLabel is the pressable row’s accessibility value, never drawn', () => {
    const tree = mount(
      <Item
        id="t"
        label="Blue in Green"
        onClick={() => undefined}
        stateLabel="Now playing"
      />,
    );
    const target = pressHostOf(findByTestID(tree.root, 't'));
    expect(target.props.accessibilityLabel).toBe('Blue in Green');
    expect(target.props.accessibilityValue).toEqual({text: 'Now playing'});
    expect(
      tree.root.findAll(
        node => node.type === Text && node.props.children === 'Now playing',
      ),
    ).toHaveLength(0);
  });

  it('on a row that is not one element, stateLabel is hidden words after the text', () => {
    const tree = mount(
      <Item id="t" label="Blue in Green" stateLabel="Now playing" />,
    );
    const words = tree.root.findAll(
      node => node.type === Text && node.props.children === 'Now playing',
    );
    expect(words).toHaveLength(1);
    expect(words[0]!.props.accessible).toBe(true);
  });

  it('ListItem passes both to Item', () => {
    const hold = jest.fn();
    const tree = mount(
      <List>
        <ListItem
          id="t"
          label="Row"
          onClick={() => undefined}
          onLongPress={hold}
          stateLabel="Now playing"
        />
      </List>,
    );
    expect(
      pressHostOf(findByTestID(tree.root, 't')).props.accessibilityValue,
    ).toEqual({text: 'Now playing'});
  });
});
