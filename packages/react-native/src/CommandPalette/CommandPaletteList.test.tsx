// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteList. These tests check what the view tree sets (FlatList or in-flow rows, role, name), not what
 * VoiceOver or TalkBack read, how many rows a device draws, or scrolling performance.
 */
import React from 'react';
import {FlatList, ScrollView} from 'react-native';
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
import {findAllByRole, findByTestID} from '../../test/tree';
import {CommandPaletteItem} from './CommandPaletteItem';
import {CommandPaletteList} from './CommandPaletteList';
import {COMMAND_PALETTE_LIST_CONTRACT} from './CommandPaletteList.contract';
import {examples} from './CommandPaletteList.examples';

// The Jest preset's ScrollView mock does not provide React Native's scroller context, so tests provide it (as B14's List tests do).
const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;
function InScroller({children}: {children: React.ReactNode}) {
  return (
    <ScrollContext.Provider value={{horizontal: false}}>
      {children}
    </ScrollContext.Provider>
  );
}

const items = (count: number) =>
  Array.from({length: count}, (_, index) => (
    <CommandPaletteItem
      key={`k${index}`}
      value={`v${index}`}>{`Row ${index}`}</CommandPaletteItem>
  ));

describe('CommandPaletteList', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required; label defaults to "Commands"', () => {
    expect(COMMAND_PALETTE_LIST_CONTRACT.core.children).toMatchObject({
      kind: 'content',
      required: true,
    });
    expect(COMMAND_PALETTE_LIST_CONTRACT.core.label?.default).toBe('Commands');
  });

  it('as its own scroller it is a FlatList that windows its rows and keeps taps while the keyboard is up', () => {
    const tree = renderWithTheme(
      <CommandPaletteList id="l">{items(200)}</CommandPaletteList>,
    );
    const list = tree.root.findByType(FlatList);
    expect(list.props.data).toHaveLength(200);
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
    // FlatList's first window (initialNumToRender) is far below 200 rows.
    expect(findAllByRole(tree.root, 'button').length).toBeLessThan(50);
  });

  it('inside an owner’s vertical ScrollView the rows render in flow (no nested FlatList)', () => {
    const tree = renderWithTheme(
      <InScroller>
        <CommandPaletteList id="l">{items(3)}</CommandPaletteList>
      </InScroller>,
    );
    expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(3);
  });

  it('accessibility: a list named by label (default "Commands")', () => {
    expectAccessible(
      findByTestID(
        renderWithTheme(
          <CommandPaletteList id="l">{items(2)}</CommandPaletteList>,
        ).root,
        'l',
      ),
      {role: 'list', label: 'Commands'},
    );
    expectAccessible(
      findByTestID(
        renderWithTheme(
          <CommandPaletteList id="l" label="Files">
            {items(2)}
          </CommandPaletteList>,
        ).root,
        'l',
      ),
      {role: 'list', label: 'Files'},
    );
  });

  it('base props: id → testID + nativeID on the list; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <CommandPaletteList id="l">{items(1)}</CommandPaletteList>,
        ).root,
        'l',
      ).props.nativeID,
    ).toBe('l');
    const hidden = findByTestID(
      renderWithTheme(
        <CommandPaletteList id="l" isHidden>
          {items(1)}
        </CommandPaletteList>,
      ).root,
      'l',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <CommandPaletteList>{items(2)}</CommandPaletteList>,
    );
    act(() =>
      tree.update(
        themedElement(<CommandPaletteList>{items(4)}</CommandPaletteList>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <InScroller>
        <CommandPaletteList id="l">{items(1)}</CommandPaletteList>
      </InScroller>,
      root => [findByTestID(root, 'l')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CommandPaletteList id="l">{items(1)}</CommandPaletteList>,
      );
    });
    expect(findByTestID(tree!.root, 'l')).toBeTruthy();
  });
});
