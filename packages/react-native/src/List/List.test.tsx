// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List. These tests check what the view tree sets (layout, offsets, dividers, roles, the scroller choice), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {ScrollView, Text as RNText, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText, isHost} from '../../test/tree';
import {resetSlotWarnings} from '../internal/composition';
import {ContainerInsetContext} from '../internal/containerInset';
import {Item} from '../Item/Item';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {inlineOffsetFor} from './internal/context';
import {List} from './List';
import {LIST_CONTRACT} from './List.contract';
import {examples} from './List.examples';
import {ListItem} from './ListItem';

const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;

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

function rows(
  count: number,
  extra: Partial<React.ComponentProps<typeof ListItem>> = {},
) {
  return Array.from({length: count}, (_, index) => (
    <ListItem
      key={index}
      id={`row-${index}`}
      label={`Row ${index}`}
      {...extra}
    />
  ));
}

/** Host Views painted as a divider (the border colour fill at the border width). */
function dividers(root: ReactTestInstance, a: Astryx): ReactTestInstance[] {
  return root.findAll(
    node =>
      isHost(node) &&
      (node.type as unknown) === 'View' &&
      flattenedStyle(node).backgroundColor === a.border() &&
      flattenedStyle(node).height === a.tokens.size.borderWidth,
    {deep: true},
  );
}

/** The Item row inside a ListItem frame (the first host View laid out as a row). */
function itemRow(frame: ReactTestInstance): ReactTestInstance {
  return frame.findAll(
    node => isHost(node) && flattenedStyle(node).flexDirection === 'row',
    {deep: true},
  )[0]!;
}

