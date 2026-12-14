// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * defineChrome and chromeToSystemBars: the defaults, one config for both render paths, and the
 * neutral system bar data under the Astryx router's stack and tab option names and its BarItem / NavigationMenu shapes
 * (mirrored: no navigation types).
 */
import type {BarButtonItem} from '../BarButton/internal/props';
import {
  chromeToSystemBars,
  defineChrome,
  systemBarItem,
  systemBarMenu,
  type SystemBarMenuRow,
} from './chromeConfig';

const noop = () => undefined;

describe('defineChrome', () => {
  it('fills the defaults: the pill, never minimizing, a large header with a soft edge (none when floating); frozen', () => {
    const chrome = defineChrome({render: 'drawn'});
    expect(chrome).toEqual({
      render: 'drawn',
      tabBar: {layout: 'pill', minimize: 'never'},
      header: {variant: 'large', scrollEdge: 'soft', leading: [], trailing: []},
    });
    expect(
      Object.isFrozen(chrome) &&
        Object.isFrozen(chrome.tabBar) &&
        Object.isFrozen(chrome.header),
    ).toBe(true);
    // Deeply: the item arrays and their items.
    const items = defineChrome({
      render: 'drawn',
      header: {
        trailing: [
          {id: 'a', label: 'A', onClick: () => undefined},
          {id: 'm', type: 'menu', label: 'M', menu: [{label: 'X'}]},
        ],
      },
    }).header;
    expect(
      Object.isFrozen(items.leading) &&
        Object.isFrozen(items.trailing) &&
        Object.isFrozen(items.trailing[0]),
    ).toBe(true);
    const menu = items.trailing[1]!;
    expect(menu.type === 'menu' && Object.isFrozen(menu.menu)).toBe(true);
    expect(
      defineChrome({render: 'drawn', header: {variant: 'floating'}}).header
        .scrollEdge,
    ).toBe('none');
    // Resolving a resolved config changes nothing.
    const full = defineChrome({
      render: 'system',
      tabBar: {
        layout: 'system',
        minimize: 'onScrollDown',
        accessory: {icon: 'plus', label: 'Create'},
      },
      header: {
        variant: 'inline',
        scrollEdge: 'hard',
        search: {placeholder: 'Search'},
      },
    });
    expect(defineChrome(full)).toEqual(full);
  });
});

