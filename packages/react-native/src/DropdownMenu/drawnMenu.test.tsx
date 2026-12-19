// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn menu's platform looks (src/platform/drawnMenu.ts, internal/drawnLook) and its outside-tap behaviour. These
 * tests check what the view tree sets (styles, accessibility properties, which view takes a touch, animation values),
 * not what a device draws or what VoiceOver or TalkBack read. Jest runs with fake timers.
 */
import React from 'react';
import {destructiveTextFor} from '../theme/contrast';
import {Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {
  findAllByRole,
  findByTestID,
  findByText,
  isIconGlyph,
  press,
  queryByTestID,
} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {MATERIAL_MENU_METRICS, UIMENU_METRICS} from '../platform/drawnMenu';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu, type DropdownMenuProps} from './DropdownMenu';
import type {DropdownMenuOption} from './DropdownMenu.contract';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from './DropdownMenuDivider';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const light = neutralTheme.light;
const ITEMS: readonly DropdownMenuOption[] = [
  {label: 'Edit', icon: 'wrench', description: 'Change the title'},
  {type: 'divider'},
  {label: 'Locked', isDisabled: true},
  {label: 'Delete', variant: 'destructive'},
];
const mounted: ReactTestRenderer[] = [];
const mount = (props: Partial<DropdownMenuProps> = {}, layer = false) => {
  const menu = (
    <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} {...props} />
  );
  const tree = renderWithTheme(
    layer ? <LayerProvider id="layers">{menu}</LayerProvider> : menu,
  );
  mounted.push(tree);
  return tree;
};
const rows = (tree: ReactTestRenderer) => findAllByRole(tree.root, 'menuitem');
const row = (tree: ReactTestRenderer, label: string) =>
  rows(tree).find(node =>
    node.props.accessibilityLabel?.startsWith(label),
  ) as ReactTestInstance;
/** Host Image nodes (icons) inside a row, in order, and the label Text's index among the row's host children. */
const iconBeforeText = (node: ReactTestInstance) => {
  const order = node
    .findAll(child => isIconGlyph(child) || (child.type as unknown) === 'Text')
    .map(child => String(child.type));
  return order.indexOf('Image') < order.indexOf('Text');
};
function placeInPlace(tree: ReactTestRenderer): ReactTestInstance {
  act(() =>
    findByTestID(tree.root, 'm-anchor').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
    }),
  );
  const surface = findByTestID(tree.root, 'm-menu-surface');
  act(() =>
    surface.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 260, height: 200}},
    }),
  );
  return findByTestID(tree.root, 'm-menu-surface');
}

