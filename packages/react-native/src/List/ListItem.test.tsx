// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ListItem. These tests check what the view tree sets (slots, density, press semantics, accessibility properties),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  isHost,
  press,
} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {List} from './List';
import {ListItem} from './ListItem';
import * as listItemStyles from './ListItem.styles';
import {LIST_ITEM_CONTRACT} from './ListItem.contract';
import {examples} from './ListItem.examples';
import {Badge} from '../Badge/Badge';
import {Item} from '../Item/Item';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL}}>
      {node}
      <Probe onValue={value => (a = value)} />
    </LinkContext.Provider>,
  );
  return {tree, a: a as Astryx};
}

function itemRow(frame: ReactTestInstance): ReactTestInstance {
  return frame.findAll(
    node => isHost(node) && flattenedStyle(node).flexDirection === 'row',
    {deep: true},
  )[0]!;
}

describe('ListItem', () => {
  it('is found by its type in a rendered tree, and is drawn again only when a prop changes', () => {
    // ListItem's renders, counted through its style hook (one call per render).
    const hook = jest.spyOn(listItemStyles, 'useListItemStyles');
    const element = (count: number) =>
      themedElement(
        <List>
          {Array.from({length: 3}, (_, index) => (
            <ListItem
              key={index}
              id={`row-${index}`}
              label={`Row ${index} of ${count}`}
            />
          ))}
        </List>,
      );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(element(3));
    });
    const rows = tree!.root.findAll(
      node => node.type === ListItem && typeof node.props.id === 'string',
    );
    expect(rows.map(row => row.props.id)).toEqual(['row-0', 'row-1', 'row-2']);
    expect(hook).toHaveBeenCalledTimes(3);
    // New elements with the same props: no row is drawn again.
    act(() => tree!.update(element(3)));
    expect(hook).toHaveBeenCalledTimes(3);
    // A changed label (every row's label names the count) draws each row again.
    act(() => tree!.update(element(4)));
    expect(hook).toHaveBeenCalledTimes(6);
    hook.mockRestore();
    act(() => tree!.unmount());
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; interactiveRef and link attributes are web-only; swipe actions pass to Item', () => {
    const core = LIST_ITEM_CONTRACT.core;
    expect([
      core.align?.default,
      core.isDisabled?.default,
      core.isSelected?.default,
    ]).toEqual(['center', false, false]);
    expect(LIST_ITEM_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['interactiveRef', 'target', 'rel']),
    );
    expect(LIST_ITEM_CONTRACT.core.swipeBehavior?.default).toBe('reveal');
    expect(LIST_ITEM_CONTRACT.divergesFromUpstream).toEqual([
      'onPress',
      'endValue',
      'toggle',
      'tone',
      'swipeActions',
      'swipeBehavior',
      'onLongPress',
      'stateLabel',
      'labelWeight',
      'isFullSwipeAllowed',
      'description',
      'labelEndContent',
    ]);
    const {tree, a} = render(<ListItem id="i" label="Row" />);
    expect(flattenedStyle(itemRow(findByTestID(tree.root, 'i')))).toMatchObject(
      {alignItems: 'center', paddingVertical: a.tokens.space.s2},
    );
  });

  it('slots render in core order: start content, label, description, end content', () => {
    const {tree} = render(
      <ListItem
        id="i"
        label="Label"
        description="Description"
        startContent={<RNText>S</RNText>}
        endContent={<RNText>E</RNText>}
      />,
    );
    const order = findByTestID(tree.root, 'i')
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(order).toEqual(['S', 'Label', 'Description', 'E']);
  });

  it('align passes through to the row', () => {
    const {tree} = render(<ListItem id="i" label="x" align="start" />);
    expect(
      flattenedStyle(itemRow(findByTestID(tree.root, 'i'))).alignItems,
    ).toBe('flex-start');
  });

  it('press: onClick then the href through the opener; disabled does neither', () => {
    const calls: string[] = [];
    const openURL = jest.fn((href: string) => {
      calls.push(`open ${href}`);
    });
    press(
      findAllByRole(
        render(
          <ListItem
            label="x"
            href="/next"
            onClick={() => calls.push('click')}
          />,
          openURL,
        ).tree.root,
        'link',
      )[0]!,
    );
    expect(calls).toEqual(['click', 'open /next']);
    calls.length = 0;
    press(
      findAllByRole(
        render(
          <ListItem
            label="x"
            href="/next"
            onClick={() => calls.push('click')}
            isDisabled
          />,
          openURL,
        ).tree.root,
        'button',
      )[0]!,
    );
    expect(calls).toEqual([]);
  });

  it('accessibility: an interactive row is one element named by label and description, with selected/disabled state', () => {
    const {tree} = render(
      <ListItem
        label="Notifications"
        description="Mentions"
        isSelected
        onClick={jest.fn()}
      />,
    );
    const [button] = findAllByRole(tree.root, 'button');
    expectAccessible(button!, {
      role: 'button',
      label: 'Notifications, Mentions',
      state: {selected: true, disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    expect(
      findAllByRole(
        render(<ListItem label="Policy" href="/p" />).tree.root,
        'link',
      ).length,
    ).toBe(1);
    expectAccessible(
      findAllByRole(
        render(<ListItem label="Off" onClick={jest.fn()} isDisabled />).tree
          .root,
        'button',
      )[0]!,
      {state: {disabled: true}},
    );
  });

  it('a static row is one element (title, subtitle); disabled words use the disabled colour', () => {
    const {tree, a} = render(
      <ListItem
        id="i"
        label="Row"
        description="Edited 2 days ago"
        isDisabled
      />,
    );
    expectAccessible(itemRow(findByTestID(tree.root, 'i')), {
      label: 'Row, Edited 2 days ago',
      accessible: true,
      state: {disabled: true},
    });
    expectSingleFocusable(tree.root);
    expect(flattenedStyle(findByText(tree.root, 'Row')).color).toBe(
      a.tokens.color.textDisabled,
    );
  });

  it('in a List: takes its density; alone: balanced with no divider', () => {
    const {tree, a} = render(
      <List density="compact" hasDividers>
        <ListItem id="a" label="A" />
        <ListItem id="b" label="B" />
      </List>,
    );
    expect(
      flattenedStyle(itemRow(findByTestID(tree.root, 'b'))).paddingVertical,
    ).toBe(a.tokens.space.s1);
    // The divider is the upper row's own bottom line (separatorInset auto by default); none under the last row.
    expect(
      findByTestID(tree.root, 'a').findAll(
        node =>
          isHost(node) && flattenedStyle(node).backgroundColor === a.border(),
        {deep: true},
      ).length,
    ).toBe(1);
    expect(
      findByTestID(tree.root, 'b').findAll(
        node =>
          isHost(node) && flattenedStyle(node).backgroundColor === a.border(),
        {deep: true},
      ).length,
    ).toBe(0);
    const alone = render(<ListItem id="c" label="C" />).tree;
    expect(
      findByTestID(alone.root, 'c').findAll(
        node =>
          isHost(node) && flattenedStyle(node).backgroundColor === a.border(),
        {deep: true},
      ).length,
    ).toBe(0);
  });

  it('hit floor and audit: interactive rows register a press target; static rows none', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<ListItem label="x" onClick={jest.fn()} />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    render(<ListItem label="x" />);
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the root frame; isHidden hides the row and its divider', () => {
    expect(
      findByTestID(render(<ListItem id="i" label="x" />).tree.root, 'i').props
        .nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      render(<ListItem id="i" label="x" isHidden onClick={jest.fn()} />).tree
        .root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<ListItem label="x" />);
    act(() => tree.update(themedElement(<ListItem label="y" isSelected />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ListItem id="i" label="Row" description="More" isSelected />,
      root => [
        itemRow(findByTestID(root, 'i')),
        findByText(root, 'Row'),
        findByText(root, 'More'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ListItem id="i" label="x" onClick={jest.fn()} />);
    });
    expect(findByTestID(tree!.root, 'i')).toBeTruthy();
  });
});

describe('ListItem labelEndContent (library addition, passed through to Item unchanged)', () => {
  const beta = <Badge id="beta" label="Beta" appearance="outline" />;

  it('contract: a content slot, recorded as a library addition diverging from upstream', () => {
    expect(LIST_ITEM_CONTRACT.core.labelEndContent).toEqual({
      kind: 'content',
      required: false,
    });
    expect(LIST_ITEM_CONTRACT.divergesFromUpstream).toContain(
      'labelEndContent',
    );
  });

  it('normal row: the inner Item gets the same element; a pressable row reads it right after the label ("Record audio, Beta, Speak")', () => {
    const {tree} = render(
      <List>
        <ListItem
          id="i"
          label="Record audio"
          description="Speak"
          labelEndContent={beta}
          onClick={() => undefined}
        />
      </List>,
    );
    const items = tree.root.findAll(node => node.type === Item);
    expect(items).toHaveLength(1);
    expect(items[0]!.props.labelEndContent).toBe(beta);
    expect(findByTestID(tree.root, 'beta')).toBeTruthy();
    const buttons = findAllByRole(tree.root, 'button');
    expect(buttons).toHaveLength(1);
    expectAccessible(buttons[0]!, {
      role: 'button',
      label: 'Record audio, Beta, Speak',
    });
    expectSingleFocusable(tree.root);
  });

  it('toggle row: the inner Item gets the same element; the one switch element is named label then badge ("Wi-Fi, Beta")', () => {
    const {tree} = render(
      <List variant="insetGrouped" density="table">
        <ListItem
          id="wifi"
          label="Wi-Fi"
          description="Joins known networks"
          labelEndContent={beta}
          toggle={{isOn: true, onChange: () => undefined}}
        />
      </List>,
    );
    const items = tree.root.findAll(node => node.type === Item);
    expect(items).toHaveLength(1);
    expect(items[0]!.props.labelEndContent).toBe(beta);
    expect(findByTestID(tree.root, 'beta')).toBeTruthy();
    const switches = tree.root.findAll(
      node =>
        isHost(node) &&
        node.props.accessible === true &&
        node.props.accessibilityRole === 'switch' &&
        node.props.accessibilityLabel !== undefined &&
        node.props.importantForAccessibility === undefined,
    );
    expect(switches[0]!.props).toMatchObject({
      accessibilityLabel: 'Wi-Fi, Beta',
      accessibilityHint: 'Joins known networks',
    });
  });

  it('unset: a toggle row is named by its label alone, and the inner Items get no labelEndContent', () => {
    const {tree} = render(
      <ListItem
        id="wifi"
        label="Wi-Fi"
        toggle={{isOn: false, onChange: () => undefined}}
      />,
    );
    expect(
      tree.root.findAll(node => node.type === Item)[0]!.props.labelEndContent,
    ).toBeUndefined();
    const named = tree.root.findAll(
      node =>
        isHost(node) &&
        node.props.accessibilityRole === 'switch' &&
        node.props.accessibilityLabel === 'Wi-Fi',
    );
    expect(named.length).toBeGreaterThan(0);
  });
});