describe('List', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; listStyle and start are web-only', () => {
    const core = LIST_CONTRACT.core;
    expect([
      core.density?.default,
      core.hasDividers?.default,
      core.edge?.default,
    ]).toEqual(['balanced', false, 'padded']);
    expect(LIST_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['listStyle', 'start', 'xstyle']),
    );
    expect(core.edgeCompensation?.values).toEqual(['inline']);
  });

  it('rows take the list density (Item padding: compact 4, balanced 8, spacious 12)', () => {
    const {tree, a} = render(<List>{rows(1)}</List>);
    expect(
      flattenedStyle(itemRow(findByTestID(tree.root, 'row-0'))).paddingVertical,
    ).toBe(a.tokens.space.s2);
    const compact = render(<List density="compact">{rows(1)}</List>).tree;
    expect(
      flattenedStyle(itemRow(findByTestID(compact.root, 'row-0')))
        .paddingVertical,
    ).toBe(a.tokens.space.s1);
    const spacious = render(<List density="spacious">{rows(1)}</List>).tree;
    expect(
      flattenedStyle(itemRow(findByTestID(spacious.root, 'row-0')))
        .paddingVertical,
    ).toBe(a.tokens.space.s3);
  });

  it("hasDividers draws one divider between rows: each row's own bottom line (auto, the default: the upper row decides), none under the last; an explicit full draws it above every row after the first", () => {
    const {tree, a} = render(<List hasDividers>{rows(3)}</List>);
    expect(dividers(tree.root, a).length).toBe(2);
    expect(dividers(findByTestID(tree.root, 'row-0'), a).length).toBe(1);
    expect(dividers(findByTestID(tree.root, 'row-2'), a).length).toBe(0);
    const full = render(
      <List hasDividers separatorInset="full">
        {rows(3)}
      </List>,
    ).tree;
    expect(dividers(findByTestID(full.root, 'row-0'), a).length).toBe(0);
    expect(dividers(findByTestID(full.root, 'row-1'), a).length).toBe(1);
    expect(dividers(render(<List>{rows(3)}</List>).tree.root, a).length).toBe(
      0,
    );
  });

  it('edge: offsets for padded, flush, outset and bleed, with and without a container', () => {
    expect(inlineOffsetFor('padded', 8, 16)).toBe(0);
    expect(inlineOffsetFor('flush', 8, null)).toBe(8);
    expect(inlineOffsetFor('outset', 8, null)).toBe(0);
    expect(inlineOffsetFor('bleed', 8, null)).toBe(0);
    expect(inlineOffsetFor('outset', 8, 16)).toBe(8);
    expect(inlineOffsetFor('outset', 8, 4)).toBe(4);
    expect(inlineOffsetFor('bleed', 8, 16)).toBe(16);
  });

  it('edge: rows move by the offset; flush clips at the list edges; edgeCompensation="inline" is outset', () => {
    const {tree, a} = render(
      <List id="l" edge="flush">
        {rows(1)}
      </List>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'row-0')).marginHorizontal,
    ).toBe(-a.tokens.space.s2);
    expect(flattenedStyle(findByTestID(tree.root, 'l')).overflow).toBe(
      'hidden',
    );
    const inContainer = (node: React.ReactElement) =>
      render(
        <ContainerInsetContext.Provider value={4}>
          {node}
        </ContainerInsetContext.Provider>,
      ).tree;
    expect(
      flattenedStyle(
        findByTestID(
          inContainer(<List edge="outset">{rows(1)}</List>).root,
          'row-0',
        ),
      ).marginHorizontal,
    ).toBe(-a.tokens.space.s2);
    expect(
      flattenedStyle(
        findByTestID(
          inContainer(<List edge="bleed">{rows(1)}</List>).root,
          'row-0',
        ),
      ).marginHorizontal,
    ).toBe(-a.tokens.space.s4);
    expect(
      flattenedStyle(
        findByTestID(
          inContainer(<List edgeCompensation="inline">{rows(1)}</List>).root,
          'row-0',
        ),
      ).marginHorizontal,
    ).toBe(-a.tokens.space.s2);
    expect(
      flattenedStyle(
        findByTestID(
          inContainer(
            <List edge="padded" edgeCompensation="inline">
              {rows(1)}
            </List>,
          ).root,
          'row-0',
        ),
      ).marginHorizontal,
    ).toBeUndefined();
    expect(
      flattenedStyle(
        findByTestID(
          render(<List edge="outset">{rows(1)}</List>).tree.root,
          'row-0',
        ),
      ).marginHorizontal,
    ).toBeUndefined();
  });

  it('web parity: rows without dividers stand space.s0_5 apart; with dividers they touch; the header sits space.s2 above', () => {
    const {tree, a} = render(
      <List header={<RNText>Folders</RNText>}>{rows(2)}</List>,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'row-0')).marginTop,
    ).toBeUndefined();
    expect(flattenedStyle(findByTestID(tree.root, 'row-1')).marginTop).toBe(
      a.tokens.space.s0_5,
    );
    expect(
      flattenedStyle(
        findByTestID(
          render(<List hasDividers>{rows(2)}</List>).tree.root,
          'row-1',
        ),
      ).marginTop,
    ).toBeUndefined();
    expect(
      flattenedStyle(
        tree.root.findAll(
          node =>
            isHost(node) && flattenedStyle(node).marginBottom !== undefined,
          {deep: true},
        )[0]!,
      ).marginBottom,
    ).toBe(a.tokens.space.s2);
  });

  it('header renders before the rows; the root carries role list', () => {
    const {tree} = render(
      <List id="l" header={<RNText>Folders</RNText>}>
        {rows(2)}
      </List>,
    );
    expectAccessible(findByTestID(tree.root, 'l'), {role: 'list'});
    const texts = tree.root
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(texts).toEqual(['Folders', 'Row 0', 'Row 1']);
  });

  it('windows its rows on the recycling engine as its own scroller; renders in flow inside a vertical ScrollView', () => {
    const own = render(<List id="l">{rows(3)}</List>).tree;
    expect(findByTestID(own.root, 'l').type).toBe('RCTScrollView');
    const horizontal = render(
      <ScrollContext.Provider value={{horizontal: true}}>
        <List id="l">{rows(3)}</List>
      </ScrollContext.Provider>,
    ).tree;
    expect(findByTestID(horizontal.root, 'l').type).toBe('RCTScrollView');
    const inFlow = render(
      <ScrollContext.Provider value={{horizontal: false}}>
        <List id="l" hasDividers>
          {rows(3)}
        </List>
      </ScrollContext.Provider>,
    );
    const root = findByTestID(inFlow.tree.root, 'l');
    expect(root.type).toBe('View');
    expect(root.props.role).toBe('list');
    expect(dividers(root, inFlow.a).length).toBe(2);
  });

  it('interactive rows stay one element each inside the list', () => {
    const {tree} = render(<List>{rows(2, {onClick: jest.fn()})}</List>);
    expect(findAllByRole(tree.root, 'button').length).toBe(2);
    expect(findByText(tree.root, 'Row 1')).toBeTruthy();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    const {tree} = render(<List id="l">{rows(1)}</List>);
    expect(findByTestID(tree.root, 'l').props.nativeID).toBe('l');
    const hidden = findByTestID(
      render(
        <List id="l" isHidden>
          {rows(1)}
        </List>,
      ).tree.root,
      'l',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<List>{rows(1)}</List>);
    act(() => tree.update(themedElement(<List hasDividers>{rows(2)}</List>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <List hasDividers>{rows(2, {isSelected: true})}</List>,
      root => [
        itemRow(findByTestID(root, 'row-1')),
        findByTestID(root, 'row-0').findAll(
          node => isHost(node) && flattenedStyle(node).height !== undefined,
          {deep: true},
        )[0]!,
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<List id="l">{rows(1)}</List>);
    });
    expect(findByTestID(tree!.root, 'l')).toBeTruthy();
  });
});