describe('chromeToSystemBars (the Astryx router’s stack host contract: navigation/stack/options.ts BarItem, NavigationMenu, StackOptions)', () => {
  const ITEMS: BarButtonItem[] = [
    {
      id: 'share',
      label: 'Share',
      icon: 'share',
      onClick: noop,
      prominent: true,
      badge: 2,
      badgeLabel: '2 new',
      isSelected: true,
      isDisabled: false,
      hidden: false,
    },
    {id: 'gap', type: 'spacer', width: 'flexible'},
    {
      id: 'more',
      type: 'menu',
      label: 'More',
      icon: 'moreHorizontal',
      menu: [{label: 'Rename', id: 'rename', onClick: noop}],
      menuTitle: 'Actions',
      badge: 'dot',
      sharesBackground: false,
    },
    {id: 'edit', label: 'Edit', onClick: noop},
    {id: 'fixed', type: 'spacer', width: 12},
  ];
  // The router's BarItem fields, by kind (L1b's committed contract, feat/natstack-l1b-chrome 6c775ebd on cbfd673c).
  const BUTTON_KEYS = [
    'type',
    'id',
    'label',
    'icon',
    'accessibilityLabel',
    'variant',
    'badge',
    'badgeIndicator',
    'badgeLabel',
    'selected',
    'disabled',
    'hidden',
    'sharesBackground',
    'hidesSharedBackground',
    'onPress',
  ];
  const MENU_KEYS = [
    'type',
    'id',
    'label',
    'icon',
    'accessibilityLabel',
    'badge',
    'badgeIndicator',
    'badgeLabel',
    'selected',
    'disabled',
    'hidden',
    'sharesBackground',
    'hidesSharedBackground',
    'menu',
  ];
  const SPACING_KEYS = ['type', 'id', 'flexible'];
  const ROW_KEYS = [
    'id',
    'title',
    'subtitle',
    'icon',
    'destructive',
    'disabled',
    'checked',
    'inline',
    'items',
  ];
  const STACK_KEYS = [
    'title',
    'headerShown',
    'headerTransparent',
    'headerLargeTitleEnabled',
    'headerSubtitle',
    'headerLargeSubtitle',
    'headerTitleMenu',
    'scrollEdgeEffects',
    'headerLeftItems',
    'headerRightItems',
    'toolbarItems',
    'toolbarShown',
    'headerSearchBarOptions',
  ];

  it('a button: the router’s names (variant, selected, disabled, badge, badgeLabel, onPress) and the glyph with its SF Symbol', () => {
    expect(systemBarItem(ITEMS[0]!)).toEqual({
      type: 'button',
      id: 'share',
      icon: {glyph: 'share', sf: 'square.and.arrow.up'},
      label: 'Share',
      onPress: noop,
      variant: 'prominent',
      badge: 2,
      badgeLabel: '2 new',
      selected: true,
      disabled: false,
      hidden: false,
    });
    expect(systemBarItem(ITEMS[3]!)).toEqual({
      type: 'button',
      id: 'edit',
      label: 'Edit',
      onPress: noop,
    });
  });

  it('a spacer is `spacing` (flexible, else a fixed space: a numeric width has no system form)', () => {
    expect(systemBarItem(ITEMS[1]!)).toEqual({
      type: 'spacing',
      id: 'gap',
      flexible: true,
    });
    expect(systemBarItem(ITEMS[4]!)).toEqual({type: 'spacing', id: 'fixed'});
  });

  it('a menu: a dot badge is badgeIndicator; the options become a NavigationMenu whose onSelect calls the chosen option', () => {
    const more = systemBarItem(ITEMS[2]!);
    expect(more).toMatchObject({
      type: 'menu',
      id: 'more',
      badgeIndicator: true,
      sharesBackground: false,
      menu: {title: 'Actions', items: [{id: 'rename', title: 'Rename'}]},
    });
    expect('badge' in more).toBe(false);
  });

  it('menu options: ids (the option’s, else its position), subtitles, icons, destructive, disabled, checked, submenus; sections and divider runs are inline sections', () => {
    const chosen: string[] = [];
    const menu = systemBarMenu(
      [
        {
          label: 'Rename',
          icon: 'share',
          description: 'Change the name',
          onClick: () => chosen.push('rename'),
        },
        {label: 'Pinned', isChecked: true, onClick: () => chosen.push('pin')},
        {type: 'divider'},
        {
          label: 'Delete',
          variant: 'destructive',
          isDisabled: true,
          id: 'delete',
        },
        {
          type: 'section',
          title: 'Sort',
          items: [{label: 'Name', onClick: () => chosen.push('name')}],
        },
        {
          label: 'Move',
          items: [{label: 'Inbox', onClick: () => chosen.push('inbox')}],
        },
      ],
      'Actions',
    );
    expect(menu.title).toBe('Actions');
    // A divider splits the rows into inline sections (the router has no divider row).
    expect(menu.items.map(row => row.inline)).toEqual([true, true]);
    const [first, second] = menu.items;
    expect(first!.items).toEqual([
      {
        id: '#0',
        title: 'Rename',
        subtitle: 'Change the name',
        icon: {glyph: 'share', sf: 'square.and.arrow.up'},
      },
      {id: '#1', title: 'Pinned', checked: true},
    ]);
    expect(
      second!.items!.map(row => [row.id, row.title, row.inline ?? false]),
    ).toEqual([
      ['delete', 'Delete', false],
      ['#4', 'Sort', true],
      ['#5', 'Move', false],
    ]);
    expect(second!.items![0]).toMatchObject({
      destructive: true,
      disabled: true,
    });
    menu.onSelect?.('#1');
    menu.onSelect?.('#4.0');
    menu.onSelect?.('#5.0');
    menu.onSelect?.('delete');
    expect(chosen).toEqual(['pin', 'name', 'inbox']);
    // A positional id never collides with an app's own id ('1').
    const both = systemBarMenu([
      {label: 'Mine', id: '1', onClick: () => chosen.push('mine')},
      {label: 'Second', onClick: () => chosen.push('second')},
    ]);
    expect(both.items.map(row => row.id)).toEqual(['1', '#1']);
    both.onSelect?.('1');
    both.onSelect?.('#1');
    expect(chosen.slice(-2)).toEqual(['mine', 'second']);
    // Without a divider the rows stay flat.
    expect(
      systemBarMenu([{label: 'A'}, {label: 'B'}]).items.map(row => row.title),
    ).toEqual(['A', 'B']);
  });

  it('the stack and tab options: a transparent header, the large title, the edge, items (the config’s then the screen’s), subtitle, title menu, toolbar, search, minimize', () => {
    const bars = chromeToSystemBars(
      {
        render: 'system',
        tabBar: {minimize: 'onScrollDown'},
        header: {
          variant: 'large',
          scrollEdge: 'hard',
          trailing: [ITEMS[3]!],
          search: {placeholder: 'Search files'},
        },
      },
      {
        title: 'Library',
        subtitle: '12 files',
        titleMenu: [{label: 'All files'}],
        titleMenuTitle: 'Places',
        trailing: [ITEMS[0]!],
        leading: [ITEMS[2]!],
        toolbar: [ITEMS[3]!],
      },
    );
    expect(bars.stack).toMatchObject({
      title: 'Library',
      headerShown: true,
      headerTransparent: true,
      headerLargeTitleEnabled: true,
      headerSubtitle: '12 files',
      headerLargeSubtitle: '12 files',
      headerTitleMenu: {
        title: 'Places',
        items: [{id: '#0', title: 'All files'}],
      },
      scrollEdgeEffects: {top: 'hard', bottom: 'soft'},
      toolbarShown: true,
      headerSearchBarOptions: {placeholder: 'Search files'},
    });
    expect(bars.stack.headerRightItems.map(item => item.id)).toEqual([
      'edit',
      'share',
    ]);
    expect(bars.stack.headerLeftItems.map(item => item.id)).toEqual(['more']);
    expect(bars.stack.toolbarItems!.map(item => item.id)).toEqual(['edit']);
    expect(bars.tabs).toEqual({tabBarMinimizeBehavior: 'onScrollDown'});
    const inline = chromeToSystemBars(
      {render: 'system', header: {variant: 'inline', scrollEdge: 'none'}},
      {subtitle: 'Draft'},
    ).stack;
    expect(inline).toMatchObject({
      headerLargeTitleEnabled: false,
      scrollEdgeEffects: {top: 'hidden'},
      headerSubtitle: 'Draft',
    });
    expect(
      'headerLargeSubtitle' in inline ||
        'toolbarItems' in inline ||
        'toolbarShown' in inline ||
        'headerTitleMenu' in inline,
    ).toBe(false);
  });

  it('every key is one of the router’s option and item names (shape walk), and only presses and menu choices are functions', () => {
    const bars = chromeToSystemBars(
      {
        render: 'system',
        header: {trailing: ITEMS, search: {placeholder: 'Search'}},
      },
      {
        title: 'Library',
        subtitle: 'All',
        titleMenu: [
          {label: 'A', onClick: noop},
          {type: 'divider'},
          {label: 'B'},
        ],
        toolbar: ITEMS,
      },
    );
    const functions: string[] = [];
    const walk = (value: unknown, at: string) => {
      if (typeof value === 'function') {
        functions.push(at);
      } else if (Array.isArray(value)) {
        value.forEach((each, index) => walk(each, `${at}[${index}]`));
      } else if (value !== null && typeof value === 'object') {
        expect([at, Object.getPrototypeOf(value)]).toEqual([
          at,
          Object.prototype,
        ]);
        for (const [key, each] of Object.entries(value)) {
          walk(each, `${at}.${key}`);
        }
      } else {
        expect(['string', 'number', 'boolean']).toContain(typeof value);
      }
    };
    walk(bars, 'bars');
    expect(functions.filter(at => !/\.(onPress|onSelect)$/.test(at))).toEqual(
      [],
    );
    expect(Object.keys(bars.stack).every(key => STACK_KEYS.includes(key))).toBe(
      true,
    );
    const items = [
      ...bars.stack.headerRightItems,
      ...(bars.stack.toolbarItems ?? []),
    ];
    for (const item of items) {
      const allowed =
        item.type === 'button'
          ? BUTTON_KEYS
          : item.type === 'menu'
            ? MENU_KEYS
            : SPACING_KEYS;
      expect([
        item.id,
        Object.keys(item).filter(key => !allowed.includes(key)),
      ]).toEqual([item.id, []]);
    }
    const rowsOf = (rows: readonly SystemBarMenuRow[]): SystemBarMenuRow[] =>
      rows.flatMap(row => [row, ...rowsOf(row.items ?? [])]);
    const menus = [
      bars.stack.headerTitleMenu!,
      ...items.flatMap(item => (item.type === 'menu' ? [item.menu] : [])),
    ];
    for (const menu of menus) {
      expect(
        Object.keys(menu).every(key =>
          ['title', 'items', 'onSelect'].includes(key),
        ),
      ).toBe(true);
      for (const row of rowsOf(menu.items)) {
        expect(Object.keys(row).filter(key => !ROW_KEYS.includes(key))).toEqual(
          [],
        );
      }
    }
    expect(Object.keys(bars.tabs)).toEqual(['tabBarMinimizeBehavior']);
  });
});
