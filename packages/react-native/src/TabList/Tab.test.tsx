// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tab. These tests check what the view tree sets (roles, labels, states, styles, callbacks), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {selectingPlatform} from '../../test/platform';
import {
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {y2kTheme} from '../theme/generated/y2kTheme';
import {Tab, type TabProps} from './Tab';
import {TAB_CONTRACT} from './Tab.contract';
import {TAB_BAR_ICON_DP} from './Tab.styles';
import {examples} from './Tab.examples';
import {TabList} from './TabList';
import {wireColor} from '../Vector/internal/encode';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
/** Jest renders the iOS branch by default: React Native 0.88 gives `tab` no iOS trait, so a tab is a button inside TabList's `tabbar` row. */
const IOS_TAB_ROLE = 'button';
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function strip(
  props: Partial<TabProps> = {},
  list: {
    value?: string;
    onChange?: (value: string) => void;
    layout?: 'hug' | 'fill';
  } = {},
) {
  return (
    <TabList
      id="list"
      value={list.value ?? 'one'}
      onChange={list.onChange ?? jest.fn()}
      {...(list.layout ? {layout: list.layout} : null)}>
      <Tab id="one" value="one" label="One" {...props} />
      <Tab id="two" value="two" label="Two" />
    </TabList>
  );
}
const iconNames = (node: ReactTestInstance) =>
  node.findAllByType(Icon).map(icon => icon.props.icon as string);

describe('Tab', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: isLabelHidden defaults to false; panelId, as and xstyle are web-only', () => {
    expect(TAB_CONTRACT.core.isLabelHidden?.default).toBe(false);
    expect(TAB_CONTRACT.webOnly).toEqual(['panelId', 'as', 'xstyle']);
    expect(Tab.astryxPart).toBe('Tab');
  });

  it('role tab named by its label, with the selected state from the TabList', () => {
    const tree = mount(strip());
    expectAccessible(findByTestID(tree.root, 'one'), {
      role: IOS_TAB_ROLE,
      label: 'One',
      state: {selected: true},
    });
    expectAccessible(findByTestID(tree.root, 'two'), {
      role: IOS_TAB_ROLE,
      label: 'Two',
      state: {selected: false},
    });
  });

  it('iOS (A2): every tab has the same role and traits, only `selected` differs; place in the value; the row adds no trait', () => {
    selectingPlatform('ios', () => {
      const tree = mount(strip());
      const one = findByTestID(tree.root, 'one');
      const two = findByTestID(tree.root, 'two');
      expectAccessible(one, {
        role: 'button',
        label: 'One',
        state: {selected: true},
        value: {text: '1 of 2'},
      });
      expectAccessible(two, {
        role: 'button',
        label: 'Two',
        state: {selected: false},
        value: {text: '2 of 2'},
      });
      for (const key of [
        'accessibilityRole',
        'role',
        'accessibilityTraits',
        'accessible',
      ]) {
        expect(one.props[key]).toBe(two.props[key]);
      }
      expect(findByTestID(tree.root, 'list-row').props).toMatchObject({
        accessibilityRole: 'none',
        collapsable: false,
      });
    });
  });

  it('Android: role tab, selected state, its place "1 of 2" in the value; the row is a tablist', () => {
    selectingPlatform('android', () => {
      const tree = mount(strip());
      expectAccessible(findByTestID(tree.root, 'one'), {
        role: 'tab',
        label: 'One',
        state: {selected: true},
        value: {text: '1 of 2'},
      });
      expectAccessible(findByTestID(tree.root, 'two'), {
        role: 'tab',
        label: 'Two',
        state: {selected: false},
        value: {text: '2 of 2'},
      });
      expectAccessible(findByTestID(tree.root, 'list-row'), {role: 'tablist'});
      // Outside a strip there is no place to read.
      const alone = mount(<Tab id="alone" value="x" label="Alone" />);
      expect(
        findByTestID(alone.root, 'alone').props.accessibilityValue?.text,
      ).toBeUndefined();
    });
  });

  it('Android: the icon-only fill tab (the tab bar) keeps its label as the name, with state and place', () => {
    selectingPlatform('android', () => {
      const tree = mount(
        <TabList id="bar" value="two" onChange={jest.fn()} layout="fill">
          <Tab
            id="one"
            value="one"
            label="Home"
            icon={<Icon icon="check" />}
            isLabelHidden
          />
          <Tab
            id="two"
            value="two"
            label="Browse"
            icon={<Icon icon="search" />}
            isLabelHidden
          />
          <Tab
            id="three"
            value="three"
            label="Settings"
            icon={<Icon icon="info" />}
            isLabelHidden
          />
        </TabList>,
      );
      expectAccessible(findByTestID(tree.root, 'two'), {
        role: 'tab',
        label: 'Browse',
        state: {selected: true},
        value: {text: '2 of 3'},
      });
      expectAccessible(findByTestID(tree.root, 'three'), {
        role: 'tab',
        label: 'Settings',
        state: {selected: false},
        value: {text: '3 of 3'},
      });
    });
  });

  it('position words come from the strings catalog (localizable)', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(strip(), {
        strings: {positionOf: '{index}/{count}'},
      });
      mounted.push(tree);
      expectAccessible(findByTestID(tree.root, 'two'), {value: {text: '2/2'}});
    });
  });

  it('label colours: primary when selected, secondary at rest; no opacity', () => {
    const tree = mount(strip());
    expect(
      flattenedStyle(findByText(findByTestID(tree.root, 'one'), 'One')).color,
    ).toBe(light.color.textPrimary);
    expect(
      flattenedStyle(findByText(findByTestID(tree.root, 'two'), 'Two')).color,
    ).toBe(light.color.textSecondary);
    expect(
      flattenedStyle(findByTestID(tree.root, 'one')).opacity,
    ).toBeUndefined();
  });

  it('a press reports its value (also when already selected)', () => {
    const onChange = jest.fn();
    const tree = mount(strip({}, {onChange}));
    press(findByTestID(tree.root, 'two'));
    press(findByTestID(tree.root, 'one'));
    expect(onChange.mock.calls).toEqual([['two'], ['one']]);
  });

  it('outside a TabList it draws unselected and a press does nothing', () => {
    const tree = mount(<Tab id="alone" value="x" label="Alone" />);
    expectAccessible(findByTestID(tree.root, 'alone'), {
      role: IOS_TAB_ROLE,
      state: {selected: false},
    });
    expect(() => press(findByTestID(tree.root, 'alone'))).not.toThrow();
  });

  it('href: an accepted destination opens after onChange; a rejected one opens nothing', () => {
    const order: string[] = [];
    const openURL = jest.fn((href: string) => {
      order.push(`open ${href}`);
    });
    const onChange = (value: string) => order.push(`change ${value}`);
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        <TabList value="one" onChange={onChange}>
          <Tab
            id="docs"
            value="docs"
            label="Docs"
            href="https://example.com/docs"
          />
          <Tab id="bad" value="bad" label="Bad" href={SCRIPT_URL} />
        </TabList>
      </LinkContext.Provider>,
    );
    press(findByTestID(tree.root, 'docs'));
    press(findByTestID(tree.root, 'bad'));
    expect(order).toEqual([
      'change docs',
      'open https://example.com/docs',
      'change bad',
    ]);
  });

  it('isLabelHidden: no visible words, named by label; no long-press tooltip (a hold on a tab fires on release, rules.md R3/R9)', () => {
    const tree = mount(
      strip({isLabelHidden: true, icon: <Icon icon="search" />}),
    );
    const tab = findByTestID(tree.root, 'one');
    expect(() => findByText(tab, 'One')).toThrow();
    expectAccessible(tab, {role: IOS_TAB_ROLE, label: 'One'});
    const withLongPress = (id: string) =>
      tree.root.findAll(
        node =>
          node.props.testID === id &&
          typeof node.props.onLongPress === 'function',
      );
    expect(withLongPress('one')).toHaveLength(0);
    expect(withLongPress('two')).toHaveLength(0);
  });

  it('selectedIcon replaces icon while selected; end content follows the label', () => {
    const icons = {
      icon: <Icon icon="check" />,
      selectedIcon: <Icon icon="checkDouble" />,
      endContent: <Icon icon="info" />,
    };
    const selected = mount(strip(icons));
    expect(iconNames(findByTestID(selected.root, 'one'))).toEqual([
      'checkDouble',
      'info',
    ]);
    const rest = mount(strip(icons, {value: 'two'}));
    expect(iconNames(findByTestID(rest.root, 'one'))).toEqual([
      'check',
      'info',
    ]);
  });

  it('decorative icons are tinted with the label colour', () => {
    const tree = mount(strip({icon: <Icon icon="check" />}, {value: 'two'}));
    const image = findByTestID(tree.root, 'one').findAll(node =>
      isIconGlyph(node),
    )[0] as ReactTestInstance;
    expect(iconTint(image)).toBe(wireColor(light.color.textSecondary));
  });

  it('fill strip + icon: stacked (icon above label), selected tab in the accent; without icon a row', () => {
    const tree = mount(strip({icon: <Icon icon="check" />}, {layout: 'fill'}));
    expect(flattenedStyle(findByTestID(tree.root, 'one'))).toMatchObject({
      flexDirection: 'column',
      flexGrow: 1,
    });
    expect(
      flattenedStyle(findByText(findByTestID(tree.root, 'one'), 'One')).color,
    ).toBe(light.color.textAccent);
    expect(flattenedStyle(findByTestID(tree.root, 'two'))).toMatchObject({
      flexDirection: 'row',
      flexGrow: 1,
    });
  });

  it('fill strip + icon-only tab (isLabelHidden): the tab-bar arrangement, the selected icon tinted with the accent', () => {
    const iconOnly = (value: string) =>
      mount(
        <TabList value={value} onChange={jest.fn()} layout="fill">
          <Tab
            id="one"
            value="one"
            label="One"
            isLabelHidden
            icon={<Icon icon="check" />}
          />
          <Tab
            id="two"
            value="two"
            label="Two"
            isLabelHidden
            icon={<Icon icon="search" />}
          />
        </TabList>,
      );
    const tint = (tree: ReactTestRenderer, id: string) =>
      iconTint(
        findByTestID(tree.root, id).findAll(node =>
          isIconGlyph(node),
        )[0] as ReactTestInstance,
      );
    const tree = iconOnly('one');
    expect(flattenedStyle(findByTestID(tree.root, 'one'))).toMatchObject({
      flexDirection: 'column',
      flexGrow: 1,
    });
    // No selectedIcon passed: the plain icon takes the accent while selected, as a labelled tab-bar tab's ink does.
    expect(tint(tree, 'one')).toBe(light.color.textAccent);
    expect(tint(tree, 'two')).toBe(light.color.textSecondary);
    expectAccessible(findByTestID(tree.root, 'one'), {
      role: IOS_TAB_ROLE,
      label: 'One',
      state: {selected: true},
    });
    // Outside a fill strip an icon-only tab stays a strip tab: primary ink when selected.
    const hug = mount(
      <TabList value="one" onChange={jest.fn()}>
        <Tab
          id="one"
          value="one"
          label="One"
          isLabelHidden
          icon={<Icon icon="check" />}
        />
      </TabList>,
    );
    expect(tint(hug, 'one')).toBe(light.color.textPrimary);
  });

  it('fill tab-bar tabs keep a fixed icon frame: a 6× text size grows the label, never the glyph past size.elementMd', () => {
    const image = (tree: ReactTestRenderer, id: string) =>
      findByTestID(tree.root, id).findAll(node =>
        isIconGlyph(node),
      )[0] as ReactTestInstance;
    const bar = (textScale: number, theme: 'neutral' | 'y2k' = 'neutral') =>
      renderWithTheme(
        <TabList value="one" onChange={jest.fn()} layout="fill">
          <Tab id="one" value="one" label="Home" icon={<Icon icon="info" />} />
          <Tab
            id="two"
            value="two"
            label="Search"
            isLabelHidden
            icon={<Icon icon="search" />}
          />
          <Tab
            id="three"
            value="three"
            label="Settings"
            isLabelHidden
            icon={<Icon icon="check" size="sm" />}
          />
        </TabList>,
        {textScale, theme},
      );
    // Default size: core Icon `lg` (TAB_BAR_ICON_DP, 24 dp) for labelled and icon-only tab-bar tabs alike.
    const normal = bar(1);
    mounted.push(normal);
    expect(flattenedStyle(image(normal, 'one'))).toMatchObject({
      width: TAB_BAR_ICON_DP,
      height: TAB_BAR_ICON_DP,
    });
    expect(flattenedStyle(image(normal, 'two'))).toMatchObject({
      width: TAB_BAR_ICON_DP,
      height: TAB_BAR_ICON_DP,
    });
    // An explicit smaller size still draws smaller than the frame (core Icon `sm`, 16 dp).
    expect(flattenedStyle(image(normal, 'three')).width).toBe(16);
    // Text at 2×: the frame follows a quarter of the growth (24 × 1.25 = 30).
    const double = bar(2);
    mounted.push(double);
    expect(flattenedStyle(image(double, 'two')).width).toBe(30);
    // Text at 6×: the glyph stops at the theme's size.elementMd (Neutral 32 dp; Y2K 40 dp) while the label keeps growing.
    const huge = bar(6);
    mounted.push(huge);
    for (const id of ['one', 'two', 'three']) {
      const box = flattenedStyle(image(huge, id));
      expect([box.width, box.height]).toEqual([
        light.size.elementMd,
        light.size.elementMd,
      ]);
    }
    const frames = findByTestID(huge.root, 'two').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === light.size.elementMd &&
        flattenedStyle(node).justifyContent === 'center',
    );
    expect(frames.length).toBeGreaterThan(0);
    const label = flattenedStyle(
      findByText(findByTestID(huge.root, 'one'), 'Home'),
    );
    const restingLabel = flattenedStyle(
      findByText(findByTestID(normal.root, 'one'), 'Home'),
    );
    expect(label.fontSize).toBe((restingLabel.fontSize as number) * 6);
    expect(label).not.toHaveProperty('maxFontSizeMultiplier');
    const y2k = bar(6, 'y2k');
    mounted.push(y2k);
    expect(flattenedStyle(image(y2k, 'two')).width).toBe(
      y2kTheme.light.size.elementMd,
    );
    // The icon-only tab keeps its label as its accessible name and shows no words.
    expectAccessible(findByTestID(huge.root, 'two'), {
      role: IOS_TAB_ROLE,
      label: 'Search',
      state: {selected: false},
    });
    expect(
      findByTestID(huge.root, 'two').findAll(
        node =>
          node.props.children === 'Search' && typeof node.type === 'string',
      ),
    ).toHaveLength(0);
    // Outside a fill strip the icon still grows with the text (core Icon `sm` in a md strip, 16 × 6).
    const hug = renderWithTheme(
      <TabList value="one" onChange={jest.fn()}>
        <Tab id="one" value="one" label="Home" icon={<Icon icon="info" />} />
      </TabList>,
      {textScale: 6},
    );
    mounted.push(hug);
    expect(flattenedStyle(image(hug, 'one')).width).toBe(16 * 6);
  });

  it('size follows the strip (sm/md/lg element heights)', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const tree = mount(
        <TabList value="one" onChange={jest.fn()} size={size}>
          <Tab id={`t-${size}`} value="one" label="One" />
        </TabList>,
      );
      const key =
        size === 'sm' ? 'elementSm' : size === 'md' ? 'elementMd' : 'elementLg';
      expect(
        flattenedStyle(findByTestID(tree.root, `t-${size}`)).minHeight,
      ).toBe(light.size[key]);
    }
  });

  it('base props on the tab; isHidden hides it; no announcement', () => {
    const tree = mount(strip({isHidden: true}));
    const tab = findByTestID(tree.root, 'one');
    expect(tab.props.nativeID).toBe('one');
    expect(flattenedStyle(tab)).toMatchObject({display: 'none'});
    expect(tab.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(strip(), root => [
      findByText(findByTestID(root, 'one'), 'One'),
      findByTestID(root, 'one'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(strip());
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: core’s tab (space.s1 gap, label type at every size, semibold when selected)', () => {
    const tree = mount(strip());
    expect(flattenedStyle(findByTestID(tree.root, 'one'))).toMatchObject({
      gap: light.space.s1,
      paddingHorizontal: light.space.s3,
    });
    expect(flattenedStyle(findByText(tree.root, 'One'))).toMatchObject({
      fontWeight: String(light.font.weight.semibold),
      color: light.color.textPrimary,
    });
    expect(flattenedStyle(findByText(tree.root, 'Two'))).toMatchObject({
      fontWeight: String(light.font.weight.normal),
      color: light.color.textSecondary,
    });
  });
});
