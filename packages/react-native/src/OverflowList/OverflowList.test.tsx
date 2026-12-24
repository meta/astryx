// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * OverflowList. These tests check what the view tree sets (which items show, the indicator, callbacks), not what a
 * device lays out: Jest's host views never lay out, so the widths are fed through the onLayout handlers by hand.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {Button} from '../Button/Button';
import {fitCount} from './internal/fit';
import {OverflowList, type OverflowListProps} from './OverflowList';
import {OVERFLOW_LIST_CONTRACT} from './OverflowList.contract';
import {examples} from './OverflowList.examples';

const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
const mount = (node: React.ReactElement) => track(renderWithTheme(node));
function bareRender(node: React.ReactElement): void {
  let bare!: ReactTestRenderer;
  act(() => {
    bare = renderer.create(node);
  });
  expect(bare.toJSON()).not.toBeNull();
  act(() => bare.unmount());
}
const cleanup = () => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
};
const LABELS = ['One', 'Two', 'Three', 'Four', 'Five'];
const element = (
  props: Partial<OverflowListProps> = {},
  onPress?: (label: string) => void,
) => (
  <OverflowList id="o" gap={0} {...props}>
    {LABELS.map(label => (
      <Button
        key={label}
        id={label}
        label={label}
        {...(onPress ? {onClick: () => onPress(label)} : null)}
      />
    ))}
  </OverflowList>
);
const layout = (node: ReactTestInstance, width: number) =>
  act(() =>
    node.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 40}},
    }),
  );
/** Feeds widths: every item 100, the indicator 40, the available width `available`. */
function measure(
  tree: ReactTestRenderer,
  available: number,
  behavior: 'observeSelf' | 'observeParent' = 'observeSelf',
): void {
  LABELS.forEach((_, index) =>
    layout(findByTestID(tree.root, `o-ruler-${index}`), 100),
  );
  layout(findByTestID(tree.root, 'o-ruler-indicator'), 40);
  const target =
    behavior === 'observeParent'
      ? findByTestID(tree.root, 'o')
      : (findByTestID(tree.root, 'o').children[0] as ReactTestInstance);
  layout(target, available);
}
const shown = (tree: ReactTestRenderer) =>
  LABELS.filter(label => {
    const ruler = findByTestID(tree.root, 'o-ruler');
    return tree.root
      .findAll(
        node => node.props.testID === label && typeof node.type === 'string',
      )
      .some(node => {
        for (
          let parent: ReactTestInstance | null = node;
          parent;
          parent = parent.parent
        ) {
          if (parent === ruler) {
            return false;
          }
        }
        return true;
      });
  });

