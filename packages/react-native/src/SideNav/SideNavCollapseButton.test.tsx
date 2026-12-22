// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavCollapseButton. These tests check what the view tree sets (roles, labels, states, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {SizeProvider} from '../SizeContext/SizeProvider';
import {Text} from '../Text/Text';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {SideNav} from './SideNav';
import {SideNavCollapseButton} from './SideNavCollapseButton';
import {SIDE_NAV_COLLAPSE_BUTTON_CONTRACT} from './SideNavCollapseButton.contract';
import {examples} from './SideNavCollapseButton.examples';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

describe('SideNavCollapseButton', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: collapsible is the controlled pair; size has no fixed default (its container’s); handleRef web-only', () => {
    expect(SIDE_NAV_COLLAPSE_BUTTON_CONTRACT.core.collapsible?.kind).toBe(
      'record',
    );
    expect(
      SIDE_NAV_COLLAPSE_BUTTON_CONTRACT.core.size?.default,
    ).toBeUndefined();
    expect(SIDE_NAV_COLLAPSE_BUTTON_CONTRACT.webOnly).toEqual(['handleRef']);
    expect(SideNavCollapseButton.astryxPart).toBe('SideNavCollapseButton');
  });

  it('outside a SideNav with a controlled config: an icon-only ghost button named by where it goes', () => {
    const onCollapsedChange = jest.fn();
    const tree = mount(
      <SideNavCollapseButton
        id="c"
        collapsible={{isCollapsed: false, onCollapsedChange}}
      />,
    );
    expect(tree.root.findByType(IconButton).props).toMatchObject({
      label: 'Collapse navigation',
      icon: 'chevronsLeft',
      variant: 'ghost',
      size: 'md',
    });
    press(findByTestID(tree.root, 'c'));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    const collapsed = mount(
      <SideNavCollapseButton
        collapsible={{isCollapsed: true, onCollapsedChange}}
      />,
    );
    expect(collapsed.root.findByType(IconButton).props).toMatchObject({
      label: 'Expand navigation',
      icon: 'chevronsRight',
    });
  });

  it('inside a SideNav it reads and toggles the nav’s state (and its buttonLabel)', () => {
    const onCollapsedChange = jest.fn();
    const tree = mount(
      <SideNav
        id="nav"
        collapsible={{
          hasButton: false,
          buttonLabel: 'Toggle sidebar',
          onCollapsedChange,
        }}
        footer={<SideNavCollapseButton id="mine" />}
      />,
    );
    expect(tree.root.findByType(IconButton).props.label).toBe('Toggle sidebar');
    press(findByTestID(tree.root, 'mine'));
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
  });

  it('label: a ghost Button with the chevron and the words', () => {
    const tree = mount(
      <SideNavCollapseButton
        label="Collapse"
        collapsible={{isCollapsed: false, onCollapsedChange: jest.fn()}}
      />,
    );
    expect(tree.root.findByType(Button).props).toMatchObject({
      label: 'Collapse',
      icon: 'chevronsLeft',
      variant: 'ghost',
    });
  });

  it('children: a Pressable around them with the expanded state, named by the default words', () => {
    const onCollapsedChange = jest.fn();
    const tree = mount(
      <SideNavCollapseButton
        id="c"
        collapsible={{isCollapsed: false, onCollapsedChange}}>
        <Text>Hide menu</Text>
      </SideNavCollapseButton>,
    );
    const button = findByTestID(tree.root, 'c');
    expectAccessible(button, {
      role: 'button',
      label: 'Collapse navigation',
      state: {expanded: true},
    });
    expect(findByText(button, 'Hide menu')).toBeTruthy();
    press(button);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
  });

  it('size: explicit, else its container’s slot size, else md', () => {
    const tree = mount(
      <SizeProvider value="lg">
        <SideNavCollapseButton
          collapsible={{isCollapsed: false, onCollapsedChange: jest.fn()}}
        />
      </SizeProvider>,
    );
    expect(tree.root.findByType(IconButton).props.size).toBe('lg');
    const explicit = mount(
      <SideNavCollapseButton
        size="sm"
        collapsible={{isCollapsed: false, onCollapsedChange: jest.fn()}}
      />,
    );
    expect(explicit.root.findByType(IconButton).props.size).toBe('sm');
  });

  it('with neither config nor SideNav it is inert', () => {
    const tree = mount(<SideNavCollapseButton id="c" />);
    expect(() => press(findByTestID(tree.root, 'c'))).not.toThrow();
  });

  it('base props on the button; isHidden hides it; no announcement', () => {
    const tree = mount(
      <SideNavCollapseButton
        id="c"
        isHidden
        collapsible={{isCollapsed: false, onCollapsedChange: jest.fn()}}
      />,
    );
    const root = findByTestID(tree.root, 'c');
    expect(root.props.nativeID).toBe('c');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    const custom = (
      <SideNavCollapseButton
        id="c"
        collapsible={{isCollapsed: false, onCollapsedChange: jest.fn()}}>
        <Text>Hide menu</Text>
      </SideNavCollapseButton>
    );
    expectTwoThemes(custom, root => [findByTestID(root, 'c')]);
    expect(
      flattenedStyle(findByTestID(mount(custom).root, 'c')).minHeight,
    ).toBe(light.size.elementMd);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(<SideNavCollapseButton />);
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
