// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableSelectionToolbar. These tests check what the view tree sets (visibility, words, the clear action, size cascade,
 * announcements), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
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
import {SlotSizeContext} from '../internal/size';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {EN_US_STRINGS} from '../i18n/strings';
import {TableSelectionToolbar} from './TableSelectionToolbar';
import {
  TABLE_SELECTION_TOOLBAR_CONTRACT,
  type TableSelectionState,
} from './TableSelectionToolbar.contract';
import {examples} from './TableSelectionToolbar.examples';

function selection(
  count: number,
  clear: () => void = jest.fn(),
): TableSelectionState {
  const keys = Array.from({length: count}, (_, index) => `k${index}`);
  return {
    selectedKeys: keys,
    selectedCount: count,
    hasSelection: count > 0,
    clearSelection: clear,
  };
}

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement, strings?: {locale: string}) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    strings ? {strings} : {},
  );
  return {tree, a: a as Astryx};
}

function SizeProbe() {
  return (
    <RNText testID="size">{String(React.useContext(SlotSizeContext))}</RNText>
  );
}

describe('TableSelectionToolbar', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; renderSelectionLabel is web-only; the selection shape', () => {
    const core = TABLE_SELECTION_TOOLBAR_CONTRACT.core;
    expect([
      core.size?.default,
      core.variant?.default,
      core.selection?.required,
    ]).toEqual(['sm', 'muted', true]);
    expect(TABLE_SELECTION_TOOLBAR_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['renderSelectionLabel', 'xstyle']),
    );
  });

  it('draws nothing without a selection', () => {
    expect(
      queryByTestID(
        render(<TableSelectionToolbar id="p" selection={selection(0)} />).tree
          .root,
        'p',
      ),
    ).toBeNull();
  });

  it('count words, default label and clear words; the clear button clears the whole selection', () => {
    const clear = jest.fn();
    const {tree} = render(
      <TableSelectionToolbar id="p" selection={selection(3, clear)} />,
    );
    expect(findByText(tree.root, '3 selected')).toBeTruthy();
    expect(findByText(tree.root, EN_US_STRINGS.bulkActions)).toBeTruthy();
    const [button] = findAllByRole(tree.root, 'button');
    expect(findByText(button!, EN_US_STRINGS.unselectAll)).toBeTruthy();
    press(button!);
    expect(clear).toHaveBeenCalledTimes(1);
    const custom = render(
      <TableSelectionToolbar
        selection={selection(1)}
        label="Selected people"
        clearLabel="Clear"
      />,
    ).tree;
    expect(findByText(custom.root, 'Selected people')).toBeTruthy();
    expect(findByText(custom.root, 'Clear')).toBeTruthy();
  });

  it('the count is formatted for the locale', () => {
    const {tree} = render(
      <TableSelectionToolbar selection={selection(1234)} />,
      {locale: 'de-DE'},
    );
    expect(findByText(tree.root, '1.234 selected')).toBeTruthy();
  });

  it('size cascades to the actions and pads the surface; variant paints it', () => {
    const {tree, a} = render(
      <TableSelectionToolbar
        id="p"
        size="lg"
        variant="section"
        selection={selection(1)}
        startContent={<SizeProbe />}
      />,
    );
    expect(findByTestID(tree.root, 'size').props.children).toBe('lg');
    expect(flattenedStyle(findByTestID(tree.root, 'p'))).toMatchObject({
      paddingHorizontal: a.tokens.space.s4,
      backgroundColor: a.tokens.color.backgroundSurface,
    });
    expect(
      flattenedStyle(
        findByTestID(
          render(<TableSelectionToolbar id="p" selection={selection(1)} />).tree
            .root,
          'p',
        ),
      ).backgroundColor,
    ).toBe(a.tokens.color.backgroundMuted);
    expect(
      flattenedStyle(
        findByTestID(
          render(
            <TableSelectionToolbar
              id="p"
              variant="transparent"
              selection={selection(1)}
            />,
          ).tree.root,
          'p',
        ),
      ).backgroundColor,
    ).toBeUndefined();
  });

  it('web parity: a square Section surface, space.s2 block and space.s4 inline padding at every size, members space.s1 apart', () => {
    const {tree, a} = render(
      <TableSelectionToolbar id="p" size="sm" selection={selection(1)} />,
    );
    const style = flattenedStyle(findByTestID(tree.root, 'p'));
    expect(style).toMatchObject({
      paddingVertical: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s4,
      gap: a.tokens.space.s1,
    });
    expect(style.borderRadius).toBeUndefined();
  });

  it('accessibility: a toolbar group named by its label (X5), the actions and clear as their own elements', () => {
    const {tree} = render(
      <TableSelectionToolbar
        id="p"
        selection={selection(2)}
        startContent={<RNText accessible>Archive</RNText>}
      />,
    );
    const root = findByTestID(tree.root, 'p');
    expectAccessible(root, {role: 'toolbar', accessible: false});
    const words = root
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(words[0]).toBe(EN_US_STRINGS.bulkActions);
    expect(words).toContain('Archive');
  });

  it('announces the count once when it changes after it appears; never at mount; not for the same words', () => {
    const tree = renderWithTheme(
      <TableSelectionToolbar selection={selection(2)} />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(<TableSelectionToolbar selection={selection(2)} />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(<TableSelectionToolbar selection={selection(3)} />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['3 selected']);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<TableSelectionToolbar id="p" selection={selection(1)} />).tree
          .root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(<TableSelectionToolbar id="p" isHidden selection={selection(1)} />)
        .tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <TableSelectionToolbar id="p" selection={selection(2)} />,
      root => [findByTestID(root, 'p'), findByText(root, '2 selected')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <TableSelectionToolbar id="p" selection={selection(1)} />,
      );
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