afterEach(() => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

describe('drawn menu, iOS look (UIMenu)', () => {
  useMenuLook('ios');

  it('panel: popover fill, the system radius and width, a large soft shadow, no core padding', () => {
    const tree = mount({isMenuOpen: true});
    const style = flattenedStyle(findByTestID(tree.root, 'm-menu-surface'));
    expect(style).toMatchObject({
      backgroundColor: light.color.backgroundPopover,
      borderRadius: UIMENU_METRICS.containerRadius,
      minWidth: UIMENU_METRICS.minWidth,
      padding: 0,
      paddingVertical: UIMENU_METRICS.containerPaddingBlock,
    });
    expect(style.boxShadow).toEqual(light.shadow.high);
  });

  it('header and footer: inset like the rows, so caller content clears the panel’s corners (the panel has no side padding)', () => {
    const tree = mount({
      isMenuOpen: true,
      header: <Text>Showing 3 of 12</Text>,
      footer: <Text>Manage labels</Text>,
    });
    for (const words of ['Showing 3 of 12', 'Manage labels']) {
      let slot: ReactTestInstance | null = findByText(tree.root, words);
      while (
        slot &&
        (flattenedStyle(slot) as {paddingStart?: number}).paddingStart ===
          undefined
      ) {
        slot = slot.parent;
      }
      expect(flattenedStyle(slot!)).toMatchObject({
        alignSelf: 'stretch',
        paddingStart: UIMENU_METRICS.rowPaddingStart,
        paddingEnd: UIMENU_METRICS.rowPaddingEnd,
        paddingVertical: light.space.s1,
      });
    }
  });

  it('rows: 42 pt tall, 17 pt titles over 15 pt subtitles, the icon leading (iOS 26+); core content tokens for ink', () => {
    const tree = mount({isMenuOpen: true});
    expect(flattenedStyle(row(tree, 'Edit'))).toMatchObject({
      minHeight: UIMENU_METRICS.rowMinHeight,
      paddingStart: UIMENU_METRICS.rowPaddingStart,
      paddingEnd: UIMENU_METRICS.rowPaddingEnd,
    });
    expect(flattenedStyle(findByText(tree.root, 'Edit'))).toMatchObject({
      fontSize: UIMENU_METRICS.type.title.size,
      lineHeight: UIMENU_METRICS.type.title.lineHeight,
      color: light.color.textPrimary,
    });
    expect(
      flattenedStyle(findByText(tree.root, 'Change the title')),
    ).toMatchObject({
      fontSize: UIMENU_METRICS.type.subtitle.size,
      color: light.color.textSecondary,
    });
    expect(iconBeforeText(row(tree, 'Edit'))).toBe(true);
    // The rows hug their content: once the scroll view reports its content height, that is its height (under the cap).
    const scroll = findByTestID(tree.root, 'm-menu-scroll');
    expect(flattenedStyle(scroll)).toMatchObject({flexGrow: 0, maxHeight: 300});
    act(() => scroll.props.onContentSizeChange(250, 180));
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-scroll')),
    ).toMatchObject({height: 180, maxHeight: 300});
    act(() =>
      findByTestID(tree.root, 'm-menu-scroll').props.onContentSizeChange(
        250,
        900,
      ),
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-scroll')),
    ).toMatchObject({height: 300});
    expect(flattenedStyle(findByText(tree.root, 'Delete')).color).toBe(
      destructiveTextFor(light.color),
    );
    expect(flattenedStyle(findByText(tree.root, 'Locked')).color).toBe(
      light.color.textDisabled,
    );
  });

  it('checkable rows: a leading checkmark when checked, and every row of the view reserves the column', () => {
    const tree = mount({
      isMenuOpen: true,
      items: [],
      children: [
        <DropdownMenuCheckboxItem
          key="a"
          id="wrap"
          label="Wrap lines"
          value
          onChange={() => undefined}
        />,
        <DropdownMenuItem key="b" id="plain" label="Plain" />,
      ],
    });
    const checked = findByTestID(tree.root, 'wrap');
    expectAccessible(checked, {role: 'menuitem', state: {checked: true}});
    expect(checked.findAll(node => isIconGlyph(node))).toHaveLength(1);
    expect(iconBeforeText(checked)).toBe(true);
    // A row with the checkmark column starts nearer the edge, so its title lines up 44 pt in (the system's).
    expect(flattenedStyle(checked)).toMatchObject({
      paddingStart: UIMENU_METRICS.markRowPaddingStart,
    });
    // The plain row has an empty column of the same width before its words.
    const plain = findByTestID(tree.root, 'plain');
    const firstChild = plain.findAll(
      node => typeof node.type === 'string' && node !== plain,
    )[0] as ReactTestInstance;
    expect(flattenedStyle(firstChild).width).toBe(UIMENU_METRICS.markColumn);
  });

  it('sections: a 13 pt section title (a header) and an inset hairline divider hidden from screen readers', () => {
    const tree = mount({
      isMenuOpen: true,
      items: [],
      children: [
        <DropdownMenuGroup key="g" title="Sort by">
          <DropdownMenuItem label="Name" />
        </DropdownMenuGroup>,
        <DropdownMenuDivider key="d" id="rule" />,
        <DropdownMenuItem key="i" label="Refresh" />,
      ],
    });
    const title = findByText(tree.root, 'Sort by');
    expectAccessible(title, {role: 'header'});
    expect(flattenedStyle(title)).toMatchObject({
      fontSize: UIMENU_METRICS.type.sectionTitle.size,
      color: light.color.textSecondary,
    });
    const rule = findByTestID(tree.root, 'rule');
    expect(flattenedStyle(rule)).toMatchObject({
      height: light.size.borderWidth,
      marginHorizontal: UIMENU_METRICS.separatorInset,
    });
    expect(rule.props.accessibilityElementsHidden).toBe(true);
  });

  it('highlight: UIMenu’s platter — inset from the panel’s sides with the concentric corner, never a full-width band', () => {
    const tree = mount({isMenuOpen: true});
    const edit = row(tree, 'Edit');
    const f = finger(edit, 20, 20, 0);
    act(() => jest.advanceTimersByTime(300));
    const inset = UIMENU_METRICS.highlightInset;
    const fill = edit.find(
      node =>
        (node.type as unknown) === 'View' &&
        flattenedStyle(node).backgroundColor === light.color.overlayPressed,
    );
    expect(flattenedStyle(fill)).toMatchObject({
      position: 'absolute',
      start: inset,
      end: inset,
      borderRadius: UIMENU_METRICS.containerRadius - inset,
    });
    // The row itself paints nothing: the band would square off the pill's ends (a one-row panel is a pill).
    expect(flattenedStyle(row(tree, 'Edit')).backgroundColor).toBeUndefined();
    f.cancel();
  });

  it('accessibility: the panel holds one menu named by the trigger; rows are menu items with their state', () => {
    const tree = mount({isMenuOpen: true});
    expectAccessible(findByTestID(tree.root, 'm-menu'), {
      role: 'menu',
      label: 'Actions',
    });
    expect(rows(tree).map(node => node.props.accessibilityLabel)).toEqual([
      'Edit, Change the title',
      'Locked',
      'Delete',
    ]);
    expectAccessible(row(tree, 'Locked'), {state: {disabled: true}});
    expect(
      findByTestID(tree.root, 'm-menu-surface').props.onAccessibilityEscape,
    ).toEqual(expect.any(Function));
  });

  it('appear: once placed the panel grows from the trigger (scale and opacity animate)', () => {
    const timing = jest.spyOn(require('react-native').Animated, 'timing');
    const tree = mount();
    press(findByTestID(tree.root, 'm'));
    const surface = placeInPlace(tree);
    const style = flattenedStyle(surface);
    expect(style.transform).toEqual([{scale: UIMENU_METRICS.appearScale}]);
    expect(style.opacity).toBe(0);
    expect(style.transformOrigin).toEqual([60, 0, 0]);
    expect(timing).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({toValue: 1, duration: light.motion.fast}),
    );
  });

  it('Reduce Motion: the panel appears at once, unscaled, with no animation', () => {
    const timing = jest.spyOn(require('react-native').Animated, 'timing');
    const tree = mount();
    fakeAccessibilityInfo.set('reduceMotion', true);
    press(findByTestID(tree.root, 'm'));
    const style = flattenedStyle(placeInPlace(tree));
    expect(style.transform).toBeUndefined();
    expect(style.opacity).toBeUndefined();
    expect(timing).not.toHaveBeenCalled();
  });
});

