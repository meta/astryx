// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxIndicator. These tests check what the view tree sets (fills, borders, the mark, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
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
import {findByTestID, iconTint, isIconGlyph} from '../../test/tree';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CheckboxIndicator} from './CheckboxIndicator';
import {CHECKBOX_INDICATOR_CONTRACT} from './CheckboxIndicator.contract';
import {examples} from './CheckboxIndicator.examples';
import {indicatorHitSlop} from './internal/indicator';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement, options: {textScale?: number} = {}) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  const root = findByTestID(tree.root, 'c');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

const images = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});

describe('CheckboxIndicator', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: state is required, md and enabled by default', () => {
    expect(CHECKBOX_INDICATOR_CONTRACT.core.state).toMatchObject({
      required: true,
      values: ['unchecked', 'checked', 'indeterminate'],
    });
    expect(CHECKBOX_INDICATOR_CONTRACT.core.size?.default).toBe('md');
    expect(CHECKBOX_INDICATOR_CONTRACT.core.isDisabled?.default).toBe(false);
    const {style, a} = render(<CheckboxIndicator id="c" state="unchecked" />);
    expect(style.width).toBe(a.scaled(24));
    expect(style.height).toBe(a.scaled(24));
  });

  it('draws in every state: an empty box, a check on the accent fill, a bar', () => {
    const unchecked = render(<CheckboxIndicator id="c" state="unchecked" />);
    const c = unchecked.a.tokens.color;
    expect(unchecked.style).toMatchObject({
      borderColor: c.borderEmphasized,
      backgroundColor: c.backgroundSurface,
      borderWidth: unchecked.a.tokens.size.borderWidth,
      borderRadius: unchecked.a.tokens.radius.inner,
    });
    expect(images(unchecked.root)).toHaveLength(0);
    expect(
      unchecked.root.findAll(
        node => typeof node.type === 'string' && node !== unchecked.root,
        {deep: true},
      ),
    ).toHaveLength(0);

    const checked = render(<CheckboxIndicator id="c" state="checked" />);
    expect(checked.style).toMatchObject({
      borderColor: c.accent,
      backgroundColor: c.accent,
    });
    const mark = images(checked.root);
    expect(mark).toHaveLength(1);
    expect(iconTint(mark[0]!)).toBe(wireColor(c.onAccent));

    const indeterminate = render(
      <CheckboxIndicator id="c" state="indeterminate" />,
    );
    expect(indeterminate.style).toMatchObject({backgroundColor: c.accent});
    expect(images(indeterminate.root)).toHaveLength(0);
    const bar = indeterminate.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === c.onAccent,
      {deep: true},
    );
    expect(bar).toHaveLength(1);
    expect(flattenedStyle(bar[0]!)).toMatchObject({
      width: indeterminate.a.scaled(12),
      height: indeterminate.a.scaled(2),
    });
  });

  it('size: sm is 20 and md is 24, grown with the text size', () => {
    expect(
      render(<CheckboxIndicator id="c" state="checked" size="sm" />).style
        .width,
    ).toBe(20);
    const large = render(
      <CheckboxIndicator id="c" state="checked" size="md" />,
      {textScale: 2},
    );
    expect(large.style.width).toBe(large.a.scaled(24));
    expect(large.style.width).toBeGreaterThan(24);
  });

  it('disabled: token colours, never opacity', () => {
    const checked = render(
      <CheckboxIndicator id="c" state="checked" isDisabled />,
    );
    const c = checked.a.tokens.color;
    // core `disabled`: the plain border in both states; only the fill is muted by token (core dims with opacity).
    expect(checked.style).toMatchObject({
      backgroundColor: c.iconDisabled,
      borderColor: c.border,
    });
    expect(checked.style.opacity).toBeUndefined();
    const unchecked = render(
      <CheckboxIndicator id="c" state="unchecked" isDisabled />,
    );
    expect(unchecked.style).toMatchObject({
      backgroundColor: c.backgroundMuted,
      borderColor: c.border,
    });
    expect(unchecked.style.opacity).toBeUndefined();
  });

  it('children replace the mark only when renderable (false and the empty string keep it)', () => {
    for (const value of [false, '', null, undefined]) {
      expect(
        images(
          render(
            <CheckboxIndicator id="c" state="checked">
              {value}
            </CheckboxIndicator>,
          ).root,
        ),
      ).toHaveLength(1);
    }
    const busy = render(
      <CheckboxIndicator id="c" state="checked">
        <Spinner id="s" size="sm" shade="inherit" />
      </CheckboxIndicator>,
    );
    expect(images(busy.root)).toHaveLength(0);
    // The inherit-shade ring reads the indicator's ink (on-accent on the checked fill).
    const arcs = findByTestID(busy.tree.root, 's').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).borderTopColor === busy.a.tokens.color.onAccent,
      {deep: true},
    );
    expect(arcs.length).toBeGreaterThan(0);
  });

  it('base props: id → testID + nativeID on the box; isHidden hides it', () => {
    expect(
      render(<CheckboxIndicator id="c" state="checked" />).root.props.nativeID,
    ).toBe('c');
    const hidden = render(
      <CheckboxIndicator id="c" state="checked" isHidden />,
    );
    expect(hidden.style.display).toBe('none');
    expect(hidden.root.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: decorative in every state; the owner names the control', () => {
    for (const state of ['unchecked', 'checked', 'indeterminate'] as const) {
      const {tree, root} = render(<CheckboxIndicator id="c" state={state} />);
      expect(root.props.accessible).toBe(false);
      expect(root.props.accessibilityElementsHidden).toBe(true);
      expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(root.props.accessibilityLabel).toBeUndefined();
      expect(focusableNodes(tree.root)).toHaveLength(0);
    }
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<CheckboxIndicator state="unchecked" />);
    act(() =>
      tree.update(themedElement(<CheckboxIndicator state="checked" />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('hit floor: owners pad a box-only target to MIN_TOUCH_TARGET with indicatorHitSlop', () => {
    const {a} = render(<CheckboxIndicator id="c" state="checked" />);
    expect(indicatorHitSlop(a, 'md')).toEqual({
      top: 10,
      bottom: 10,
      left: 10,
      right: 10,
    });
    expect(indicatorHitSlop(a, 'sm')).toEqual({
      top: 12,
      bottom: 12,
      left: 12,
      right: 12,
    });
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<CheckboxIndicator id="c" state="unchecked" />, root => [
      findByTestID(root, 'c'),
    ]);
    expectTwoThemes(<CheckboxIndicator id="c" state="checked" />, root => [
      findByTestID(root, 'c'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CheckboxIndicator id="c" state="indeterminate" />,
      );
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });
});