describe('List children slot check (development)', () => {
  beforeEach(() => resetSlotWarnings());

  function PastOrderRow({order}: {order: string}) {
    return <ListItem label={order} />;
  }
  const MemoOrderRow = React.memo(PastOrderRow);

  it('an app component that wraps ListItem passes silently', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderWithTheme(
      <List>
        <PastOrderRow order="Order 1" />
        <MemoOrderRow order="Order 2" />
        <ListItem label="Order 3" />
      </List>,
    );
    expect(
      warn.mock.calls.filter(call => String(call[0]).startsWith('List: ')),
    ).toEqual([]);
    warn.mockRestore();
  });

  it.each([
    ['a raw View', <View key="v" />, 'View'],
    ['a raw Text', <RNText key="t">x</RNText>, 'Text'],
    ['loose text', 'loose', 'text'],
    ['another library component (Item)', <Item key="i" label="x" />, 'Item'],
  ])('%s still warns once', (_name, child, shown) => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const list = () => <List>{[<ListItem key="ok" label="ok" />, child]}</List>;
    renderWithTheme(list());
    renderWithTheme(list());
    const listWarnings = warn.mock.calls
      .map(call => String(call[0]))
      .filter(text => text.startsWith('List: '));
    expect(listWarnings).toHaveLength(1);
    expect(listWarnings[0]).toContain(`the children slot holds ${shown}`);
    warn.mockRestore();
  });

  it('production: no check runs', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const scope = globalThis as unknown as {__DEV__: boolean};
    const dev = scope.__DEV__;
    scope.__DEV__ = false;
    try {
      renderWithTheme(
        <List>
          <View />
          <ListItem label="ok" />
        </List>,
      );
    } finally {
      scope.__DEV__ = dev;
    }
    expect(
      warn.mock.calls.filter(call => String(call[0]).startsWith('List: ')),
    ).toEqual([]);
    warn.mockRestore();
  });
});

it('Item keeps no astryxPart (ContextMenu clones a bare Item trigger as before)', () => {
  expect((Item as unknown as {astryxPart?: string}).astryxPart).toBeUndefined();
  expect((Item as unknown as {astryxComponent?: string}).astryxComponent).toBe(
    'Item',
  );
});
