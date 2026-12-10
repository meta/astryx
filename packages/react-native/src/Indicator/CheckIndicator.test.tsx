// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckIndicator. These tests check what the view tree sets (the glyph, its colour, accessibility properties),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  iconTint,
  isIconGlyph,
  queryByTestID,
} from '../../test/tree';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CheckIndicator} from './CheckIndicator';
import {CHECK_INDICATOR_CONTRACT} from './CheckIndicator.contract';
import {examples} from './CheckIndicator.examples';
import {wireColor} from '../Vector/internal/encode';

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

const images = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});

describe('CheckIndicator', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: unchecked | checked, md by default', () => {
    expect(CHECK_INDICATOR_CONTRACT.core.state).toMatchObject({
      required: true,
      values: ['unchecked', 'checked'],
    });
    expect(CHECK_INDICATOR_CONTRACT.core.size?.default).toBe('md');
  });

  it('checked: the check glyph at icon size sm, in the accent colour (disabled: the disabled icon colour)', () => {
    const {tree, a} = render(<CheckIndicator id="k" state="checked" />);
    const glyph = findByTestID(tree.root, 'k');
    expect(images(tree.root)).toHaveLength(1);
    expect(iconTint(glyph)).toBe(wireColor(a.tokens.color.iconAccent));
    expect(flattenedStyle(glyph)).toMatchObject({
      width: a.scaled(ICON_SIZE_DP.sm),
    });
    expect(
      flattenedStyle(
        findByTestID(
          render(<CheckIndicator id="k" state="checked" size="sm" />).tree.root,
          'k',
        ),
      ).width,
    ).toBe(a.scaled(ICON_SIZE_DP.sm));
    const disabled = render(
      <CheckIndicator id="k" state="checked" isDisabled />,
    );
    expect(iconTint(findByTestID(disabled.tree.root, 'k'))).toBe(
      wireColor(a.tokens.color.iconDisabled),
    );
  });

  it('unchecked: draws nothing and reserves no box', () => {
    const {tree} = render(<CheckIndicator id="k" state="unchecked" />);
    expect(queryByTestID(tree.root, 'k')).toBeNull();
    expect(images(tree.root)).toHaveLength(0);
  });

  it('children replace the mark in every state, in a box of the icon size with the accent ink', () => {
    for (const state of ['checked', 'unchecked'] as const) {
      const {tree, a} = render(
        <CheckIndicator id="k" state={state}>
          <Spinner id="s" size="sm" shade="inherit" />
        </CheckIndicator>,
      );
      const slot = findByTestID(tree.root, 'k');
      expect(flattenedStyle(slot)).toMatchObject({
        width: a.scaled(ICON_SIZE_DP.sm),
        height: a.scaled(ICON_SIZE_DP.sm),
      });
      expect(images(tree.root)).toHaveLength(0);
      const arcs = findByTestID(tree.root, 's').findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).borderTopColor === a.tokens.color.accent,
        {deep: true},
      );
      expect(arcs.length).toBeGreaterThan(0);
    }
    expect(
      images(
        render(<CheckIndicator state="checked">{false}</CheckIndicator>).tree
          .root,
      ),
    ).toHaveLength(1);
  });

  it('base props on the glyph or the children box; isHidden hides it', () => {
    const hidden = render(<CheckIndicator id="k" state="checked" isHidden />);
    expect(flattenedStyle(findByTestID(hidden.tree.root, 'k')).display).toBe(
      'none',
    );
    const slot = render(
      <CheckIndicator id="k" state="unchecked" isHidden>
        <Spinner size="sm" />
      </CheckIndicator>,
    );
    const box = findByTestID(slot.tree.root, 'k');
    expect(box.props.nativeID).toBe('k');
    expect(flattenedStyle(box).display).toBe('none');
  });

  it('accessibility: decorative; the row carries the selected state', () => {
    const {tree} = render(<CheckIndicator id="k" state="checked" />);
    expect(findByTestID(tree.root, 'k').props.accessibilityElementsHidden).toBe(
      true,
    );
    expect(focusableNodes(tree.root)).toHaveLength(0);
    const slot = render(
      <CheckIndicator id="k" state="checked">
        <Spinner size="sm" />
      </CheckIndicator>,
    );
    expect(focusableNodes(slot.tree.root)).toHaveLength(0);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<CheckIndicator state="unchecked" />);
    act(() => tree.update(themedElement(<CheckIndicator state="checked" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<CheckIndicator id="k" state="checked" />, root => [
      findByTestID(root, 'k'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CheckIndicator id="k" state="unchecked">
          <Spinner size="sm" />
        </CheckIndicator>,
      );
    });
    expect(findByTestID(tree!.root, 'k')).toBeTruthy();
  });
});
