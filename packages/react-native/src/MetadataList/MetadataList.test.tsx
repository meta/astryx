// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MetadataList. These tests check what the view tree sets (layout, label placement, collapse, roles), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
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
  press,
  queryByTestID,
} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {multiColumnCount, resolveLabelPosition} from './internal/context';
import {EN_US_STRINGS} from '../i18n/strings';
import {MetadataList} from './MetadataList';
import {METADATA_LIST_CONTRACT} from './MetadataList.contract';
import {examples} from './MetadataList.examples';
import {MetadataListItem} from './MetadataListItem';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function entries(count: number) {
  return Array.from({length: count}, (_, index) => (
    <MetadataListItem key={index} id={`e${index}`} label={`Key ${index}`}>
      {`Value ${index}`}
    </MetadataListItem>
  ));
}

/** The host View that holds the entries (the parent of the first entry). */
function entryBox(root: ReactTestInstance): ReactTestInstance {
  let node = findByTestID(root, 'e0').parent;
  while (node && typeof node.type !== 'string') {
    node = node.parent;
  }
  return node!;
}

describe('MetadataList', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; a numeric column count and CSS label widths are not offered', () => {
    const core = METADATA_LIST_CONTRACT.core;
    expect([core.columns?.default, core.orientation?.default]).toEqual([
      'single',
      'vertical',
    ]);
    expect(core.columns?.values).toEqual(['multi', 'single']);
    expect(METADATA_LIST_CONTRACT.typeOverrides).toEqual(['columns', 'label']);
  });

  it('label position: start for a vertical single column, top for multi or horizontal; an explicit position wins except horizontally', () => {
    expect(resolveLabelPosition('vertical', 'single', undefined)).toBe('start');
    expect(resolveLabelPosition('vertical', 'multi', undefined)).toBe('top');
    expect(resolveLabelPosition('vertical', 'multi', 'start')).toBe('start');
    expect(resolveLabelPosition('horizontal', 'single', 'start')).toBe('top');
    const {tree} = render(<MetadataList>{entries(1)}</MetadataList>);
    expect(flattenedStyle(findByTestID(tree.root, 'e0')).flexDirection).toBe(
      'row',
    );
    const top = render(
      <MetadataList label={{position: 'top'}}>{entries(1)}</MetadataList>,
    ).tree;
    expect(flattenedStyle(findByTestID(top.root, 'e0')).flexDirection).toBe(
      'column',
    );
  });

  it('large text (AX1 and above): labels stack over their values, so a long label word never runs into its value (A3 #16)', () => {
    const at = (textScale: number, node: React.ReactElement) =>
      renderWithTheme(node, {textScale});
    // Below the threshold the start column stays (a label column with a gutter beside the value).
    expect(
      flattenedStyle(
        findByTestID(
          at(1.59, <MetadataList>{entries(1)}</MetadataList>).root,
          'e0',
        ),
      ).flexDirection,
    ).toBe('row');
    for (const textScale of [1.6, 3.1]) {
      const list = at(
        textScale,
        <MetadataList label={{position: 'start', width: 140}}>
          {entries(2)}
        </MetadataList>,
      );
      const entry = findByTestID(list.root, 'e0');
      expect(flattenedStyle(entry).flexDirection).toBe('column');
      // The label box takes no fixed column width once it is on top.
      let box: ReactTestInstance | null = findByText(entry, 'Key 0').parent!;
      while (box && typeof box.type !== 'string') {
        box = box.parent;
      }
      expect(flattenedStyle(box!).width).toBeUndefined();
      expect(flattenedStyle(box!).flexBasis).toBeUndefined();
      // The rows take the top-label spacing, and an item alone stacks too.
      expect(flattenedStyle(entryBox(list.root)).rowGap).toBe(
        flattenedStyle(
          entryBox(
            at(
              1,
              <MetadataList label={{position: 'top'}}>
                {entries(2)}
              </MetadataList>,
            ).root,
          ),
        ).rowGap,
      );
      expect(
        flattenedStyle(
          findByTestID(
            at(
              textScale,
              <MetadataListItem id="solo" label="Owner">
                Release team
              </MetadataListItem>,
            ).root,
            'solo',
          ),
        ).flexDirection,
      ).toBe('column');
    }
  });

  it('label.width sets the start label column in dp', () => {
    const {tree} = render(
      <MetadataList label={{width: 140}}>{entries(1)}</MetadataList>,
    );
    const label = findByText(findByTestID(tree.root, 'e0'), 'Key 0').parent!;
    let box: ReactTestInstance | null = label;
    while (box && typeof box.type !== 'string') {
      box = box.parent;
    }
    expect(flattenedStyle(box!).width).toBe(140);
  });

  it('orientation horizontal wraps entries in a row; multi fits columns to the measured width', () => {
    const {tree, a} = render(
      <MetadataList orientation="horizontal">{entries(2)}</MetadataList>,
    );
    expect(flattenedStyle(entryBox(tree.root))).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    expect(multiColumnCount(0, 200)).toBe(1);
    expect(multiColumnCount(450, 200)).toBe(2);
    const multi = render(
      <MetadataList columns="multi">{entries(3)}</MetadataList>,
    ).tree;
    let box = entryBox(multi.root);
    expect(flattenedStyle(box).width).toBe('100%');
    const outer = box.parent!.parent!;
    const row = outer.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function',
      {deep: true},
    )[0]!;
    act(() =>
      row.props.onLayout({
        nativeEvent: {
          layout: {x: 0, y: 0, width: a.scaled(200) * 3, height: 10},
        },
      }),
    );
    box = entryBox(multi.root);
    expect(flattenedStyle(box).width).toBe(`${100 / 3}%`);
  });

  it('maxNumOfItems collapses the rest behind a Show more / Show less button', () => {
    const {tree} = render(
      <MetadataList maxNumOfItems={2}>{entries(4)}</MetadataList>,
    );
    expect(queryByTestID(tree.root, 'e2')).toBeNull();
    const [toggle] = findAllByRole(tree.root, 'button');
    expect(findByText(tree.root, EN_US_STRINGS.showMore)).toBeTruthy();
    press(toggle!);
    expect(queryByTestID(tree.root, 'e3')).not.toBeNull();
    expect(findByText(tree.root, EN_US_STRINGS.showLess)).toBeTruthy();
    expect(
      findAllByRole(
        render(<MetadataList maxNumOfItems={4}>{entries(4)}</MetadataList>).tree
          .root,
        'button',
      ).length,
    ).toBe(0);
  });

  it('title renders first: words as a heading, other content as given', () => {
    const {tree} = render(
      <MetadataList title="Details">{entries(1)}</MetadataList>,
    );
    expect(findAllByRole(tree.root, 'header').length).toBe(1);
    const custom = render(
      <MetadataList title={<RNText>Custom</RNText>}>{entries(1)}</MetadataList>,
    ).tree;
    expect(findAllByRole(custom.root, 'header').length).toBe(0);
    expect(findByText(custom.root, 'Custom')).toBeTruthy();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<MetadataList id="m">{entries(1)}</MetadataList>).tree.root,
        'm',
      ).props.nativeID,
    ).toBe('m');
    const hidden = findByTestID(
      render(
        <MetadataList id="m" isHidden>
          {entries(1)}
        </MetadataList>,
      ).tree.root,
      'm',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<MetadataList>{entries(1)}</MetadataList>);
    act(() =>
      tree.update(themedElement(<MetadataList>{entries(2)}</MetadataList>)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<MetadataList id="m">{entries(2)}</MetadataList>, root => [
      entryBox(root),
      findByText(root, 'Key 0'),
      findByText(root, 'Value 0'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<MetadataList id="m">{entries(1)}</MetadataList>);
    });
    expect(findByTestID(tree!.root, 'm')).toBeTruthy();
  });
});