describe('OverflowList', () => {
  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (gap 2, minVisibleItems 0, collapse from end, observe self); xstyle web-only, overflowRenderer offered', () => {
    const core = OVERFLOW_LIST_CONTRACT.core;
    expect([
      core.gap?.default,
      core.minVisibleItems?.default,
      core.collapseFrom?.default,
      core.behavior?.default,
    ]).toEqual([2, 0, 'end', 'observeSelf']);
    expect(OVERFLOW_LIST_CONTRACT.webOnly).toEqual(['xstyle']);
    expect(OVERFLOW_LIST_CONTRACT.divergesFromUpstream).toEqual([
      'overflowRenderer',
    ]);
  });

  it('the indicator keeps its width when minVisibleItems forces more than fits: the shown items shrink instead', () => {
    const tree = mount(element({minVisibleItems: 2}));
    measure(tree, 180);
    expect(shown(tree)).toEqual(['One', 'Two']);
    const ruler = findByTestID(tree.root, 'o-ruler');
    // The item's slot in the row: the nearest host View above it that sets flexShrink, outside the invisible ruler.
    const slotOf = (found: ReactTestInstance) => {
      for (
        let node: ReactTestInstance | null = found.parent;
        node;
        node = node.parent
      ) {
        if (node === ruler) {
          return null;
        }
        if (
          typeof node.type === 'string' &&
          flattenedStyle(node).flexShrink !== undefined
        ) {
          return flattenedStyle(node);
        }
      }
      return null;
    };
    const slots = (match: (node: ReactTestInstance) => boolean) =>
      tree.root
        .findAll(node => typeof node.type === 'string' && match(node))
        .map(slotOf)
        .filter(slot => slot !== null);
    for (const label of ['One', 'Two']) {
      expect(slots(node => node.props.testID === label)[0]).toMatchObject({
        flexShrink: 1,
        minWidth: 0,
      });
    }
    expect(
      slots(node => node.props.accessibilityLabel === '3 more')[0]?.flexShrink,
    ).toBe(0);
    expect(
      findAllByRole(tree.root, 'button').some(
        node => node.props.accessibilityLabel === '3 more',
      ),
    ).toBe(true);
  });

  it('fitCount packs in order with the indicator, honours rows, floor and cap', () => {
    const widths = [100, 100, 100, 100, 100];
    const base = {
      widths,
      indicator: 40,
      gap: 0,
      rows: 1,
      floor: 0,
      cap: 5,
      fromEnd: true,
    };
    expect(fitCount({...base, available: 500})).toBe(5);
    expect(fitCount({...base, available: 499})).toBe(4);
    expect(fitCount({...base, available: 340})).toBe(3);
    expect(fitCount({...base, available: 339})).toBe(2);
    expect(fitCount({...base, available: 240, rows: 2})).toBe(4);
    expect(fitCount({...base, available: 10, floor: 2})).toBe(2);
    expect(fitCount({...base, available: 500, cap: 2})).toBe(2);
    expect(fitCount({...base, available: 345, gap: 2})).toBe(2);
    expect(fitCount({...base, available: 346, gap: 2})).toBe(3);
  });

  it('before layout every item shows; after layout the overflow collapses into a "<n> more" menu at the end', () => {
    const tree = mount(element());
    expect(shown(tree)).toEqual(LABELS);
    expect(queryByTestID(tree.root, 'o-more')).toBeNull();
    measure(tree, 340);
    expect(shown(tree)).toEqual(['One', 'Two', 'Three']);
    expectAccessible(findByTestID(tree.root, 'o-more'), {
      role: 'button',
      label: '2 more',
    });
  });

  it('the indicator’s menu lists the collapsed items by label and runs their onClick', () => {
    const pressed: string[] = [];
    const tree = mount(element({}, label => pressed.push(label)));
    measure(tree, 340);
    press(findByTestID(tree.root, 'o-more'));
    expect(
      findAllByRole(findByTestID(tree.root, 'o-more-menu'), 'menuitem').map(
        row => row.props.accessibilityLabel,
      ),
    ).toEqual(['Four', 'Five']);
    press(findByText(findByTestID(tree.root, 'o-more-menu'), 'Five'));
    expect(pressed).toEqual(['Five']);
  });

  it('collapseFrom="start" keeps the last items and puts the indicator first', () => {
    const tree = mount(element({collapseFrom: 'start'}));
    measure(tree, 340);
    expect(shown(tree)).toEqual(['Three', 'Four', 'Five']);
  });

  it('minVisibleItems, maxVisibleItems and maxRows bound the count', () => {
    const floor = mount(element({minVisibleItems: 2}));
    measure(floor, 50);
    expect(shown(floor)).toEqual(['One', 'Two']);
    const cap = mount(element({maxVisibleItems: 2}));
    measure(cap, 1000);
    expect(shown(cap)).toEqual(['One', 'Two']);
    const rows = mount(element({maxRows: 2}));
    measure(rows, 240);
    expect(shown(rows)).toEqual(['One', 'Two', 'Three', 'Four']);
  });

  it('onOverflowChange reports membership changes only: the collapsed items, then [] once it widens', () => {
    const onOverflowChange = jest.fn();
    const tree = mount(element({onOverflowChange}));
    measure(tree, 1000);
    expect(onOverflowChange).not.toHaveBeenCalled();
    layout(findByTestID(tree.root, 'o').children[0] as ReactTestInstance, 340);
    expect(onOverflowChange).toHaveBeenCalledTimes(1);
    expect(
      onOverflowChange.mock.calls[0]?.[0].map(
        (item: {index: number}) => item.index,
      ),
    ).toEqual([3, 4]);
    layout(findByTestID(tree.root, 'o').children[0] as ReactTestInstance, 341);
    expect(onOverflowChange).toHaveBeenCalledTimes(1);
    layout(findByTestID(tree.root, 'o').children[0] as ReactTestInstance, 1000);
    expect(onOverflowChange).toHaveBeenLastCalledWith([]);
  });

  it('observeParent measures the outer box while the row hugs its items', () => {
    const tree = mount(element({behavior: 'observeParent'}));
    measure(tree, 340, 'observeParent');
    expect(shown(tree)).toEqual(['One', 'Two', 'Three']);
    expect(
      flattenedStyle(
        findByTestID(tree.root, 'o').children[0] as ReactTestInstance,
      ),
    ).toMatchObject({alignSelf: 'flex-start'});
  });

  it('the ruler is hidden from touches and screen readers; the root is not an element', () => {
    const tree = mount(element());
    const ruler = findByTestID(tree.root, 'o-ruler');
    expect(ruler.props.pointerEvents).toBe('none');
    expect(ruler.props.accessibilityElementsHidden).toBe(true);
    expect(ruler.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(findByTestID(tree.root, 'o').props.accessible).toBe(false);
  });

  it('base props on the root; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    expect(findByTestID(tree.root, 'o').props.nativeID).toBe('o');
    expect(flattenedStyle(findByTestID(tree.root, 'o'))).toMatchObject({
      display: 'none',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme for its gap (two themes) and renders with no provider', () => {
    expectTwoThemes(element({gap: 3}), root => [
      findByTestID(root, 'o').children[0] as ReactTestInstance,
    ]);
    bareRender(element());
  });
});

describe('OverflowList overflowRenderer (demo-board gap)', () => {
  it("draws the caller's indicator from the collapsed items instead of the MoreMenu", () => {
    const seen: number[][] = [];
    const tree = renderWithTheme(
      <OverflowList
        id="tags"
        overflowRenderer={hidden => {
          seen.push(hidden.map(item => item.index));
          return <RNText testID="plus">{`+${hidden.length}`}</RNText>;
        }}>
        <RNText>One</RNText>
        <RNText>Two</RNText>
      </OverflowList>,
    );
    // The ruler measures the indicator with every item collapsed.
    expect(seen[0]).toEqual([0, 1]);
    expect(
      tree.root.findAll(node => node.props.testID === 'tags-more'),
    ).toHaveLength(0);
  });
});
