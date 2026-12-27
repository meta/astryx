// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavIcon. These tests check what the view tree sets (styles, accessibility properties), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  iconTint,
  isIconGlyph,
} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {NavIcon} from './NavIcon';
import {NAV_ICON_CONTRACT} from './NavIcon.contract';
import {examples} from './NavIcon.examples';
import {wireColor} from '../Vector/internal/encode';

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
const image = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node))[0] as ReactTestInstance;

describe('NavIcon', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: icon is required content; nothing web-only', () => {
    expect(NAV_ICON_CONTRACT.core.icon).toEqual({
      kind: 'content',
      required: true,
    });
    expect(NAV_ICON_CONTRACT.webOnly).toEqual([]);
  });

  it('an accent circle, core’s element-md size (web parity); the icon inherits onAccent and the small slot size', () => {
    const tree = mount(<NavIcon id="nav" icon={<Icon icon="check" />} />);
    expect(flattenedStyle(findByTestID(tree.root, 'nav'))).toMatchObject({
      backgroundColor: light.color.accent,
      borderRadius: light.size.elementMd / 2,
      width: light.size.elementMd,
      height: light.size.elementMd,
    });
    // Core's `50%`: still a circle where the theme's `radius.full` is square (Y2K).
    const y2k = renderWithTheme(
      <NavIcon id="nav" icon={<Icon icon="check" />} />,
      {theme: 'y2k'},
    );
    const box = flattenedStyle(findByTestID(y2k.root, 'nav'));
    expect(box.borderRadius).toBe((box.width as number) / 2);
    act(() => y2k.unmount());
    expect(iconTint(image(tree.root))).toBe(wireColor(light.color.onAccent));
    expect(flattenedStyle(image(tree.root))).toMatchObject({
      width: ICON_SIZE_DP.sm,
    });
  });

  it('display only: no role, no press handler; the icon stays decorative unless labelled', () => {
    const tree = mount(<NavIcon id="nav" icon={<Icon icon="check" />} />);
    const root = findByTestID(tree.root, 'nav');
    expect(root.props.accessibilityRole).toBeUndefined();
    expect(root.props.onPress).toBeUndefined();
    expect(findAllByRole(tree.root, 'image')).toHaveLength(0);
    const labelled = mount(
      <NavIcon icon={<Icon icon="check" label="Console" />} />,
    );
    expect(findAllByRole(labelled.root, 'image')).toHaveLength(1);
  });

  it('base props; isHidden hides it; no announcement', () => {
    const tree = mount(
      <NavIcon id="nav" isHidden icon={<Icon icon="check" />} />,
    );
    const root = findByTestID(tree.root, 'nav');
    expect(root.props.nativeID).toBe('nav');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(<NavIcon id="nav" icon={<Icon icon="check" />} />, root => [
      findByTestID(root, 'nav'),
      image(root),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(<NavIcon icon={<Icon icon="check" />} />);
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