describe('drawn menu, Android look (Material 3)', () => {
  useMenuLook('android');

  it('panel and rows: 4 dp corners, level-2 shadow, 48 dp rows, label-large words, the icon leading', () => {
    const tree = mount({isMenuOpen: true});
    const surface = flattenedStyle(findByTestID(tree.root, 'm-menu-surface'));
    expect(surface).toMatchObject({
      backgroundColor: light.color.backgroundPopover,
      borderRadius: MATERIAL_MENU_METRICS.containerRadius,
      maxWidth: MATERIAL_MENU_METRICS.maxWidth,
    });
    expect(surface.boxShadow).toEqual(light.shadow.low);
    expect(flattenedStyle(row(tree, 'Edit'))).toMatchObject({
      minHeight: MATERIAL_MENU_METRICS.rowMinHeight,
      paddingHorizontal: MATERIAL_MENU_METRICS.rowPaddingInline,
    });
    expect(flattenedStyle(findByText(tree.root, 'Edit'))).toMatchObject({
      fontSize: MATERIAL_MENU_METRICS.type.label.size,
      color: light.color.textPrimary,
    });
    expect(iconBeforeText(row(tree, 'Edit'))).toBe(true);
    expect(flattenedStyle(findByText(tree.root, 'Delete')).color).toBe(
      destructiveTextFor(light.color),
    );
  });

  it('rows keep the ripple (android_ripple) and grow from the anchor edge', () => {
    const tree = mount();
    press(findByTestID(tree.root, 'm'));
    const pressable = tree.root.find(
      node =>
        node.props.android_ripple !== undefined &&
        node.props.accessibilityLabel === 'Edit, Change the title',
    );
    expect(pressable.props.android_ripple).toMatchObject({
      color: light.color.overlayPressed,
    });
    expect(flattenedStyle(placeInPlace(tree)).transform).toEqual([
      {scale: MATERIAL_MENU_METRICS.appearScale},
    ]);
  });
});

