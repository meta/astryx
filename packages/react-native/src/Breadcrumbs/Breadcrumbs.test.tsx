// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Breadcrumbs. These tests check what the view tree sets (roles, labels, styles, the fold computed from the layouts
 * it is given), not what VoiceOver or TalkBack read or what a device lays out.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {DropdownMenuItem} from '../DropdownMenu/DropdownMenuItem';
import {DropdownMenuCheckboxItem} from '../DropdownMenu/DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from '../DropdownMenu/DropdownMenuDivider';
import {DropdownMenuGroup} from '../DropdownMenu/DropdownMenuGroup';
import {DropdownMenuRadioGroup} from '../DropdownMenu/DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from '../DropdownMenu/DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from '../DropdownMenu/DropdownMenuSubMenu';
import {EN_US_STRINGS} from '../i18n/strings';
import {Icon} from '../Icon/Icon';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import * as aliases from './aliases';
import {BreadcrumbItem} from './BreadcrumbItem';
import {Breadcrumbs, type BreadcrumbsProps} from './Breadcrumbs';
import {BREADCRUMBS_CONTRACT} from './Breadcrumbs.contract';
import {examples} from './Breadcrumbs.examples';
import {foldSteps} from './internal/context';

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

const STEPS = ['Home', 'Spaces', 'Design', 'Astryx', 'Navigation'];
function trail(
  props: Partial<BreadcrumbsProps> = {},
  onClick?: (step: string) => void,
) {
  return (
    <Breadcrumbs id="crumbs" {...props}>
      {STEPS.map(step => (
        <BreadcrumbItem
          key={step}
          id={step}
          {...(onClick
            ? {onClick: () => onClick(step)}
            : {href: `https://example.com/${step}`})}>
          {step}
        </BreadcrumbItem>
      ))}
    </Breadcrumbs>
  );
}
function layout(node: ReactTestInstance, width: number): void {
  act(() => {
    (node.props.onLayout as (event: unknown) => void)({
      nativeEvent: {layout: {x: 0, y: 0, width, height: 24}},
    });
  });
}
function measure(tree: ReactTestRenderer, available: number, step = 80): void {
  STEPS.forEach(name => layout(findByTestID(tree.root, `${name}-step`), step));
  layout(findByTestID(tree.root, 'crumbs'), available);
}
const separators = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      (node.type as unknown) === 'View' &&
      node.props.accessibilityElementsHidden === true &&
      node.props.importantForAccessibility === 'no-hide-descendants' &&
      flattenedStyle(node).paddingVertical !== undefined,
  );

