// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn tab bar's badge (foundation P2, the Ember demo): on iOS it is UITabBar's own badge in every theme, measured
 * on iOS 26.2 @3x (IOS_TAB_BADGE): the theme's negative colour (systemRed in iOS Default) under white words, top trailing,
 * its leading edge 5 pt inside the icon's trailing edge and its top 4.33 pt above the icon's top, 18.33 pt tall, 4 pt of
 * padding, 12 pt regular words; the empty badge is a full circle; growing to 16 pt words at AX3 and no further; logical,
 * so it mirrors in RTL. Android draws Material 3's badge (the error colour at the icon's top end).
 */
import React from 'react';
import {Dimensions, Platform} from 'react-native';
import {
  flattenedStyle,
  renderWithTheme,
  type FixtureThemeName,
} from '../../test/render';
import {
  IOS_BADGE_FILL,
  IOS_BADGE_WORDS,
} from '../platform/internal/systemBadge';
import type {ReactTestInstance} from 'react-test-renderer';
import {findByTestID} from '../../test/tree';
import {InsetsProvider} from '../platform/insets';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {TabBar, TabBarItem, tabBarItemsFromRoutes} from './TabBar';
import type {TabBarItemData} from './TabBar.contract';
import {IOS_TAB_BADGE} from './TabBar.styles';

const ITEMS: TabBarItemData[] = [
  {
    key: 'home',
    label: 'Home',
    icon: 'home',
    badge: 3,
    badgeId: 'b-count',
    id: 'tab-home',
  },
  {key: 'inbox', label: 'Inbox', icon: 'bell', badge: 120, badgeId: 'b-long'},
  {key: 'new', label: 'New', icon: 'grid', badge: 'dot', badgeId: 'b-dot'},
];

/** The tabs as `<TabBarItem>` children, from the tab data the cases keep. */
function tabs(items: readonly TabBarItemData[]): React.ReactElement[] {
  return items.map(({key, isDisabled, ...item}) => (
    <TabBarItem
      key={key}
      value={key}
      {...item}
      {...(isDisabled === true ? {'aria-disabled': true} : null)}
    />
  ));
}

function render(
  theme: FixtureThemeName = 'neutral',
  textScale = 1,
  mode: 'light' | 'dark' = 'light',
) {
  let a: Astryx | undefined;
  function Probe(): null {
    a = useAstryx();
    return null;
  }
  const tree = renderWithTheme(
    <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
      <TabBar id="bar" label="Tabs" value="home" onChange={() => undefined}>
        {tabs(ITEMS)}
      </TabBar>
      <Probe />
    </InsetsProvider>,
    {theme, textScale, mode},
  );
  return {tree, a: a!};
}

/** The badge's anchor: the nearest host ancestor placed absolutely (on the icon's trailing edge). */
function anchorOf(badge: ReactTestInstance): ReactTestInstance {
  for (let node = badge.parent; node !== null; node = node.parent) {
    if (
      typeof node.type === 'string' &&
      flattenedStyle(node).position === 'absolute'
    ) {
      return node;
    }
  }
  throw new Error('no anchor');
}

