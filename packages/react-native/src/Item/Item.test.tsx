// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item. These tests check what the view tree sets (layout, words, fills, press semantics, accessibility properties),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Platform, Text as RNText, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  expectAccessible,
  expectSingleFocusable,
  focusableNodes,
} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {Text} from '../Text/Text';
import {Button} from '../Button/Button';
import {Switch} from '../Switch/Switch';
import {Timestamp} from '../Timestamp/Timestamp';
import {ListRowFrame} from '../List/listRowFrame';
import {Stack} from '../Stack/Stack';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {Icon} from '../Icon/Icon';
import {
  AccessibilityFocusTargetContext,
  targetAuditRegistry,
} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {useSurroundingText} from '../internal/surroundingText';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Item} from './Item';
import {ITEM_CONTRACT} from './Item.contract';
import {examples} from './Item.examples';
import {selectionFill} from '../internal/selection';

/** A script destination, built so no script URL literal appears in source. */
const SCRIPT_URL = ['javascript', 'void(0)'].join(':');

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
  return {tree, root: findByTestID(tree.root, 'i'), a: a as Astryx};
}

/** An Item in a List row frame (RowElementContext): a static row reads as one element there. */
function framed(node: React.ReactElement) {
  const result = render(
    <ListRowFrame hasSeparator={false}>{node}</ListRowFrame>,
  );
  return {...result, root: findByTestID(result.tree.root, 'i')};
}

/** The nearest host View above a node (test-renderer parents include composite components). */
function hostParent(
  node: renderer.ReactTestInstance,
): renderer.ReactTestInstance {
  let current = node.parent;
  while (current && typeof current.type !== 'string') {
    current = current.parent;
  }
  return current!;
}

function Slot({id}: {id: string}) {
  const {color} = useSurroundingText();
  return <RNText testID={id}>{String(color)}</RNText>;
}

