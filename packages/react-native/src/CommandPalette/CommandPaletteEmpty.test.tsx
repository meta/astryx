// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteEmpty. These tests check what the view tree sets (live region, words, announcements), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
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
import {findByTestID, findByText} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPaletteEmpty} from './CommandPaletteEmpty';
import {COMMAND_PALETTE_EMPTY_CONTRACT} from './CommandPaletteEmpty.contract';
import {examples} from './CommandPaletteEmpty.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

describe('CommandPaletteEmpty', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required', () => {
    expect(COMMAND_PALETTE_EMPTY_CONTRACT.core.children).toMatchObject({
      kind: 'content',
      required: true,
    });
  });

  it('draws words in secondary supporting text, centred', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <CommandPaletteEmpty id="e">No results</CommandPaletteEmpty>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(flattenedStyle(findByText(tree.root, 'No results'))).toMatchObject({
      color: a!.tokens.color.textSecondary,
      textAlign: 'center',
    });
  });

  it('accessibility: a polite live region; words make it one text element, content stays its own', () => {
    const words = findByTestID(
      renderWithTheme(
        <CommandPaletteEmpty id="e">No results</CommandPaletteEmpty>,
      ).root,
      'e',
    );
    expect(words.props.accessibilityLiveRegion).toBe('polite');
    expectAccessible(words, {
      role: 'text',
      label: 'No results',
      accessible: true,
    });
    const content = findByTestID(
      renderWithTheme(
        <CommandPaletteEmpty id="e">
          <Text>Nothing</Text>
        </CommandPaletteEmpty>,
      ).root,
      'e',
    );
    expect(content.props.accessibilityLiveRegion).toBe('polite');
    expect(content.props.accessible).toBeUndefined();
  });

  it('announces a change of its words once, never at mount nor for the same words', () => {
    const tree = renderWithTheme(
      <CommandPaletteEmpty>No results</CommandPaletteEmpty>,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(<CommandPaletteEmpty>No results</CommandPaletteEmpty>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(
          <CommandPaletteEmpty>Nothing matches “zz”</CommandPaletteEmpty>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Nothing matches “zz”',
    ]);
  });

  it('base props: id → testID + nativeID on the region; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<CommandPaletteEmpty id="e">x</CommandPaletteEmpty>)
          .root,
        'e',
      ).props.nativeID,
    ).toBe('e');
    const hidden = findByTestID(
      renderWithTheme(
        <CommandPaletteEmpty id="e" isHidden>
          x
        </CommandPaletteEmpty>,
      ).root,
      'e',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CommandPaletteEmpty id="e">No results</CommandPaletteEmpty>,
      root => [findByTestID(root, 'e'), findByText(root, 'No results')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CommandPaletteEmpty id="e">x</CommandPaletteEmpty>,
      );
    });
    expect(findByTestID(tree!.root, 'e')).toBeTruthy();
  });
});