describe('drawn menu height: a platform look grows to the room it has (M2: "Export as" cut off on Android)', () => {
  useMenuLook('android');

  /** The doc site's compound example: a group, a radio group and a sub-menu (nine entries; 452 dp of Material rows). */
  const COMPOUND = (
    <DropdownMenu id="m" button={{label: 'View'}} items={[]}>
      <DropdownMenuGroup title="Show">
        <DropdownMenuCheckboxItem
          label="Grid lines"
          value
          onChange={() => undefined}
        />
        <DropdownMenuCheckboxItem
          label="Hidden files"
          value={false}
          onChange={() => undefined}
        />
      </DropdownMenuGroup>
      <DropdownMenuDivider />
      <DropdownMenuRadioGroup
        label="Sort by"
        value="newest"
        onChange={() => undefined}>
        <DropdownMenuRadioItem value="newest" label="Newest" />
        <DropdownMenuRadioItem value="oldest" label="Oldest" />
        <DropdownMenuRadioItem value="name" label="Name" />
      </DropdownMenuRadioGroup>
      <DropdownMenuDivider />
      <DropdownMenuSubMenu label="Export as" icon="upload">
        <DropdownMenuItem label="PDF" />
        <DropdownMenuItem label="CSV" />
      </DropdownMenuSubMenu>
    </DropdownMenu>
  );
  const openInLayer = (anchorY: number) => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">{COMPOUND}</LayerProvider>,
    );
    mounted.push(tree);
    const anchor = findByTestID(tree.root, 'm-anchor');
    const owner = anchor.instance ? anchor : anchor.parent;
    (owner?.instance as {measureInWindow: Measure}).measureInWindow =
      callback => callback(140, anchorY, 120, 44);
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    press(findByTestID(tree.root, 'm'));
    act(() =>
      findByTestID(tree.root, 'm-anchor').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    return tree;
  };

  it('the rows are not capped at core’s 300 dp: with room, every row shows, the sub-menu row included', () => {
    const tree = openInLayer(700);
    const scroll = findByTestID(tree.root, 'm-menu-scroll');
    act(() => scroll.props.onContentSizeChange(240, 452));
    const style = flattenedStyle(findByTestID(tree.root, 'm-menu-scroll'));
    expect(style.maxHeight).toBeGreaterThan(452);
    expect(style.height).toBe(452);
    expect(row(tree, 'Export as')).toBeDefined();
  });

  it('past the room on the roomier side it scrolls (the budget is that room, not 300)', () => {
    const tree = openInLayer(700);
    const scroll = findByTestID(tree.root, 'm-menu-scroll');
    const room = flattenedStyle(scroll).maxHeight as number;
    act(() => scroll.props.onContentSizeChange(240, room + 400));
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-scroll')).height,
    ).toBe(room);
    expect(room).toBeLessThan(700);
  });

  it('the sub-menu row drills in to its rows', () => {
    const tree = openInLayer(700);
    press(row(tree, 'Export as'));
    expect(findByText(tree.root, 'PDF')).toBeDefined();
    expect(findByText(tree.root, 'CSV')).toBeDefined();
  });

  it('menuMaxHeight still wins', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={ITEMS}
          menuMaxHeight={120}
          isMenuOpen
        />
      </LayerProvider>,
    );
    mounted.push(tree);
    const anchor = findByTestID(tree.root, 'm-anchor');
    const owner = anchor.instance ? anchor : anchor.parent;
    (owner?.instance as {measureInWindow: Measure}).measureInWindow =
      callback => callback(140, 100, 120, 44);
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-scroll')).maxHeight,
    ).toBe(120);
  });
});

describe('drawn menu, outside taps (rule R13, the M1 tap-through)', () => {
  useMenuLook('ios');

  it('a tap outside closes the menu on touch-down and never reaches what is under it', () => {
    const onPagePress = jest.fn();
    const onOpenChange = jest.fn();
    const menu = (
      <DropdownMenu
        id="m"
        button={{label: 'Actions'}}
        items={ITEMS}
        onOpenChange={onOpenChange}
      />
    );
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <View>
          <Text testID="page" onPress={onPagePress}>
            Page link
          </Text>
          {menu}
        </View>
      </LayerProvider>,
    );
    mounted.push(tree);
    const anchor = findByTestID(tree.root, 'm-anchor');
    const owner = anchor.instance ? anchor : anchor.parent;
    (owner?.instance as {measureInWindow: Measure}).measureInWindow =
      callback => callback(40, 100, 120, 44);
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    press(findByTestID(tree.root, 'm'));
    act(() =>
      findByTestID(tree.root, 'm-anchor').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    // The LayerProvider's dismiss shield (R13) supersedes the drawn menu's own catcher: it lies over the whole layer
    // host, above the page and under the panel; it draws nothing and is not an accessibility element.
    const shield = findByTestID(tree.root, 'astryx-layer-dismiss-shield');
    expect(flattenedStyle(shield)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
    });
    expect(flattenedStyle(shield).backgroundColor).toBeUndefined();
    expect(shield.props.accessible).toBe(false);
    const host = findByTestID(tree.root, 'astryx-layer-host');
    const order = host
      .findAll(
        node =>
          node.props.testID === 'astryx-layer-dismiss-shield' ||
          node.props.testID === 'm-menu-surface',
      )
      .filter(node => typeof node.type === 'string');
    expect(order.map(node => node.props.testID)).toEqual([
      'astryx-layer-dismiss-shield',
      'm-menu-surface',
    ]);
    // A finger on the page area lands on the shield (it covers the page): it claims the touch and the menu closes on
    // touch-down; the shield stays for the rest of that touch, so nothing under it is pressed, and goes at its end.
    const touch = finger(shield, 10, 10);
    expect(touch.responder()).toBe(shield);
    expect(queryByTestID(tree.root, 'm-menu')).toBeNull();
    touch.release();
    expect(queryByTestID(tree.root, 'astryx-layer-dismiss-shield')).toBeNull();
    expect(onPagePress).not.toHaveBeenCalled();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