describe('Breadcrumbs', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (separator "/", default variant, label "Breadcrumb" = the catalog word); xstyle web-only', () => {
    const core = BREADCRUMBS_CONTRACT.core;
    expect([
      core.separator?.default,
      core.variant?.default,
      core.label?.default,
    ]).toEqual(['/', 'default', 'Breadcrumb']);
    expect(EN_US_STRINGS.breadcrumb).toBe(core.label?.default);
    expect(BREADCRUMBS_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('the BreadcrumbMenu aliases are the DropdownMenu parts themselves', () => {
    expect(aliases.BreadcrumbMenuItem).toBe(DropdownMenuItem);
    expect(aliases.BreadcrumbMenuCheckboxItem).toBe(DropdownMenuCheckboxItem);
    expect(aliases.BreadcrumbMenuRadioGroup).toBe(DropdownMenuRadioGroup);
    expect(aliases.BreadcrumbMenuRadioItem).toBe(DropdownMenuRadioItem);
    expect(aliases.BreadcrumbMenuGroup).toBe(DropdownMenuGroup);
    expect(aliases.BreadcrumbMenuDivider).toBe(DropdownMenuDivider);
    expect(aliases.BreadcrumbMenuSubMenu).toBe(DropdownMenuSubMenu);
  });

  it('X5: the trail is not an element; its name is a leading screen-reader-only element (label, else the catalog word)', () => {
    const tree = mount(trail());
    const root = findByTestID(tree.root, 'crumbs');
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    const name = tree.root.findByType(VisuallyHidden);
    expect(name.props.children).toBe('Breadcrumb');
    const labelled = mount(trail({label: 'Project path'}));
    expect(labelled.root.findByType(VisuallyHidden).props.children).toBe(
      'Project path',
    );
  });

  it('a decorative "/" between steps (none before the first); a custom icon separator', () => {
    const tree = mount(trail());
    const seps = separators(tree.root);
    expect(seps).toHaveLength(STEPS.length - 1);
    expect(findByText(seps[0] as ReactTestInstance, '/')).toBeTruthy();
    expect(
      flattenedStyle(findByText(seps[0] as ReactTestInstance, '/')).color,
    ).toBe(light.color.textSecondary);
    // Web parity: core spaces steps and a step's separator by `space.s1` gaps; the separator carries `space.s1` block padding.
    expect(flattenedStyle(seps[0] as ReactTestInstance)).toMatchObject({
      paddingVertical: light.space.s1,
    });
    expect(
      flattenedStyle(seps[0] as ReactTestInstance).paddingHorizontal,
    ).toBeUndefined();
    expect(flattenedStyle(findByTestID(tree.root, 'crumbs'))).toMatchObject({
      gap: light.space.s1,
    });
    const icons = mount(trail({separator: <Icon icon="chevronRight" />}));
    expect(
      icons.root
        .findAllByType(Icon)
        .filter(icon => icon.props.icon === 'chevronRight'),
    ).toHaveLength(STEPS.length - 1);
  });

  it('the last step is current unless another step says isCurrent', () => {
    const tree = mount(trail());
    expectAccessible(findByTestID(tree.root, 'Navigation'), {
      role: 'text',
      label: 'Navigation, current page',
    });
    expectAccessible(findByTestID(tree.root, 'Astryx'), {
      role: 'link',
      label: 'Astryx',
    });
    const explicit = mount(
      <Breadcrumbs>
        <BreadcrumbItem id="a" href="https://example.com/a">
          A
        </BreadcrumbItem>
        <BreadcrumbItem id="b" isCurrent>
          B
        </BreadcrumbItem>
        <BreadcrumbItem id="c" href="https://example.com/c">
          C
        </BreadcrumbItem>
      </Breadcrumbs>,
    );
    expectAccessible(findByTestID(explicit.root, 'b'), {
      role: 'text',
      label: 'B, current page',
    });
    expectAccessible(findByTestID(explicit.root, 'c'), {
      role: 'link',
      label: 'C',
    });
  });

  it('fits: nothing folds', () => {
    const tree = mount(trail());
    measure(tree, 800);
    expect(queryByTestID(tree.root, 'crumbs-overflow')).toBeNull();
    expect(findAllByRole(tree.root, 'link')).toHaveLength(4);
  });

  it('too narrow: middle steps fold into a "<n> more" menu after the first step; a row opens its step', () => {
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>{trail()}</LinkContext.Provider>,
    );
    measure(tree, 260);
    expect(findByTestID(tree.root, 'crumbs-overflow')).toBeTruthy();
    expect(queryByTestID(tree.root, 'Spaces')).toBeNull();
    expect(queryByTestID(tree.root, 'Astryx')).toBeNull();
    expect(findByTestID(tree.root, 'Home')).toBeTruthy();
    expect(findByTestID(tree.root, 'Navigation')).toBeTruthy();
    const trigger = findByTestID(tree.root, 'crumbs-more');
    expectAccessible(trigger, {role: 'button', label: '3 more'});
    press(trigger);
    expect(
      findAllByRole(tree.root, 'menuitem').map(
        row => row.props.accessibilityLabel,
      ),
    ).toEqual(['Spaces', 'Design', 'Astryx']);
    press(findByText(tree.root, 'Design'));
    expect(openURL).toHaveBeenCalledWith('https://example.com/Design');
  });

  it('a folded step’s onClick runs from its menu row', () => {
    const onClick = jest.fn();
    const tree = mount(trail({}, onClick));
    measure(tree, 260);
    press(findByTestID(tree.root, 'crumbs-more'));
    press(findByText(tree.root, 'Spaces'));
    expect(onClick).toHaveBeenCalledWith('Spaces');
  });

  it('still too wide with every middle step folded: the last step may truncate', () => {
    const tree = mount(trail());
    measure(tree, 150);
    expect(
      flattenedStyle(findByTestID(tree.root, 'Navigation-step')),
    ).toMatchObject({flexShrink: 1});
    expect(flattenedStyle(findByTestID(tree.root, 'Home-step'))).toMatchObject({
      flexShrink: 0,
    });
  });

  it('foldSteps: fewest middle steps; nothing before every step is measured', () => {
    expect(foldSteps([80, 80, 80, 80], 400, 50)).toEqual({
      collapsed: [],
      isSaturated: false,
    });
    expect(foldSteps([80, 80, 80, 80], 250, 50)).toEqual({
      collapsed: [1, 2],
      isSaturated: false,
    });
    expect(foldSteps([80, 80, 80, 80], 100, 50)).toEqual({
      collapsed: [1, 2],
      isSaturated: true,
    });
    expect(foldSteps([80, undefined, 80], 10, 50)).toEqual({
      collapsed: [],
      isSaturated: false,
    });
    expect(foldSteps([300, 300], 100, 50)).toEqual({
      collapsed: [],
      isSaturated: true,
    });
  });

  it('base props on the trail; isHidden hides it; no announcement', () => {
    const tree = mount(trail({isHidden: true}));
    const root = findByTestID(tree.root, 'crumbs');
    expect(root.props.nativeID).toBe('crumbs');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(trail({variant: 'supporting'}), root => [
      findByText(separators(root)[0] as ReactTestInstance, '/'),
      findByText(root, 'Home'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(trail());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
