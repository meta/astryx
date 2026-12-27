// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SideNavHeading. These tests check what the view tree sets (roles, labels, states, callbacks), not what VoiceOver or
 * TalkBack read or what a device draws. The menu Popover is drawn in place (no LayerProvider).
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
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
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {LinkContext} from '../internal/link';
import {NavIcon} from '../NavIcon/NavIcon';
import {Popover} from '../Popover/Popover';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {SideNav} from './SideNav';
import {SideNavHeading, type SideNavHeadingProps} from './SideNavHeading';
import {SIDE_NAV_HEADING_CONTRACT} from './SideNavHeading.contract';
import {examples} from './SideNavHeading.examples';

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
const heading = (props: Partial<SideNavHeadingProps> = {}) => (
  <SideNavHeading id="h" heading="Acme Console" {...props} />
);
const MENU = <Button id="switch" label="Switch workspace" variant="ghost" />;

describe('SideNavHeading', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: heading required; links, menu and end content optional; nothing web-only', () => {
    expect(SIDE_NAV_HEADING_CONTRACT.core.heading?.required).toBe(true);
    expect(SIDE_NAV_HEADING_CONTRACT.core.menu?.kind).toBe('content');
    expect(SIDE_NAV_HEADING_CONTRACT.webOnly).toEqual([]);
    expect(SideNavHeading.astryxPart).toBe('SideNavHeading');
  });

  it('lines: superheading, heading (a header in primary label text), subheading; the icon and end content beside', () => {
    const tree = mount(
      heading({
        superheading: 'Acme Inc.',
        subheading: 'Production',
        icon: <NavIcon id="nav" icon={<Icon icon="wrench" />} />,
        headerEndContent: <Badge label="Beta" />,
      }),
    );
    expectAccessible(findByText(tree.root, 'Acme Console'), {role: 'header'});
    expect(flattenedStyle(findByText(tree.root, 'Acme Console')).color).toBe(
      light.color.textPrimary,
    );
    expect(flattenedStyle(findByText(tree.root, 'Production')).color).toBe(
      light.color.textSecondary,
    );
    expect(findByText(tree.root, 'Acme Inc.')).toBeTruthy();
    expect(findByTestID(tree.root, 'nav')).toBeTruthy();
    expect(findByText(tree.root, 'Beta')).toBeTruthy();
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
  });

  it('large text: each line may take two lines (one, ellipsized, below AX1), so the name is not cut short in the column (A3 #69)', () => {
    const lines = (textScale: number) => {
      const tree = renderWithTheme(
        <SideNavHeading
          heading="Acme Console"
          subheading="Production"
          headingHref="https://example.com"
        />,
        {textScale},
      );
      return ['Acme Console', 'Production'].map(
        words => findByText(tree.root, words).props.numberOfLines as number,
      );
    };
    expect(lines(1)).toEqual([1, 1]);
    expect(lines(1.59)).toEqual([1, 1]);
    expect(lines(1.6)).toEqual([2, 2]);
    expect(lines(3.1)).toEqual([2, 2]);
  });

  it('a line with an accepted href is a link that opens it', () => {
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {heading({
          headingHref: 'https://example.com/',
          subheading: 'Production',
          subheadingHref: 'https://example.com/env',
        })}
      </LinkContext.Provider>,
    );
    const links = findAllByRole(tree.root, 'link');
    expect(links.map(link => link.props.accessibilityLabel)).toEqual([
      'Acme Console',
      'Production',
    ]);
    press(links[1]!);
    expect(openURL).toHaveBeenCalledWith('https://example.com/env');
  });

  it('menu without links: the whole row is the trigger (button, expanded state, every line in its name)', () => {
    const tree = mount(heading({subheading: 'Production', menu: MENU}));
    const row = findByTestID(tree.root, 'h');
    expectAccessible(row, {
      role: 'button',
      label: 'Acme Console, Production',
      state: {expanded: false},
    });
    const popover = tree.root.findByType(Popover);
    expect(popover.props.label).toBe('Acme Console');
    act(() => (popover.props.onOpenChange as (open: boolean) => void)(true));
    expectAccessible(findByTestID(tree.root, 'h'), {state: {expanded: true}});
    expect(findByTestID(tree.root, 'switch')).toBeTruthy();
  });

  it('menu with a link: the heading navigates and a separate chevron button opens the menu', () => {
    const tree = mount(
      heading({headingHref: 'https://example.com/', menu: MENU}),
    );
    expectAccessible(findAllByRole(tree.root, 'link')[0]!, {
      label: 'Acme Console',
    });
    const chevron = tree.root.findByType(IconButton);
    expect(chevron.props).toMatchObject({
      label: 'Acme Console',
      icon: 'chevronDown',
    });
    expect(tree.root.findByType(Popover).findByType(IconButton)).toBe(chevron);
    expect(queryByTestID(tree.root, 'switch')).toBeNull();
  });

  it('in a collapsed rail: only the icon (or the first letter); the words stay for screen readers', () => {
    const tree = mount(
      <SideNav
        collapsible={{isCollapsed: true}}
        header={heading({
          subheading: 'Production',
          headerEndContent: <Badge label="Beta" />,
        })}
      />,
    );
    expect(tree.root.findByType(VisuallyHidden).props.children).toBe(
      'Acme Console, Production',
    );
    expect(findByText(findByTestID(tree.root, 'h'), 'A')).toBeTruthy();
    expect(() => findByText(tree.root, 'Beta')).toThrow();
  });

  it('base props on the heading; isHidden hides it; no announcement', () => {
    const tree = mount(heading({isHidden: true}));
    const root = findByTestID(tree.root, 'h');
    expect(root.props.nativeID).toBe('h');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    // The heading's large type: both themes adapt it to the same phone leading (DECISIONS B1).
    expectTwoThemes(
      heading({subheading: 'Production'}),
      root => [
        findByText(root, 'Acme Console'),
        findByText(root, 'Production'),
        findByTestID(root, 'h'),
      ],
      {allowEqual: ['lineHeight']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(heading({menu: MENU}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: the heading in large semibold type; the block at least space.s8 with space.s2 inline padding', () => {
    const tree = mount(heading());
    expect(flattenedStyle(findByText(tree.root, 'Acme Console'))).toMatchObject(
      {
        fontWeight: String(light.font.weight.semibold),
        color: light.color.textPrimary,
      },
    );
    expect(flattenedStyle(findByTestID(tree.root, 'h'))).toMatchObject({
      minHeight: light.space.s8,
      paddingHorizontal: light.space.s2,
    });
  });
});
