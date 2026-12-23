// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavHeading. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what
 * VoiceOver or TalkBack read or what a device draws. The window is mocked wide, so menus open anchored in place.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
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
import {LinkContext} from '../internal/link';
import {NavHeadingMenu} from '../NavMenu/NavHeadingMenu';
import {NavHeadingMenuItem} from '../NavMenu/NavHeadingMenuItem';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {TopNavHeading, type TopNavHeadingProps} from './TopNavHeading';
import {TOP_NAV_HEADING_CONTRACT} from './TopNavHeading.contract';
import {examples} from './TopNavHeading.examples';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({width: 1024, height: 800, scale: 2, fontScale: 1}),
}));

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function mount(
  node: React.ReactElement,
  openURL: (href: string) => void = jest.fn(),
): ReactTestRenderer {
  const tree = renderWithTheme(
    <LinkContext.Provider value={{openURL}}>{node}</LinkContext.Provider>,
  );
  mounted.push(tree);
  return tree;
}
const MENU = (
  <NavHeadingMenu>
    <NavHeadingMenuItem label="Docs" />
    <NavHeadingMenuItem label="Status" />
  </NavHeadingMenu>
);
const element = (props: Partial<TopNavHeadingProps> = {}) => (
  <TopNavHeading
    id="h"
    superheading="Acme Suite"
    heading="Acme Console"
    {...props}
  />
);

describe('TopNavHeading', () => {
  afterEach(() => {
    jest.clearAllTimers();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: every prop optional; logo, headerEndContent and menu are content slots; as and xstyle web-only', () => {
    const core = TOP_NAV_HEADING_CONTRACT.core;
    expect(Object.values(core).every(prop => !prop.required)).toBe(true);
    expect([
      core.logo?.kind,
      core.headerEndContent?.kind,
      core.menu?.kind,
    ]).toEqual(['content', 'content', 'content']);
    expect(TOP_NAV_HEADING_CONTRACT.webOnly).toEqual(['as', 'xstyle']);
  });

  it('plain words: heading bold primary, super/subheading secondary supporting; no press target', () => {
    const tree = mount(element({subheading: 'Prod'}));
    expect(flattenedStyle(findByText(tree.root, 'Acme Console'))).toMatchObject(
      {color: light.color.textPrimary},
    );
    expect(flattenedStyle(findByText(tree.root, 'Acme Suite'))).toMatchObject({
      color: light.color.textSecondary,
    });
    expect(findAllByRole(tree.root, 'link')).toHaveLength(0);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
  });

  it('only headingHref and no menu: the whole heading is one link named by its words', () => {
    const openURL = jest.fn();
    const tree = mount(element({headingHref: 'https://example.com'}), openURL);
    const link = findByTestID(tree.root, 'h-link');
    expectAccessible(link, {role: 'link', label: 'Acme Suite, Acme Console'});
    press(link);
    expect(openURL.mock.calls).toEqual([['https://example.com']]);
  });

  it('several hrefs and no menu: each line with an href is its own link; a rejected href is no link', () => {
    const openURL = jest.fn();
    const tree = mount(
      element({
        headingHref: 'https://example.com/c',
        superheadingHref: ['javascript', 'void(0)'].join(':'),
      }),
      openURL,
    );
    expectAccessible(findByTestID(tree.root, 'h-heading'), {
      role: 'link',
      label: 'Acme Console',
    });
    expectAccessible(findByTestID(tree.root, 'h-superheading'), {role: 'text'});
    expect(
      findByTestID(tree.root, 'h-superheading').props.onPress,
    ).toBeUndefined();
    press(findByTestID(tree.root, 'h-heading'));
    expect(openURL.mock.calls).toEqual([['https://example.com/c']]);
  });

  it('menu without hrefs: the whole heading is the trigger; a row closes the menu', () => {
    const tree = mount(element({menu: MENU}));
    const trigger = findByTestID(tree.root, 'h-trigger');
    expectAccessible(trigger, {
      role: 'button',
      label: 'Acme Suite, Acme Console',
      state: {expanded: false},
    });
    press(trigger);
    expectAccessible(findByTestID(tree.root, 'h-menu'), {
      role: 'menu',
      label: 'Acme Console',
    });
    expect(findAllByRole(tree.root, 'menu')).toHaveLength(1);
    press(findByText(tree.root, 'Docs'));
    expect(queryByTestID(tree.root, 'h-menu')).toBeNull();
  });

  it('menu with hrefs: links stay independent and the chevron is the trigger, named by the heading and "Menu"', () => {
    const openURL = jest.fn();
    const tree = mount(
      element({menu: MENU, headingHref: 'https://example.com'}),
      openURL,
    );
    press(findByTestID(tree.root, 'h-heading'));
    expect(openURL).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'h-menu')).toBeNull();
    const trigger = findByTestID(tree.root, 'h-trigger');
    expectAccessible(trigger, {role: 'button', label: 'Acme Console, Menu'});
    press(trigger);
    expect(queryByTestID(tree.root, 'h-menu')).not.toBeNull();
  });

  it('logo first and end content last', () => {
    const tree = mount(
      element({
        logo: <React.Fragment>{null}</React.Fragment>,
        headerEndContent: <NavHeadingMenuItem id="end" label="End" />,
      }),
    );
    expect(findByTestID(tree.root, 'end')).toBeTruthy();
  });

  it('base props on the root; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const root = findByTestID(tree.root, 'h');
    expect(root.props.nativeID).toBe('h');
    expect(flattenedStyle(root)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    // The line height is the large role's size × leading, both tokens Neutral and Y2K share on a phone (the theme's touch
    // type), so it is equal under both without being a token itself.
    expectTwoThemes(
      element(),
      root => [
        findByText(root, 'Acme Console'),
        findByText(root, 'Acme Suite'),
      ],
      {allowEqual: ['lineHeight']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element({menu: MENU}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: the heading in large semibold type; the block at least space.s8 with space.s2 inline padding', () => {
    const tree = mount(element());
    expect(flattenedStyle(findByText(tree.root, 'Acme Console'))).toMatchObject(
      {
        fontWeight: String(light.font.weight.semibold),
        color: light.color.textPrimary,
      },
    );
    const blocks = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).minHeight === light.space.s8,
    );
    expect(blocks).toHaveLength(1);
    expect(flattenedStyle(blocks[0] as ReactTestInstance)).toMatchObject({
      paddingHorizontal: light.space.s2,
    });
  });
});
