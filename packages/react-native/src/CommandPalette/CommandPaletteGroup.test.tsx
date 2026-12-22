// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteGroup. These tests check what the view tree sets (heading, order, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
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
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPaletteGroup} from './CommandPaletteGroup';
import {COMMAND_PALETTE_GROUP_CONTRACT} from './CommandPaletteGroup.contract';
import {examples} from './CommandPaletteGroup.examples';
import {CommandPaletteItem} from './CommandPaletteItem';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const group = (
  props: Partial<React.ComponentProps<typeof CommandPaletteGroup>> = {},
) => (
  <CommandPaletteGroup id="g" heading="Navigation" {...props}>
    <CommandPaletteItem value="home">Go Home</CommandPaletteItem>
    <CommandPaletteItem value="settings">Open Settings</CommandPaletteItem>
  </CommandPaletteGroup>
);

describe('CommandPaletteGroup', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: heading and children required; xstyle web-only', () => {
    expect(COMMAND_PALETTE_GROUP_CONTRACT.core.heading).toMatchObject({
      kind: 'string',
      required: true,
    });
    expect(COMMAND_PALETTE_GROUP_CONTRACT.core.children).toMatchObject({
      kind: 'content',
      required: true,
    });
    expect(COMMAND_PALETTE_GROUP_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('draws the heading in secondary supporting text above its items', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {group()}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const heading = findByTestID(tree.root, 'g-heading');
    expect(flattenedStyle(heading).color).toBe(a!.tokens.color.textSecondary);
    expect(flattenedStyle(heading).fontSize).toBe(
      textStyle(a!, 'supporting').fontSize,
    );
    const order = tree.root
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(order).toEqual(['Navigation', 'Go Home', 'Open Settings']);
  });

  it('accessibility (X5): the container is no element and has no name; the heading is a header read before each item', () => {
    const tree = renderWithTheme(group());
    const root = findByTestID(tree.root, 'g');
    expectAccessible(root, {accessible: false});
    expect(root.props.accessibilityLabel).toBeUndefined();
    expectAccessible(findByText(tree.root, 'Navigation'), {role: 'header'});
    expect(findAllByRole(tree.root, 'button')).toHaveLength(2);
  });

  it('base props: id → testID + nativeID on the group; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(group()).root, 'g').props.nativeID,
    ).toBe('g');
    const hidden = findByTestID(
      renderWithTheme(group({isHidden: true})).root,
      'g',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(group());
    act(() => tree.update(themedElement(group({heading: 'Actions'}))));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(group(), root => [findByTestID(root, 'g-heading')]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(group());
    });
    expect(findByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
