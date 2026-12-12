// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavSection. These tests check what the view tree sets (roles, styles, accessibility properties), not what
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
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {SideNav} from './SideNav';
import {SideNavItem} from './SideNavItem';
import {SideNavSection, type SideNavSectionProps} from './SideNavSection';
import {SIDE_NAV_SECTION_CONTRACT} from './SideNavSection.contract';
import {examples} from './SideNavSection.examples';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});
const section = (props: Partial<SideNavSectionProps> = {}) => (
  <SideNavSection id="sec" title="Workspace" {...props}>
    <SideNavItem id="dash" label="Dashboard" />
  </SideNavSection>
);

describe('SideNavSection', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: title required (kept with its meaning); isHeaderHidden false; xstyle web-only', () => {
    expect(SIDE_NAV_SECTION_CONTRACT.core.title?.required).toBe(true);
    expect(SIDE_NAV_SECTION_CONTRACT.core.isHeaderHidden?.default).toBe(false);
    expect(SIDE_NAV_SECTION_CONTRACT.webOnly).toEqual(['xstyle']);
    expect(SideNavSection.astryxPart).toBe('SideNavSection');
  });

  it('the title is a heading in secondary supporting text; the subtitle and end content follow; items after', () => {
    const tree = mount(
      section({subtitle: 'Shared', endContent: <Badge label="3" />}),
    );
    const [heading] = findAllByRole(tree.root, 'header');
    expect(heading).toBeDefined();
    expect(flattenedStyle(findByText(tree.root, 'Workspace')).color).toBe(
      light.color.textSecondary,
    );
    expect(findByText(tree.root, 'Shared')).toBeTruthy();
    expect(findByText(tree.root, '3')).toBeTruthy();
    expect(findByTestID(tree.root, 'dash')).toBeTruthy();
    expect(findByTestID(tree.root, 'sec').props.accessible).toBe(false);
  });

  it('isHeaderHidden: the words stay for screen readers only', () => {
    const tree = mount(section({isHeaderHidden: true}));
    expect(findAllByRole(tree.root, 'header')).toHaveLength(0);
    expect(tree.root.findByType(VisuallyHidden).props.children).toBe(
      'Workspace',
    );
  });

  it('in a collapsed rail: the title is hidden visually and a hairline stands for it', () => {
    const tree = mount(
      <SideNav collapsible={{isCollapsed: true}}>{section()}</SideNav>,
    );
    expect(tree.root.findByType(VisuallyHidden).props.children).toBe(
      'Workspace',
    );
    const rule = findByTestID(tree.root, 'sec').findAll(
      node =>
        (node.type as unknown) === 'View' &&
        flattenedStyle(node).height === light.size.borderWidth,
    );
    expect(rule).toHaveLength(1);
  });

  it('base props; isHidden hides it; no announcement', () => {
    const tree = mount(section({isHidden: true}));
    const root = findByTestID(tree.root, 'sec');
    expect(root.props.nativeID).toBe('sec');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expectAccessible(root, {accessible: false});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(section(), root => [
      findByText(root, 'Workspace'),
      findByTestID(root, 'sec'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(section());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: core’s space.s1 group padding, space.s1 header block padding, semibold title', () => {
    const tree = mount(section());
    expect(flattenedStyle(findByTestID(tree.root, 'sec'))).toMatchObject({
      paddingVertical: light.space.s1,
      gap: light.space.s0_5,
    });
    expect(flattenedStyle(findByText(tree.root, 'Workspace'))).toMatchObject({
      fontWeight: String(light.font.weight.semibold),
      color: light.color.textSecondary,
    });
  });
});
