// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteItem. These tests check what the view tree sets (press handling, fills, accessibility properties), not
 * what VoiceOver or TalkBack read or what a device draws. Behaviour inside a CommandPalette is covered by
 * CommandPalette.test.tsx.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, isIconGlyph, press} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPaletteItem} from './CommandPaletteItem';
import {COMMAND_PALETTE_ITEM_CONTRACT} from './CommandPaletteItem.contract';
import {examples} from './CommandPaletteItem.examples';
import {selectionFill} from '../internal/selection';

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
  return {tree, row: findByTestID(tree.root, 'i'), a: a as Astryx};
}

describe('CommandPaletteItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: value and children required; highlight, selection and disabled default to false', () => {
    const core = COMMAND_PALETTE_ITEM_CONTRACT.core;
    expect(core.value).toMatchObject({kind: 'string', required: true});
    expect(core.children).toMatchObject({kind: 'content', required: true});
    expect(core.isHighlighted?.default).toBe(false);
    expect(core.isSelected?.default).toBe(false);
    expect(core.isDisabled?.default).toBe(false);
    expect(COMMAND_PALETTE_ITEM_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('a tap reports onSelect(value); a disabled item swallows it', () => {
    const onSelect = jest.fn();
    press(
      render(
        <CommandPaletteItem id="i" value="home" onSelect={onSelect}>
          Go Home
        </CommandPaletteItem>,
      ).row,
    );
    expect(onSelect).toHaveBeenCalledWith('home');
    const blocked = jest.fn();
    const {tree, row} = render(
      <CommandPaletteItem id="i" value="home" onSelect={blocked} isDisabled>
        Go Home
      </CommandPaletteItem>,
    );
    expect(row.props.accessibilityState).toMatchObject({disabled: true});
    const pressable = tree.root.find(
      node =>
        typeof node.props.onPress === 'function' &&
        node.props.disabled === true,
    );
    expect(pressable.props.disabled).toBe(true);
    act(() => pressable.props.onPress());
    expect(blocked).not.toHaveBeenCalled();
  });

  it('draws Item’s row: floor-tall, highlighted and selected fills, disabled words by colour (no opacity), check when selected', () => {
    const plain = render(
      <CommandPaletteItem id="i" value="a">
        Alpha
      </CommandPaletteItem>,
    );
    // Core `styles.item`: `radius.inner`, `space.s3` inline padding over Item's balanced frame.
    expect(flattenedStyle(plain.row)).toMatchObject({
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: plain.a.tokens.radius.inner,
      paddingHorizontal: plain.a.tokens.space.s3,
    });
    expect(flattenedStyle(plain.row).backgroundColor).toBeUndefined();
    const highlighted = render(
      <CommandPaletteItem id="i" value="a" isHighlighted>
        Alpha
      </CommandPaletteItem>,
    );
    expect(flattenedStyle(highlighted.row).backgroundColor).toBe(
      highlighted.a.tokens.color.overlayHover,
    );
    const selected = render(
      <CommandPaletteItem id="i" value="a" isSelected>
        Alpha
      </CommandPaletteItem>,
    );
    expect(flattenedStyle(selected.row).backgroundColor).toBe(
      selectionFill(selected.a),
    );
    expect(
      selected.row.findAll(node => isIconGlyph(node), {deep: true}).length,
    ).toBeGreaterThan(0);
    const disabled = render(
      <CommandPaletteItem id="i" value="a" isDisabled>
        Alpha
      </CommandPaletteItem>,
    );
    expect(flattenedStyle(findByText(disabled.row, 'Alpha')).color).toBe(
      disabled.a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(disabled.row).opacity).toBeUndefined();
  });

  it('accessibility: one button named by its words, with selected/disabled state; content children keep their own words', () => {
    const {tree, row} = render(
      <CommandPaletteItem id="i" value="a" isSelected>
        Alpha
      </CommandPaletteItem>,
    );
    expectAccessible(row, {
      role: 'button',
      label: 'Alpha',
      accessible: true,
      state: {selected: true, disabled: false},
    });
    expectSingleFocusable(tree.root);
    const rich = render(
      <CommandPaletteItem id="i" value="a" isDisabled>
        <Text>Create File</Text>
      </CommandPaletteItem>,
    ).row;
    expect(rich.props.accessibilityLabel).toBeUndefined();
    expectAccessible(rich, {
      role: 'button',
      state: {disabled: true, selected: false},
    });
    expect(findByText(rich, 'Create File')).toBeTruthy();
  });

  it('registers its press target for the audit', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(
      <CommandPaletteItem id="i" value="a">
        Alpha
      </CommandPaletteItem>,
    );
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    expect(
      render(
        <CommandPaletteItem id="i" value="a">
          A
        </CommandPaletteItem>,
      ).row.props.nativeID,
    ).toBe('i');
    const hidden = render(
      <CommandPaletteItem id="i" value="a" isHidden>
        A
      </CommandPaletteItem>,
    ).row;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <CommandPaletteItem value="a">A</CommandPaletteItem>,
    );
    act(() =>
      tree.update(
        themedElement(
          <CommandPaletteItem value="a" isSelected>
            B
          </CommandPaletteItem>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CommandPaletteItem id="i" value="a" isSelected>
        Alpha
      </CommandPaletteItem>,
      root => [findByTestID(root, 'i'), findByText(root, 'Alpha')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CommandPaletteItem id="i" value="a">
          A
        </CommandPaletteItem>,
      );
    });
    expect(findByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