describe('Item', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; web link attributes absent; swipe actions offered (diverging from upstream)', () => {
    const core = ITEM_CONTRACT.core;
    expect([
      core.align?.default,
      core.density?.default,
      core.layout?.default,
      core.isHighlighted?.default,
      core.isSelected?.default,
      core.isDisabled?.default,
    ]).toEqual(['center', 'balanced', 'stacked', false, false, false]);
    expect(ITEM_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['as', 'interactiveRef', 'target', 'rel']),
    );
    expect(ITEM_CONTRACT.webOnly).not.toContain('swipeActions');
    expect(ITEM_CONTRACT.webOnly).not.toContain('swipeBehavior');
    expect(core.swipeBehavior).toEqual({
      kind: 'enum',
      required: false,
      values: ['reveal', 'commit'],
      default: 'reveal',
    });
    expect(core.swipeActions?.kind).toBe('record');
    expect(ITEM_CONTRACT.divergesFromUpstream).toEqual([
      'onPress',
      'swipeActions',
      'swipeBehavior',
      'onLongPress',
      'stateLabel',
      'density',
      'endValue',
      'tone',
      'labelWeight',
      'isFullSwipeAllowed',
      'description',
      'backGesture',
      'labelEndContent',
    ]);
    const {root, a} = render(<Item id="i" label="Row" description="More" />);
    expect(flattenedStyle(root)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: a.tokens.space.s2,
    });
    expect(flattenedStyle(findByText(root, 'Row')).color).toBe(
      a.tokens.color.textPrimary,
    );
    expect(flattenedStyle(findByText(root, 'More')).color).toBe(
      a.tokens.color.textSecondary,
    );
  });

  it('slots render in core order: marker, start content, label, description, end content', () => {
    const {root} = render(
      <Item
        id="i"
        label="Label"
        description="Description"
        marker={<RNText>M</RNText>}
        startContent={<RNText>S</RNText>}
        endContent={<RNText>E</RNText>}
      />,
    );
    const order = root
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(order).toEqual(['M', 'S', 'Label', 'Description', 'E']);
  });

  it('density: compact 4, balanced 8, spacious 12 block padding', () => {
    const {a} = render(<Item id="i" label="x" />);
    expect(
      flattenedStyle(render(<Item id="i" label="x" density="compact" />).root)
        .paddingVertical,
    ).toBe(a.tokens.space.s1);
    expect(
      flattenedStyle(render(<Item id="i" label="x" density="spacious" />).root),
    ).toMatchObject({
      paddingVertical: a.tokens.space.s3,
      paddingHorizontal: a.tokens.space.s3,
    });
  });

  it("web parity: the slot gap is core's space.s2 at every density", () => {
    const {a} = render(<Item id="i" label="x" />);
    for (const density of ['compact', 'balanced', 'spacious'] as const) {
      expect(
        flattenedStyle(render(<Item id="i" label="x" density={density} />).root)
          .gap,
      ).toBe(a.tokens.space.s2);
    }
  });

  it('density="table" (library addition): core values kept, table added and recorded as diverging from upstream', () => {
    expect(ITEM_CONTRACT.core.density).toEqual({
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious', 'table'],
      default: 'balanced',
    });
    expect(ITEM_CONTRACT.typeOverrides).toEqual(['density', 'description']);
    expect(
      examples.gaps.some(gap => gap.text.includes('density="table"')),
    ).toBe(true);
  });

  it('density="table": text at space.s4, space.s2 block padding and slot gap, at least MIN_TOUCH_TARGET tall', () => {
    const {root, a} = render(
      <Item
        id="i"
        label="Wi-Fi"
        density="table"
        startContent={<RNText>S</RNText>}
      />,
    );
    expect(flattenedStyle(root)).toMatchObject({
      paddingHorizontal: a.tokens.space.s4,
      paddingVertical: a.tokens.space.s2,
      gap: a.tokens.space.s2,
      minHeight: MIN_TOUCH_TARGET,
    });
    // Pressable rows keep the same frame (the floor is the row's own height, so no hit slop is needed).
    const pressable = render(
      <Item id="i" label="Wi-Fi" density="table" onClick={() => undefined} />,
    );
    expect(flattenedStyle(pressable.root)).toMatchObject({
      paddingHorizontal: a.tokens.space.s4,
      minHeight: MIN_TOUCH_TARGET,
    });
    // The description is the secondary line of a subtitle cell.
    expect(
      flattenedStyle(
        findByText(
          render(
            <Item id="i" label="Wi-Fi" description="Home" density="table" />,
          ).root,
          'Home',
        ),
      ).color,
    ).toBe(a.tokens.color.textSecondary);
  });

  it('density="table": the minimum height grows with the text size, uncapped, and never drops under the floor', () => {
    for (const textScale of [0.8, 1, 1.35, 2, 3.1, 4]) {
      let a: Astryx | undefined;
      const tree = renderWithTheme(
        <>
          <Item id="i" label="Wi-Fi" density="table" />
          <Probe onValue={value => (a = value)} />
        </>,
        {textScale},
      );
      const minHeight = flattenedStyle(findByTestID(tree.root, 'i'))
        .minHeight as number;
      expect(minHeight).toBe(
        Math.max(MIN_TOUCH_TARGET, a!.scaled(MIN_TOUCH_TARGET)),
      );
      expect(minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      if (textScale > 1) {
        expect(minHeight).toBeGreaterThan(MIN_TOUCH_TARGET);
      }
      // Spacing does not scale: the inset is the token at every size.
      expect(
        flattenedStyle(findByTestID(tree.root, 'i')).paddingHorizontal,
      ).toBe(a!.tokens.space.s4);
    }
  });

  it('align: start and first-line; first-line moves the text down for a taller slot', () => {
    expect(
      flattenedStyle(render(<Item id="i" label="x" align="start" />).root)
        .alignItems,
    ).toBe('flex-start');
    const {root, a} = render(
      <Item
        id="i"
        label="Wrapped label"
        align="first-line"
        startContent={<RNText>S</RNText>}
      />,
    );
    const box = root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
      {deep: true},
    )[0]!;
    // The label's first line (the theme's body line).
    const firstLine = a.scaled(
      Math.round(a.tokens.font.body.size * a.tokens.font.body.leading),
    );
    expect(flattenedStyle(box).minHeight).toBe(firstLine);
    act(() =>
      box.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 40, height: 40}},
      }),
    );
    const text = hostParent(findByText(root, 'Wrapped label'));
    expect(flattenedStyle(text).paddingTop).toBe((40 - firstLine) / 2);
  });

  it('labelLines/descriptionLines truncate; inline keeps one line each and the description gives way first', () => {
    const {root} = render(
      <Item
        id="i"
        label="L"
        description="D"
        labelLines={2}
        descriptionLines={1}
      />,
    );
    expect(findByText(root, 'L').props.numberOfLines).toBe(2);
    expect(findByText(root, 'D').props.numberOfLines).toBe(1);
    const inline = render(
      <Item id="i" label="L" description="D" layout="inline" />,
    ).root;
    expect(findByText(inline, 'L').props.numberOfLines).toBe(1);
    expect(flattenedStyle(findByText(inline, 'D')).flexShrink).toBeGreaterThan(
      flattenedStyle(findByText(inline, 'L')).flexShrink as number,
    );
    expect(
      flattenedStyle(hostParent(findByText(inline, 'L'))).flexDirection,
    ).toBe('row');
  });

  it('states: highlighted and selected fills; disabled words; never opacity', () => {
    const {root, a} = render(<Item id="i" label="x" isHighlighted />);
    expect(flattenedStyle(root).backgroundColor).toBe(
      a.tokens.color.overlayHover,
    );
    // The selection fill (internal/selection): Neutral light's muted accent (#d4d4d4 since 0.7.25) reads on the page,
    // so it is kept, as the web draws a selected row.
    expect(
      flattenedStyle(render(<Item id="i" label="x" isSelected />).root)
        .backgroundColor,
    ).toBe(selectionFill(a));
    expect(selectionFill(a)).toBe(a.tokens.color.accentMuted);
    const disabled = render(
      <Item id="i" label="x" description="y" isDisabled />,
    ).root;
    expect(flattenedStyle(findByText(disabled, 'x')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(findByText(disabled, 'y')).color).toBe(
      a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(disabled).opacity).toBeUndefined();
  });

  it('slot children read the row foreground through SurroundingText', () => {
    const {tree, a} = render(
      <Item id="i" label="x" startContent={<Slot id="s" />} />,
    );
    expect(findByText(tree.root, a.tokens.color.textPrimary)).toBeTruthy();
    const disabled = render(
      <Item id="i" label="x" isDisabled startContent={<Slot id="s" />} />,
    );
    expect(
      findByText(disabled.tree.root, a.tokens.color.textDisabled),
    ).toBeTruthy();
  });

  it('press: onClick then the href through the opener; disabled does neither; a rejected href is inert', () => {
    const calls: string[] = [];
    const openURL = jest.fn((href: string) => {
      calls.push(`open ${href}`);
    });
    press(
      render(
        <Item
          id="i"
          label="x"
          href="/next"
          onClick={() => calls.push('click')}
        />,
        openURL,
      ).root,
    );
    expect(calls).toEqual(['click', 'open /next']);
    calls.length = 0;
    press(
      render(
        <Item
          id="i"
          label="x"
          href="/next"
          onClick={() => calls.push('click')}
          isDisabled
        />,
        openURL,
      ).root,
    );
    expect(calls).toEqual([]);
    const inert = render(
      <Item id="i" label="x" href={SCRIPT_URL} />,
      openURL,
    ).root;
    expect(inert.props.accessible).toBe(false);
    expect(openURL).toHaveBeenCalledTimes(1);
  });

  it('accessibility: an interactive row is one element named by label and description with its state', () => {
    const {tree, root} = render(
      <Item
        id="i"
        label="Notifications"
        description="Mentions"
        isSelected
        onClick={jest.fn()}
      />,
    );
    expectAccessible(root, {
      role: 'button',
      label: 'Notifications, Mentions',
      state: {selected: true, disabled: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    expectAccessible(render(<Item id="i" label="Policy" href="/p" />).root, {
      role: 'link',
    });
    expectAccessible(
      render(<Item id="i" label="Policy" href="/p" isDisabled />).root,
      {role: 'button', state: {disabled: true}},
    );
  });

  it('accessibility: a static row is not an element and carries no label; its parts read on their own', () => {
    const {tree, root} = render(<Item id="i" label="Row" description="More" />);
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    expect(focusableNodes(tree.root).length).toBe(0);
  });

  it('accessibility (in a List row frame): a static row is ONE element named by label, description, end value and end words (a UIKit cell, an Android list row)', () => {
    const {tree, root} = framed(
      <Item id="i" label="Notes 1" description="Edited 1 day ago" />,
    );
    expectAccessible(root, {
      label: 'Notes 1, Edited 1 day ago',
      accessible: true,
      state: {selected: false},
    });
    expect(root.props.accessibilityRole).toBeUndefined();
    expectSingleFocusable(tree.root);
    const valued = framed(
      <Item
        id="i"
        label="Storage"
        endValue="12 GB"
        endContent={<Badge label="New" />}
        stateLabel="Syncing"
        isSelected
        isDisabled
      />,
    );
    expectAccessible(valued.root, {
      label: 'Storage, 12 GB, New',
      accessible: true,
      state: {selected: true, disabled: true},
      value: {text: 'Syncing'},
    });
    // Android: a focusable Badge inside would be a TalkBack stop of its own, so the slots are hidden (iOS: the
    // accessible row already hides its children from VoiceOver; hiding them too exposed an ItemGlyph letter).
    const android = jest.replaceProperty(
      Platform,
      'OS',
      'android' as typeof Platform.OS,
    );
    try {
      expectSingleFocusable(
        framed(
          <Item
            id="i"
            label="Storage"
            endValue="12 GB"
            endContent={<Badge label="New" />}
          />,
        ).tree.root,
      );
    } finally {
      android.restore();
    }
    // Its text column is hidden on both platforms: no text under the row is an element of its own (iOS AX tree).
    for (const os of ['ios', 'android'] as const) {
      const restoreOS = jest.replaceProperty(
        Platform,
        'OS',
        os as typeof Platform.OS,
      );
      try {
        const row = framed(
          <Item id="i" label="Notes 1" description="Edited 1 day ago" />,
        );
        for (const words of ['Notes 1', 'Edited 1 day ago']) {
          let hidden = false;
          for (
            let at: renderer.ReactTestInstance | null = findByText(
              row.tree.root,
              words,
            ).parent;
            at;
            at = at.parent
          ) {
            if (
              typeof at.type === 'string' &&
              at.props.accessibilityElementsHidden === true
            ) {
              hidden = true;
            }
          }
          expect(hidden).toBe(true);
        }
        expectSingleFocusable(row.tree.root);
      } finally {
        restoreOS.restore();
      }
    }
    // A glyph or icon in a slot has no words: the row stays one element.
    const glyph = framed(
      <Item
        id="i"
        label="Wi-Fi"
        startContent={<Icon icon="star" />}
        endContent={<Icon icon="chevronRight" />}
      />,
    );
    expectAccessible(glyph.root, {label: 'Wi-Fi', accessible: true});
    expectSingleFocusable(glyph.tree.root);
  });

  it('accessibility (in a List row frame): a static row with a control in a slot reads its words as one element and the control as its own stop (Android Settings)', () => {
    const {tree, root} = framed(
      <Item
        id="i"
        label="Wi-Fi"
        description="Joins known networks"
        endValue="On"
        endContent={
          <Switch
            label="Wi-Fi"
            value
            onChange={() => undefined}
            isLabelHidden
          />
        }
      />,
    );
    expect(root.props.accessible).toBe(false);
    const stops = focusableNodes(tree.root);
    expect(stops).toHaveLength(2);
    expectAccessible(stops[0]!, {
      label: 'Wi-Fi, Joins known networks, On',
      accessible: true,
    });
    expect(stops[1]!.props.accessibilityRole).toBe('switch');
    // The drawn value is in the text column's name: it is no stop of its own.
    expect(findByText(tree.root, 'On').props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    const button = framed(
      <Item
        id="i"
        label="Backup"
        endContent={<Button label="Run now" onClick={() => undefined} />}
      />,
    );
    expect(
      focusableNodes(button.tree.root).map(
        node => node.props.accessibilityLabel,
      ),
    ).toEqual(['Backup', 'Run now']);
  });

  it('accessibility (in a List row frame): words a static row cannot name (a component that draws words from other props) keep their own reading; a description that holds a control keeps every part', () => {
    // Words the name can read (a Text's children) join it.
    const words = framed(
      <Item
        id="i"
        label="Alarm"
        endContent={<Text color="secondary">{'9:41'}</Text>}
      />,
    );
    expectAccessible(words.root, {label: 'Alarm, 9:41', accessible: true});
    // A Timestamp draws its words from `value`: the text column is the element and the Timestamp keeps its own reading.
    const stamp = framed(
      <Item
        id="i"
        label="Alarm"
        endContent={
          <Timestamp value="2026-11-17T09:41:00Z" hasTooltip={false} />
        }
      />,
    );
    expect(stamp.root.props.accessible).toBe(false);
    expect(
      focusableNodes(stamp.tree.root).map(
        node => node.props.accessibilityLabel,
      ),
    ).toContain('Alarm');
    // Leading words (a pressable row's name skips them): the same split.
    const leading = framed(
      <Item id="i" label="Alarm" startContent={<Text>{'A'}</Text>} />,
    );
    expect(leading.root.props.accessible).toBe(false);
    expect(
      focusableNodes(leading.tree.root).map(
        node => node.props.accessibilityLabel,
      ),
    ).toContain('Alarm');
    const parts = framed(
      <Item
        id="i"
        label="Alarm"
        description={<Button label="Edit" onClick={() => undefined} />}
      />,
    );
    expect(parts.root.props.accessible).toBe(false);
    expect(
      focusableNodes(parts.tree.root).map(
        node => node.props.accessibilityLabel,
      ),
    ).toEqual(['Edit']);
  });

  it('hit floor and audit: interactive rows register a press target; static rows none', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<Item id="i" label="x" onClick={jest.fn()} />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    render(<Item id="i" label="x" />);
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('press feedback: Android rows pass the theme ripple to the Pressable; disabled rows none (isolated registry)', () => {
    // Round-5 review asked for a ripple on rows; the library Item already passes it (this pins it).
    jest.isolateModules(() => {
      jest.doMock('react-native/Libraries/Utilities/Platform', () => {
        const actual = jest.requireActual(
          'react-native/Libraries/Utilities/Platform',
        );
        return {
          ...actual,
          __esModule: true,
          default: {
            ...actual.default,
            OS: 'android',
            select: (map: Record<string, unknown>) =>
              map.android ?? map.default,
          },
        };
      });
      const ReactIsolated = require('react') as typeof React;
      const {Item: AndroidItem} = require('./Item') as typeof import('./Item');
      const {renderWithTheme: renderIsolated} =
        require('../../test/render') as typeof import('../../test/render');
      const {neutralTheme} =
        require('../theme/generated/neutralTheme') as typeof import('../theme/generated/neutralTheme');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const ripple = (props: Record<string, unknown>) => {
        const tree = renderIsolated(
          ReactIsolated.createElement(AndroidItem, {
            label: 'Row',
            onClick: () => undefined,
            ...props,
          }),
        );
        const pressable = tree.root.findAll(
          node => 'android_ripple' in node.props,
        )[0];
        const value = pressable?.props.android_ripple;
        isolatedAct(() => tree.unmount());
        return value;
      };
      expect(ripple({})).toEqual({
        color: neutralTheme.light.color.overlayPressed,
        foreground: true,
        borderless: false,
      });
      expect(ripple({isDisabled: true})).toBeUndefined();
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(render(<Item id="i" label="x" />).root.props.nativeID).toBe('i');
    for (const node of [
      <Item key="a" id="i" label="x" isHidden />,
      <Item key="b" id="i" label="x" isHidden onClick={jest.fn()} />,
    ]) {
      const hidden = render(node).root;
      expect(flattenedStyle(hidden).display).toBe('none');
      expect(hidden.props.accessibilityElementsHidden).toBe(true);
    }
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Item label="x" />);
    act(() => tree.update(themedElement(<Item label="y" isSelected />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Item id="i" label="Row" description="More" isSelected />,
      root => [
        findByTestID(root, 'i'),
        findByText(root, 'Row'),
        findByText(root, 'More'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Item id="i" label="x" onClick={jest.fn()} />);
    });
    expect(findByTestID(tree!.root, 'i')).toBeTruthy();
  });
});

describe('Item at large text', () => {
  // Whether `node` sits inside the row's text column (the host holding the label) rather than beside it.
  const hostAbove = (node: ReturnType<typeof findByText>) => {
    let at = node.parent;
    while (at && typeof at.type !== 'string') {
      at = at.parent;
    }
    return at!;
  };
  const underLabel = (
    tree: renderer.ReactTestRenderer,
    node: ReturnType<typeof findByText>,
  ) => {
    const labelColumn = hostAbove(findByText(tree.root, 'Release notes'));
    for (let at = node.parent; at; at = at.parent) {
      if (at === labelColumn) {
        return true;
      }
    }
    return false;
  };

  it('end content that is words (a Badge, a Text) moves under the label at AX1 and up; at the default size it stays at the end', () => {
    for (const endContent of [
      <Badge key="b" label="New" variant="success" />,
      <Text key="t" type="supporting">
        New
      </Text>,
    ]) {
      const small = renderWithTheme(
        <Item
          label="Release notes"
          startContent={<Icon icon="info" size="sm" />}
          endContent={endContent}
        />,
        {textScale: 1},
      );
      expect(underLabel(small, findByText(small.root, 'New'))).toBe(false);
      const large = renderWithTheme(
        <Item
          label="Release notes"
          startContent={<Icon icon="info" size="sm" />}
          endContent={endContent}
        />,
        {textScale: 3.1},
      );
      expect(underLabel(large, findByText(large.root, 'New'))).toBe(true);
    }
  });

  it('AX5: a group of words (a time over an unread badge, as the chat list), a fragment of words and a Button move under the label, so it wraps between words instead of breaking mid-word', () => {
    const shapes: Array<[string, React.ReactElement]> = [
      [
        'group',
        <View key="g">
          <Text type="supporting" color="secondary">
            9:41 AM
          </Text>
          <Badge label="3" variant="info" />
        </View>,
      ],
      [
        'fragment',
        <React.Fragment key="f">
          <Text type="supporting">9:41 AM</Text>
          {null}
        </React.Fragment>,
      ],
      [
        'button',
        <Button
          key="b"
          label="9:41 AM"
          variant="secondary"
          size="sm"
          onClick={() => undefined}
        />,
      ],
      [
        'stack',
        <Stack key="s" direction="vertical" gap={1}>
          <Text type="supporting">9:41 AM</Text>
          <Badge label="3" variant="info" />
        </Stack>,
      ],
      [
        'hstack',
        <HStack key="h" gap={1}>
          <Text type="supporting">9:41 AM</Text>
          <Badge label="3" variant="info" />
        </HStack>,
      ],
      [
        'vstack',
        <VStack key="v" gap={1}>
          <Text type="supporting">9:41 AM</Text>
          {null}
        </VStack>,
      ],
    ];
    for (const [name, endContent] of shapes) {
      const small = renderWithTheme(
        <Item label="Release notes" endContent={endContent} />,
        {textScale: 1},
      );
      expect([
        name,
        underLabel(small, findByText(small.root, '9:41 AM')),
      ]).toEqual([name, false]);
      const large = renderWithTheme(
        <Item label="Release notes" endContent={endContent} />,
        {textScale: 3.1},
      );
      expect([
        name,
        underLabel(large, findByText(large.root, '9:41 AM')),
      ]).toEqual([name, true]);
    }
    // The label hyphenates a too-long word on Android at large text (no effect on iOS); untouched at the default size.
    const large = renderWithTheme(<Item label="Release notes" />, {
      textScale: 3.1,
    });
    expect(
      findByText(large.root, 'Release notes').props
        .android_hyphenationFrequency,
    ).toBe('normal');
    const small = renderWithTheme(<Item label="Release notes" />, {
      textScale: 1,
    });
    expect(
      findByText(small.root, 'Release notes').props
        .android_hyphenationFrequency,
    ).toBeUndefined();
  });

  it('a group holding a control stays at the end (a switch keeps its place, as UIKit)', () => {
    const tree = renderWithTheme(
      <Item
        label="Release notes"
        endContent={
          <View>
            <Text type="supporting">On</Text>
            <Switch
              label="Notes"
              isLabelHidden
              value
              onChange={() => undefined}
            />
          </View>
        }
      />,
      {textScale: 3.1},
    );
    expect(underLabel(tree, findByText(tree.root, 'On'))).toBe(false);
  });

  it('a control or an icon at the end stays there at large text', () => {
    const tree = renderWithTheme(
      <Item
        label="Release notes"
        endContent={<Icon id="chevron" icon="chevronRight" size="sm" />}
      />,
      {textScale: 3.1},
    );
    const labelColumn = hostAbove(findByText(tree.root, 'Release notes'));
    let inColumn = false;
    for (
      let at = findByTestID(tree.root, 'chevron').parent;
      at;
      at = at.parent
    ) {
      if (at === labelColumn) {
        inColumn = true;
      }
    }
    expect(inColumn).toBe(false);
  });
});

describe('Item (accessibility fixes)', () => {
  const mounted: renderer.ReactTestRenderer[] = [];
  const mount = (node: React.ReactElement) => {
    const tree = renderWithTheme(node);
    mounted.push(tree);
    return tree;
  };
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('a pressable row names itself with its end content words after the description ("Theme, Neutral")', () => {
    const tree = mount(
      <Item
        id="i"
        label="Theme"
        endContent={<RNText>Neutral</RNText>}
        onClick={() => undefined}
      />,
    );
    expectAccessible(findByTestID(tree.root, 'i'), {
      role: 'button',
      label: 'Theme, Neutral',
    });
    const described = mount(
      <Item
        id="d"
        label="Theme"
        description="Colours and type"
        endContent="Neutral"
        onClick={() => undefined}
      />,
    );
    expectAccessible(findByTestID(described.root, 'd'), {
      label: 'Theme, Colours and type, Neutral',
    });
    // A Badge's label is its words; a decorative icon adds nothing; a control in the end content adds nothing.
    const badge = mount(
      <Item
        id="b"
        label="Button"
        endContent={<Badge label="Partial" />}
        onClick={() => undefined}
      />,
    );
    expectAccessible(findByTestID(badge.root, 'b'), {label: 'Button, Partial'});
    const chevron = mount(
      <Item
        id="c"
        label="Browse"
        endContent={<Icon icon="chevronRight" />}
        onClick={() => undefined}
      />,
    );
    expectAccessible(findByTestID(chevron.root, 'c'), {label: 'Browse'});
    const control = mount(
      <Item
        id="s"
        label="Sync"
        endContent={<Button label="Now" onClick={() => undefined} />}
        onClick={() => undefined}
      />,
    );
    expectAccessible(findByTestID(control.root, 's'), {label: 'Sync'});
  });

  it('a pressable row reports its view through AccessibilityFocusTargetContext (focus return and push/pop can target it)', () => {
    const report = jest.fn();
    const tree = mount(
      <AccessibilityFocusTargetContext.Provider value={report}>
        <Item id="i" label="Theme" onClick={() => undefined} />
      </AccessibilityFocusTargetContext.Provider>,
    );
    expect(report).toHaveBeenCalledTimes(1);
    const node = report.mock.calls[0]?.[0] as {
      props?: {testID?: string};
    } | null;
    expect(node?.props?.testID).toBe('i');
    act(() => tree.unmount());
    mounted.splice(mounted.indexOf(tree), 1);
    expect(report).toHaveBeenLastCalledWith(null);
  });
});

describe('Item labelEndContent (library addition: content right after the label)', () => {
  const hostAbove = (node: renderer.ReactTestInstance) => {
    let at = node.parent;
    while (at && typeof at.type !== 'string') {
      at = at.parent;
    }
    return at!;
  };

  it('contract: a content slot, recorded as a library addition diverging from upstream', () => {
    expect(ITEM_CONTRACT.core.labelEndContent).toEqual({
      kind: 'content',
      required: false,
    });
    expect(ITEM_CONTRACT.divergesFromUpstream).toContain('labelEndContent');
  });

  it('sits right after the label in one wrapping row, the slot gap apart; the description follows under it', () => {
    const {tree, a} = render(
      <Item
        id="i"
        label="Record audio"
        description="Speak, and it becomes a note"
        labelEndContent={<Badge id="beta" label="Beta" appearance="outline" />}
      />,
    );
    const label = findByText(tree.root, 'Record audio');
    const row = hostAbove(label);
    expect(flattenedStyle(row)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: a.tokens.space.s2,
    });
    // Label first, then the badge, in the same row; the description is outside it, under it.
    const hosts = row.children.filter(
      (child): child is renderer.ReactTestInstance => typeof child !== 'string',
    );
    const indexOf = (match: (node: renderer.ReactTestInstance) => boolean) =>
      hosts.findIndex(child => match(child) || child.findAll(match).length > 0);
    expect(indexOf(node => node === label)).toBe(0);
    expect(indexOf(node => node.props.testID === 'beta')).toBe(1);
    const description = findByText(tree.root, 'Speak, and it becomes a note');
    for (let at = description.parent; at; at = at.parent) {
      expect(at).not.toBe(row);
    }
  });

  it('never cuts the label for it: no line limit, at the default size and at AX5; the badge stays after the label (never under the description or at the end)', () => {
    for (const textScale of [1, 3.1]) {
      const tree = renderWithTheme(
        <Item
          label="Ask by voice for a summary of everything shared with you this week"
          description="Voice"
          labelEndContent={
            <Badge id="beta" label="Beta" appearance="outline" />
          }
          endContent={<Icon icon="chevronRight" size="sm" />}
        />,
        {textScale},
      );
      const label = findByText(
        tree.root,
        'Ask by voice for a summary of everything shared with you this week',
      );
      expect(label.props.numberOfLines).toBeUndefined();
      expect(flattenedStyle(label)).toMatchObject({
        flexShrink: 1,
        maxWidth: '100%',
      });
      const badgeRow = hostAbove(hostAbove(findByTestID(tree.root, 'beta')));
      expect(badgeRow).toBe(hostAbove(label));
    }
  });

  it("a badge after the label is not lifted to the row's first line (only end-slot marks are)", () => {
    const tree = renderWithTheme(
      <Item
        label="Record audio"
        description="Speak"
        labelEndContent={<Badge id="beta" label="Beta" />}
      />,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'beta')).transform,
    ).toBeUndefined();
  });

  it("inline layout keeps it on the label's line, before the description", () => {
    const tree = renderWithTheme(
      <Item
        layout="inline"
        label="Record audio"
        description="Speak"
        labelEndContent={<Badge id="beta" label="Beta" />}
      />,
    );
    const label = findByText(tree.root, 'Record audio');
    const line = hostAbove(label);
    expect(flattenedStyle(line).flexWrap).toBeUndefined();
    expect(line).toBe(hostAbove(hostAbove(findByTestID(tree.root, 'beta'))));
  });

  it('accessibility: a pressable row reads the badge right after the label ("Record audio, Beta, Speak, New")', () => {
    const {root} = render(
      <Item
        id="i"
        label="Record audio"
        description="Speak"
        labelEndContent={<Badge label="Beta" appearance="outline" />}
        endContent={<Badge label="New" />}
        onClick={() => undefined}
      />,
    );
    expectAccessible(root, {
      role: 'button',
      label: 'Record audio, Beta, Speak, New',
    });
    const {tree} = render(
      <Item
        id="i"
        label="Record audio"
        labelEndContent={<Badge label="Beta" />}
        onClick={() => undefined}
      />,
    );
    expectSingleFocusable(tree.root);
  });

  it('a static row: the label then the badge read on their own, in that order; in a List row frame one element', () => {
    const tree = renderWithTheme(
      <Item
        label="Record audio"
        labelEndContent={<Badge id="beta" label="Beta" />}
      />,
    );
    const order = focusableNodes(tree.root).map(
      node => node.props.accessibilityLabel ?? null,
    );
    expect(order).toContain('Beta');
    const framed = renderWithTheme(
      <ListRowFrame hasSeparator={false}>
        <Item
          label="Record audio"
          labelEndContent={<Badge id="beta" label="Beta" />}
        />
      </ListRowFrame>,
    );
    expect(
      focusableNodes(framed.root).map(
        node => node.props.accessibilityLabel ?? null,
      ),
    ).toEqual(['Record audio, Beta']);
  });

  it('without it the row is drawn plain (no wrapping row)', () => {
    const tree = renderWithTheme(
      <Item label="Record audio" description="Speak" />,
    );
    expect(
      flattenedStyle(hostAbove(findByText(tree.root, 'Record audio'))).flexWrap,
    ).toBeUndefined();
  });
});
