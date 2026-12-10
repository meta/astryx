// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioIndicator. These tests check what the view tree sets (fills, borders, the dot, accessibility properties),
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
import {findByTestID} from '../../test/tree';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {RadioIndicator} from './RadioIndicator';
import {RADIO_INDICATOR_CONTRACT} from './RadioIndicator.contract';
import {examples} from './RadioIndicator.examples';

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
  const root = findByTestID(tree.root, 'r');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

const hostChildren = (root: ReactTestInstance) =>
  root.findAll(node => typeof node.type === 'string' && node !== root, {
    deep: true,
  });

describe('RadioIndicator', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: state is unchecked | checked (no partial state), md by default', () => {
    expect(RADIO_INDICATOR_CONTRACT.core.state).toMatchObject({
      required: true,
      values: ['unchecked', 'checked'],
    });
    expect(RADIO_INDICATOR_CONTRACT.core.size?.default).toBe('md');
    const {style, a} = render(<RadioIndicator id="r" state="unchecked" />);
    expect(style).toMatchObject({
      width: a.scaled(24),
      height: a.scaled(24),
      borderRadius: a.tokens.radius.full,
    });
  });

  it('draws in both states: an empty circle, and an accent circle with an on-accent dot', () => {
    const unchecked = render(<RadioIndicator id="r" state="unchecked" />);
    const c = unchecked.a.tokens.color;
    expect(unchecked.style).toMatchObject({
      borderColor: c.borderEmphasized,
      backgroundColor: c.backgroundSurface,
    });
    expect(hostChildren(unchecked.root)).toHaveLength(0);
    const checked = render(<RadioIndicator id="r" state="checked" size="sm" />);
    expect(checked.style).toMatchObject({
      borderColor: c.accent,
      backgroundColor: c.accent,
      width: 20,
    });
    const dot = hostChildren(checked.root);
    expect(dot).toHaveLength(1);
    expect(flattenedStyle(dot[0]!)).toMatchObject({
      backgroundColor: c.onAccent,
      width: 8,
      height: 8,
      borderRadius: checked.a.tokens.radius.full,
    });
    expect(
      flattenedStyle(
        hostChildren(
          render(<RadioIndicator id="r" state="checked" />).root,
        )[0]!,
      ).width,
    ).toBe(10);
  });

  it('disabled: token colours, never opacity', () => {
    const checked = render(
      <RadioIndicator id="r" state="checked" isDisabled />,
    );
    const c = checked.a.tokens.color;
    expect(checked.style).toMatchObject({backgroundColor: c.iconDisabled});
    expect(flattenedStyle(hostChildren(checked.root)[0]!).backgroundColor).toBe(
      c.backgroundSurface,
    );
    expect(checked.style.opacity).toBeUndefined();
    expect(
      render(<RadioIndicator id="r" state="unchecked" isDisabled />).style,
    ).toMatchObject({
      backgroundColor: c.backgroundMuted,
      borderColor: c.border,
    });
  });

  it('children replace the dot when renderable', () => {
    expect(
      hostChildren(
        render(
          <RadioIndicator id="r" state="checked">
            {false}
          </RadioIndicator>,
        ).root,
      ),
    ).toHaveLength(1);
    const busy = render(
      <RadioIndicator id="r" state="checked">
        <Spinner id="s" size="sm" shade="inherit" />
      </RadioIndicator>,
    );
    expect(findByTestID(busy.tree.root, 's')).toBeTruthy();
    expect(
      busy.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).backgroundColor ===
            busy.a.tokens.color.onAccent &&
          node.props.testID === undefined &&
          flattenedStyle(node).width === 10,
        {deep: true},
      ),
    ).toHaveLength(0);
  });

  it('base props and decorative accessibility', () => {
    const {tree, root} = render(<RadioIndicator id="r" state="checked" />);
    expect(root.props.nativeID).toBe('r');
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(focusableNodes(tree.root)).toHaveLength(0);
    const hidden = render(<RadioIndicator id="r" state="checked" isHidden />);
    expect(hidden.style.display).toBe('none');
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<RadioIndicator state="unchecked" />);
    act(() => tree.update(themedElement(<RadioIndicator state="checked" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<RadioIndicator id="r" state="checked" />, root => [
      findByTestID(root, 'r'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<RadioIndicator id="r" state="unchecked" />);
    });
    expect(findByTestID(tree!.root, 'r')).toBeTruthy();
  });
});
