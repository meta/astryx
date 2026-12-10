// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenuFeaturedCard. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Image} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Text} from '../Text/Text';
import {MegaMenuContext} from './internal/context';
import {
  TopNavMegaMenuFeaturedCard,
  type TopNavMegaMenuFeaturedCardProps,
} from './TopNavMegaMenuFeaturedCard';
import {TOP_NAV_MEGA_MENU_FEATURED_CARD_CONTRACT} from './TopNavMegaMenuFeaturedCard.contract';
import {examples} from './TopNavMegaMenuFeaturedCard.examples';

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
const element = (props: Partial<TopNavMegaMenuFeaturedCardProps> = {}) => (
  <TopNavMegaMenuFeaturedCard id="card" title="New in Analytics" {...props} />
);

describe('TopNavMegaMenuFeaturedCard', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: title required; image is a URL; children a content slot; nothing web-only', () => {
    const core = TOP_NAV_MEGA_MENU_FEATURED_CARD_CONTRACT.core;
    expect([
      core.title?.required,
      core.image?.kind,
      core.children?.kind,
    ]).toEqual([true, 'string', 'content']);
    expect(TOP_NAV_MEGA_MENU_FEATURED_CARD_CONTRACT.webOnly).toEqual([]);
  });

  it('a muted card: title as a header in primary words, description secondary; custom content below', () => {
    const tree = mount(
      element({description: 'Cohorts', children: <Text>Extra</Text>}),
    );
    expect(flattenedStyle(findByTestID(tree.root, 'card'))).toMatchObject({
      backgroundColor: light.color.backgroundMuted,
      borderRadius: light.radius.container,
    });
    expectAccessible(findByText(tree.root, 'New in Analytics'), {
      role: 'header',
    });
    expect(flattenedStyle(findByText(tree.root, 'Cohorts'))).toMatchObject({
      color: light.color.textSecondary,
    });
    expect(findByText(tree.root, 'Extra')).toBeTruthy();
  });

  it('width: the card takes its parent’s width and never more; the image stretches to the card and scales with it', () => {
    // Round 6: the image’s `width: '100%'` resolved against the docs frame’s 320 cap, so the card ran past a narrower
    // example area and was clipped under its fade. Now nothing in the card claims a width of its own.
    const tree = mount(element({image: 'https://example.com/a.png'}));
    expect(flattenedStyle(findByTestID(tree.root, 'card'))).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: '100%',
    });
    const image = flattenedStyle(findByTestID(tree.root, 'card-image'));
    expect(image).toMatchObject({alignSelf: 'stretch', aspectRatio: 16 / 9});
    expect(image.width).toBeUndefined();
    // The docs frame is a fixed width that gives way to a narrower parent (no wider than a phone’s example area).
    const sample = renderWithTheme(
      <ExampleRenderer example={examples.examples[0]!} />,
    );
    mounted.push(sample);
    const frame = flattenedStyle(
      sample.root
        .findByType(TopNavMegaMenuFeaturedCard)
        .parent!.findAll(node => typeof node.type === 'string')[0]!,
    );
    expect(frame).toMatchObject({width: light.space.s10 * 6, maxWidth: '100%'});
    expect(frame.alignSelf).toBeUndefined();
  });

  it('image: decorative without imageAlt, an image element named by it otherwise; a rejected URL draws none', () => {
    const decorative = mount(element({image: 'https://example.com/a.png'}));
    const image = findByTestID(decorative.root, 'card-image');
    expect(image.props.accessibilityElementsHidden).toBe(true);
    expect(image.props.source).toEqual({uri: 'https://example.com/a.png'});
    const named = mount(
      element({image: 'https://example.com/a.png', imageAlt: 'Chart'}),
    );
    expectAccessible(findByTestID(named.root, 'card-image'), {
      role: 'image',
      label: 'Chart',
    });
    const rejected = mount(element({image: 'data:text/html,<b>x</b>'}));
    expect(rejected.root.findAllByType(Image)).toHaveLength(0);
    expect(queryByTestID(rejected.root, 'card-image')).toBeNull();
  });

  it('CTA: a B06 link with linkLabel that opens linkHref and closes the mega menu; none without linkLabel', () => {
    const close = jest.fn();
    const openURL = jest.fn();
    const tree = mount(
      <MegaMenuContext.Provider value={{layout: 'grid', close}}>
        {element({linkLabel: 'Read more', linkHref: 'https://example.com/n'})}
      </MegaMenuContext.Provider>,
      openURL,
    );
    const link = findByTestID(tree.root, 'card-link');
    expectAccessible(link, {role: 'link', label: 'Read more'});
    press(link);
    expect([openURL.mock.calls, close.mock.calls.length]).toEqual([
      [['https://example.com/n']],
      1,
    ]);
    expect(
      queryByTestID(
        mount(element({linkHref: 'https://example.com'})).root,
        'card-link',
      ),
    ).toBeNull();
  });

  it('base props on the card; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    const card = findByTestID(tree.root, 'card');
    expect(card.props.nativeID).toBe('card');
    expect(flattenedStyle(card)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element(), root => [
      findByTestID(root, 'card'),
      findByText(root, 'New in Analytics'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: core’s card body padding (space.s4)', () => {
    const tree = mount(element({description: 'Dashboards'}));
    const bodies = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).padding === light.space.s4 &&
        flattenedStyle(node).gap === light.space.s2,
    );
    expect(bodies).toHaveLength(1);
  });
});