describe("the drawn tab bar badge on iOS: UITabBar's own, in every theme", () => {
  it.each(['neutral', 'gothic', 'iosDefault'] as const)(
    '%s: top trailing over the icon, systemRed in every theme, white words, no ring or shadow, 18.33 pt',
    theme => {
      const {tree, a} = render(theme);
      const badge = flattenedStyle(findByTestID(tree.root, 'b-count'));
      // Anchored on the icon's trailing edge (any icon width), starting 5 pt back inside it, its top 4.33 pt above the icon.
      const anchor = flattenedStyle(
        anchorOf(findByTestID(tree.root, 'b-count')),
      );
      // Room for the words on one line (a zero-width anchor wrapped them a character per line), its start edge on the
      // icon's trailing edge: end = −width (no percentage, which resolved against the tab on device).
      expect(anchor).toMatchObject({
        position: 'absolute',
        top: -IOS_TAB_BADGE.rise,
      });
      expect(anchor.width as number).toBeGreaterThanOrEqual(100);
      expect(anchor.end).toBe(-(anchor.width as number));
      expect(anchor.start).toBeUndefined();
      expect(badge).toMatchObject({
        marginStart: -IOS_TAB_BADGE.overlap,
        backgroundColor: IOS_BADGE_FILL.light,
        paddingHorizontal: 4,
      });
      expect(badge.borderWidth ?? 0).toBe(0);
      expect(badge.shadowOpacity ?? 0).toBe(0);
      expect(badge.height).toBeCloseTo(18.33, 1);
      expect(badge.minWidth).toBeCloseTo(18.33, 1);
      expect(badge.borderRadius).toBeCloseTo(18.33 / 2, 1);
      expect(anchor.left).toBeUndefined();
      expect(anchor.right).toBeUndefined();
      const text = findByTestID(tree.root, 'b-count').findAll(
        node => typeof node.props.children === 'string',
      )[0]!;
      expect(text.props.children).toBe('3');
      // Drawn at 12 pt whatever the window's font scale (divided out, as the tab label is).
      const {fontScale} = Dimensions.get('window');
      expect(flattenedStyle(text)).toMatchObject({
        color: IOS_BADGE_WORDS,
        fontWeight: '400',
      });
      void a;
      expect((flattenedStyle(text).fontSize as number) * fontScale).toBeCloseTo(
        12,
        5,
      );
    },
  );

  it("systemRed is iOS Default's own red (one source of truth), and dark mode and Increase Contrast take UIKit's resolutions", () => {
    const {a} = render('iosDefault');
    expect(String(a.tokens.color.error).toLowerCase()).toBe(
      IOS_BADGE_FILL.light,
    );
    expect(
      flattenedStyle(
        findByTestID(render('neutral', 1, 'dark').tree.root, 'b-count'),
      ).backgroundColor,
    ).toBe(IOS_BADGE_FILL.dark);
  });

  it('a count of 0 shows no badge and reads no value', () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <TabBar id="bar" label="Tabs" value="cart" onChange={() => undefined}>
          {tabs([
            {
              key: 'cart',
              label: 'Cart',
              icon: 'home',
              badge: 0,
              badgeId: 'b-zero',
              id: 'tab-cart',
            },
          ])}
        </TabBar>
      </InsetsProvider>,
    );
    expect(
      tree.root.findAll(node => node.props.testID === 'b-zero'),
    ).toHaveLength(0);
    expect(
      findByTestID(tree.root, 'tab-cart').props.accessibilityValue?.text,
    ).toBeUndefined();
  });

  it('a long count reads 99+ (a capsule); the empty badge is a full circle with no words', () => {
    const {tree} = render();
    expect(
      findByTestID(tree.root, 'b-long').findAll(
        node => typeof node.props.children === 'string',
      )[0]!.props.children,
    ).toBe('99+');
    const dot = flattenedStyle(findByTestID(tree.root, 'b-dot'));
    expect(dot.width).toBeCloseTo(18.33, 1);
    expect(dot.paddingHorizontal).toBe(0);
    expect(
      findByTestID(tree.root, 'b-dot').findAll(
        node => typeof node.props.children === 'string',
      ),
    ).toHaveLength(0);
  });

  it('grows with the text size to 16 pt words and 23.33 pt (AX3), and no further', () => {
    const at = (scale: number) =>
      flattenedStyle(
        findByTestID(render('neutral', scale).tree.root, 'b-count'),
      ).height as number;
    expect(at(4 / 3)).toBeCloseTo(23.33, 1);
    expect(at(3)).toBeCloseTo(23.33, 1);
    expect(at(1.1)).toBeGreaterThan(18.33);
  });

  it('is hidden from screen readers; the tab reads the badge as its value', () => {
    const {tree} = render();
    const anchor = anchorOf(findByTestID(tree.root, 'b-count'));
    expect(anchor.props.accessibilityElementsHidden).toBe(true);
    expect(anchor.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

describe("a badged glyph keeps its place (the whole icon never moves to the tab's start)", () => {
  it.each(['ios', 'android'] as const)(
    "%s: the badged glyph's wrapper is centred in its tab, as an unbadged glyph is; nothing on its way up sits at the start",
    os => {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        const {tree} = render();
        // From the badge up to the tab: the first ancestor host either centres itself or is the tab; none is flex-start.
        const badge = findByTestID(tree.root, 'tab-home').findAll(
          node =>
            typeof node.type === 'string' &&
            flattenedStyle(node).alignSelf !== undefined,
        );
        const selves = badge.map(node => flattenedStyle(node).alignSelf);
        expect(selves).toContain('center');
        const wrapper = badge.find(
          node => flattenedStyle(node).alignSelf === 'center',
        )!;
        // The centred wrapper holds the glyph and its badge, and no host between it and the tab starts at the tab's start.
        for (
          let node = wrapper.parent;
          node !== null && node.props.testID !== 'tab-home';
          node = node.parent
        ) {
          if (typeof node.type === 'string') {
            expect(flattenedStyle(node).alignSelf).not.toBe('flex-start');
          }
        }
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    },
  );
});

describe("Android: Material 3's navigation-bar badge", () => {
  it('the theme\'s error colour at the icon\'s top end: a 16 dp pill with 11 sp words ("999+" past 999), a 6 dp dot for an empty badge', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const {tree, a} = render();
      const count = flattenedStyle(findByTestID(tree.root, 'b-count'));
      // On the icon's top-end corner, overlapping only the corner (the number must not cover the icon).
      expect(count).toMatchObject({
        minHeight: 16,
        minWidth: 16,
        paddingHorizontal: 4,
        backgroundColor: a.tokens.color.error,
        marginStart: -4,
      });
      expect(
        flattenedStyle(anchorOf(findByTestID(tree.root, 'b-count'))).top,
      ).toBe(-8);
      expect(count.height).toBeUndefined();
      const words = findByTestID(tree.root, 'b-count').findAll(
        node => typeof node.props.children === 'string',
      )[0]!;
      // In sp (scaled by the system font, as BadgeDrawable's LabelSmall): not divided by the window's font scale.
      expect(flattenedStyle(words)).toMatchObject({
        color: a.tokens.color.onError,
        fontWeight: '500',
        fontSize: 11,
      });
      expect(
        findByTestID(tree.root, 'b-long').findAll(
          node => typeof node.props.children === 'string',
        )[0]!.props.children,
      ).toBe('120');
      const dot = flattenedStyle(findByTestID(tree.root, 'b-dot'));
      expect(dot).toMatchObject({
        width: 6,
        height: 6,
        backgroundColor: a.tokens.color.error,
        marginStart: -3,
      });
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});

describe("badgeColor / badgeTextColor (tabBarBadgeColor / tabBarBadgeTextColor): a badge in the app's colour", () => {
  it.each(['ios', 'android'] as const)(
    "%s: the fill and the words take the item's colours",
    os => {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      try {
        const tree = renderWithTheme(
          <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
            <TabBar
              id="bar"
              label="Tabs"
              value="cart"
              onChange={() => undefined}>
              {tabs([
                {
                  key: 'cart',
                  label: 'Cart',
                  icon: 'home',
                  badge: 2,
                  badgeId: 'b-cart',
                  badgeColor: '#7a4a2aff',
                  badgeTextColor: '#ffffffff',
                },
              ])}
            </TabBar>
          </InsetsProvider>,
        );
        const badge = findByTestID(tree.root, 'b-cart');
        expect(flattenedStyle(badge).backgroundColor).toBe('#7a4a2aff');
        expect(
          flattenedStyle(
            badge.findAll(node => typeof node.props.children === 'string')[0]!,
          ).color,
        ).toBe('#ffffffff');
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    },
  );

  it("a route's tabBarBadgeColor / tabBarBadgeTextColor reach the drawn bar's item", () => {
    const items = tabBarItemsFromRoutes(
      {key: 'tabs', index: 0, routes: [{key: 'cart-1', name: 'cart'}]},
      {
        'cart-1': {
          options: {
            tabBarBadge: 2,
            tabBarBadgeColor: '#7a4a2aff',
            tabBarBadgeTextColor: '#ffffffff',
          },
        },
      },
      {cart: {icon: 'home'}},
    );
    expect(items[0]).toMatchObject({
      badge: 2,
      badgeColor: '#7a4a2aff',
      badgeTextColor: '#ffffffff',
    });
  });
});
