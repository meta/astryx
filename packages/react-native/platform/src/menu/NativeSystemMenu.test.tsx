// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform package's system menu host: availability, the JSON the iOS view parses (icons → SF Symbols), the
 * fallback where the native view is not registered, and events/commands when it is. Render-model facts; what UIKit
 * draws is simulator evidence in the README.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import {Platform, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {SystemMenuDescription, SystemMenuHandle} from './types';
import {Commands} from '../specs/AstryxSystemMenuNativeComponent';
import {
  resetPlatformRegistryForTesting,
  setViewRegisteredForTesting,
} from '../platform';
import {
  createNativeSystemMenu,
  isAnySystemMenuOpen,
  isSystemMenuAvailable,
  isSystemMenuPreviewAvailable,
  nativeSystemMenu,
  NativeSystemMenu,
  SYSTEM_MENU_COMPONENT_NAME,
  SYSTEM_MENU_PREVIEW_NATIVE_ID,
  useAnySystemMenuOpen,
} from './NativeSystemMenu';
import {setPlatformInfoModuleForTesting} from '../platformInfo/platformInfo';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';
import {sfSymbolFor} from './symbols';
import {toNativeMenu} from './toNative';

jest.mock('../specs/AstryxSystemMenuNativeComponent', () => {
  const {View: MockView} = jest.requireActual('react-native');
  const ReactMock = jest.requireActual('react');
  const Native = ReactMock.forwardRef((props: object, ref: unknown) =>
    ReactMock.createElement(
      'AstryxSystemMenu',
      {...props, ref},
      (props as {children?: unknown}).children,
    ),
  );
  return {
    __esModule: true,
    default: Native,
    Commands: {presentMenu: jest.fn(), dismissMenu: jest.fn()},
    MockView,
  };
});

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  jest.clearAllMocks();
  resetPlatformRegistryForTesting();
});
function registerNative() {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === SYSTEM_MENU_COMPONENT_NAME);
  resetPlatformRegistryForTesting();
}

const MENU: SystemMenuDescription = {
  title: 'Actions',
  heading: 'Sort by',
  children: [
    {
      type: 'action',
      id: 'a',
      title: 'Edit',
      icon: 'wrench.adjustable',
      subtitle: 'Rename',
      keepsMenuPresented: true,
    },
    {
      type: 'menu',
      id: 'g',
      title: '',
      inline: true,
      singleSelection: true,
      children: [{type: 'action', id: 'g.0', title: 'Name', state: 'on'}],
    },
    {
      type: 'menu',
      id: 's',
      title: 'Share',
      icon: 'app:share',
      inline: false,
      isDisabled: true,
      children: [{type: 'loading', id: 's.l'}],
    },
    {
      type: 'action',
      id: 'd',
      title: 'Delete',
      isDestructive: true,
      isDisabled: true,
    },
  ],
};

describe('toNativeMenu', () => {
  it('maps the description to the JSON the iOS view parses; an icon is an SF Symbol name, a table maps others', () => {
    expect(toNativeMenu(MENU, {'app:share': ''})).toEqual({
      title: 'Actions',
      heading: 'Sort by',
      children: [
        {
          t: 'action',
          id: 'a',
          title: 'Edit',
          subtitle: 'Rename',
          image: 'wrench.adjustable',
          keepsMenuPresented: true,
        },
        {
          t: 'menu',
          id: 'g',
          title: '',
          inline: true,
          singleSelection: true,
          children: [{t: 'action', id: 'g.0', title: 'Name', state: 'on'}],
        },
        {
          t: 'menu',
          id: 's',
          title: 'Share',
          disabled: true,
          inline: false,
          children: [{t: 'loading', id: 's.l'}],
        },
        {
          t: 'action',
          id: 'd',
          title: 'Delete',
          disabled: true,
          destructive: true,
        },
      ],
    });
  });

  it('the deprecated `destructive`/`disabled` keys (until 0.8.0) map like `isDestructive`/`isDisabled`', () => {
    const json = toNativeMenu({
      title: 'Old',
      children: [
        {
          type: 'action',
          id: 'd',
          title: 'Delete',
          destructive: true,
          disabled: true,
        },
        {
          type: 'menu',
          id: 'm',
          title: 'More',
          inline: false,
          disabled: true,
          children: [],
        },
      ],
    });
    expect(json.children).toEqual([
      {
        t: 'action',
        id: 'd',
        title: 'Delete',
        disabled: true,
        destructive: true,
      },
      {
        t: 'menu',
        id: 'm',
        title: 'More',
        disabled: true,
        inline: false,
        children: [],
      },
    ]);
  });

  it('an app symbol table maps namespaced icons', () => {
    const json = toNativeMenu(MENU, {'app:share': 'square.and.arrow.up'});
    expect(json.children[2]).toMatchObject({image: 'square.and.arrow.up'});
  });

  it('sfSymbolFor: a mapped name wins, an empty mapping means no image, an unmapped name is the symbol itself', () => {
    expect(sfSymbolFor('trash', undefined)).toBe('trash');
    expect(sfSymbolFor('trash', {trash: 'trash.fill'})).toBe('trash.fill');
    expect(sfSymbolFor('moreVertical', {moreVertical: ''})).toBeUndefined();
    expect(sfSymbolFor(undefined, undefined)).toBeUndefined();
    expect(sfSymbolFor('', undefined)).toBeUndefined();
  });

  it('a row group (elementSize) becomes the inline menu `size` UIKit reads as preferredElementSize; glyphs pass when there is no symbol', () => {
    const json = toNativeMenu(
      {
        title: 'Reactions',
        children: [
          {
            type: 'menu',
            id: 'g',
            title: '',
            inline: true,
            elementSize: 'small',
            children: [
              {type: 'action', id: 'like', title: 'Like', glyph: '👍'},
              {
                type: 'action',
                id: 'save',
                title: 'Save',
                icon: 'bookmark',
                glyph: '★',
              },
              {
                type: 'action',
                id: 'pin',
                title: 'Pin',
                icon: 'app:pin',
                glyph: 'P',
              },
            ],
          },
          // A submenu is never a palette: the size is dropped.
          {
            type: 'menu',
            id: 'sub',
            title: 'More',
            inline: false,
            elementSize: 'medium',
            children: [],
          },
        ],
      },
      {'app:pin': ''},
    ); // the host's table: an unmapped app icon draws no image (the glyph stands in)
    expect(json.children[0]).toEqual({
      t: 'menu',
      id: 'g',
      title: '',
      inline: true,
      size: 'small',
      children: [
        {t: 'action', id: 'like', title: 'Like', glyph: '👍'},
        // The SF Symbol wins over the glyph; an unmapped app icon falls back to it.
        {t: 'action', id: 'save', title: 'Save', image: 'bookmark'},
        {t: 'action', id: 'pin', title: 'Pin', glyph: 'P'},
      ],
    });
    expect(json.children[1]).not.toHaveProperty('size');
  });

  it('the iOS view applies size (iOS 16+) and draws a glyph image only when no symbol image exists (source check)', () => {
    // The UIMenu is built by the shared builder (ios/menu/AstryxMenuBuilder.mm, which the navigation hosts reuse);
    // the system menu host calls it.
    const host = fs.readFileSync(
      path.join(__dirname, '../../ios/menu/AstryxSystemMenuSurfaceView.mm'),
      'utf8',
    );
    expect(host).toContain(
      'return AstryxMenuFromJSON(_menuJSON, ^(NSString *identifier) {',
    );
    const source = fs.readFileSync(
      path.join(__dirname, '../../ios/menu/AstryxMenuBuilder.mm'),
      'utf8',
    );
    expect(source).toMatch(
      /if \(@available\(iOS 16\.0, \*\)\) \{\s*if \(\[size isEqualToString:@"small"\]\) menu\.preferredElementSize = UIMenuElementSizeSmall;/,
    );
    expect(source).toContain(
      'if (image == nil) image = AstryxMenuGlyphImage(AstryxMenuString(node, @"glyph"));',
    );
    expect(source).toContain('UIImageRenderingModeAlwaysOriginal');
    // The system tree's root (no `version`) is read as before: `children`, titled by `heading`.
    expect(source).toContain(
      'return [UIMenu menuWithTitle:AstryxMenuString(dictionary, @"heading") ?: @"" children:AstryxMenuElements(children, handler)];',
    );
  });
});

describe('NativeSystemMenu', () => {
  const handlers = () => ({
    onSelect: jest.fn(),
    onOpenChange: jest.fn(),
    onUnavailable: jest.fn(),
  });

  it('is not available in Jest or without the pod; the fallback is a View and present() answers onUnavailable', () => {
    expect(isSystemMenuAvailable()).toBe(false);
    expect(nativeSystemMenu.isAvailable()).toBe(false);
    const on = handlers();
    const ref = React.createRef<SystemMenuHandle>();
    const tree = mount(
      <NativeSystemMenu
        ref={ref}
        menu={MENU}
        trigger="tap"
        testID="host"
        {...on}>
        <View testID="child" />
      </NativeSystemMenu>,
    );
    expect(
      tree.root.findAll(node => String(node.type) === 'AstryxSystemMenu'),
    ).toHaveLength(0);
    act(() => ref.current?.present());
    // One object per event (principle 9): the drawn fallback names its reason.
    expect(on.onUnavailable).toHaveBeenCalledTimes(1);
    expect(on.onUnavailable).toHaveBeenCalledWith({reason: 'no-native-view'});
  });

  it('onOpenChange and onUnavailable are optional observers: a host with onSelect alone renders, and present() without the view is quiet', () => {
    const ref = React.createRef<SystemMenuHandle>();
    mount(
      <NativeSystemMenu
        ref={ref}
        menu={MENU}
        trigger="tap"
        onSelect={jest.fn()}>
        <View testID="child" />
      </NativeSystemMenu>,
    );
    expect(() => act(() => ref.current?.present())).not.toThrow();
  });

  it('is not available on Android even when something answers for the name (no native code there)', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    registerNative();
    expect(isSystemMenuAvailable()).toBe(false);
  });

  it('on iOS with the view registered: renders AstryxSystemMenu with the JSON, trigger and disabled flag; maps events; commands present and dismiss', () => {
    registerNative();
    expect(isSystemMenuAvailable()).toBe(true);
    const on = handlers();
    const ref = React.createRef<SystemMenuHandle>();
    const tree = mount(
      <NativeSystemMenu
        ref={ref}
        menu={MENU}
        trigger="longPress"
        isDisabled
        testID="host"
        {...on}>
        <View testID="child" />
      </NativeSystemMenu>,
    );
    const [native] = tree.root.findAll(
      node => String(node.type) === 'AstryxSystemMenu',
    );
    expect(native?.props).toMatchObject({
      testID: 'host',
      trigger: 'longPress',
      menuDisabled: true,
    });
    expect(JSON.parse(native?.props.menu)).toEqual(toNativeMenu(MENU));
    act(() => native?.props.onMenuSelect({nativeEvent: {id: 'a'}}));
    act(() => native?.props.onMenuOpenChange({nativeEvent: {isOpen: true}}));
    act(() => native?.props.onMenuUnavailable({nativeEvent: {reason: 'os'}}));
    act(() =>
      native?.props.onMenuUnavailable({nativeEvent: {reason: 'something-new'}}),
    );
    // One object per event (principle 9); the spec's reason crosses, an unknown token reads as `error` (D1).
    expect(on.onSelect).toHaveBeenCalledWith({id: 'a'});
    expect(on.onOpenChange).toHaveBeenCalledWith({isOpen: true});
    expect(on.onUnavailable).toHaveBeenCalledTimes(2);
    expect(on.onUnavailable).toHaveBeenNthCalledWith(1, {reason: 'os'});
    expect(on.onUnavailable).toHaveBeenNthCalledWith(2, {reason: 'error'});
    act(() => ref.current?.present());
    act(() => ref.current?.dismiss());
    expect(Commands.presentMenu).toHaveBeenCalledTimes(1);
    expect(Commands.dismissMenu).toHaveBeenCalledTimes(1);
  });

  it('reports whether any native menu is open, across every host (a host control steps aside on its own)', () => {
    registerNative();
    const seen: boolean[] = [];
    function Watch() {
      seen.push(useAnySystemMenuOpen());
      return null;
    }
    const withSymbols = createNativeSystemMenu({
      symbols: {'app:share': 'square.and.arrow.up'},
    });
    const WithSymbols = withSymbols.component;
    const tree = mount(
      <>
        <Watch />
        <NativeSystemMenu
          menu={MENU}
          trigger="longPress"
          {...handlers()}
          testID="one"
        />
        <WithSymbols menu={MENU} trigger="tap" {...handlers()} testID="two" />
      </>,
    );
    const [one, two] = tree.root.findAll(
      node => String(node.type) === 'AstryxSystemMenu',
    );
    expect(isAnySystemMenuOpen()).toBe(false);
    act(() => one?.props.onMenuOpenChange({nativeEvent: {isOpen: true}}));
    act(() => two?.props.onMenuOpenChange({nativeEvent: {isOpen: true}}));
    expect(isAnySystemMenuOpen()).toBe(true);
    act(() => one?.props.onMenuOpenChange({nativeEvent: {isOpen: false}}));
    expect(isAnySystemMenuOpen()).toBe(true); // the other host's menu is still up
    act(() => two?.props.onMenuOpenChange({nativeEvent: {isOpen: false}}));
    expect(isAnySystemMenuOpen()).toBe(false);
    expect(seen.at(-1)).toBe(false);
    expect(seen).toContain(true);
    // A menu unmounted while open withdraws itself.
    act(() => one?.props.onMenuOpenChange({nativeEvent: {isOpen: true}}));
    act(() => tree.unmount());
    mounted.splice(mounted.indexOf(tree), 1);
    expect(isAnySystemMenuOpen()).toBe(false);
  });

  describe('custom preview (revision 2)', () => {
    const info = (revision: number) =>
      ({
        getConstants: () => ({
          version: 3,
          app: {version: '', build: '', identifier: ''},
          components: [{name: SYSTEM_MENU_COMPONENT_NAME, revision}],
        }),
      }) as unknown as PlatformInfoSpec;
    afterEach(() => {
      setPlatformInfoModuleForTesting(undefined);
      setViewRegisteredForTesting(SYSTEM_MENU_COMPONENT_NAME, undefined);
    });
    const previewRoots = (tree: renderer.ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          node.props.nativeID === SYSTEM_MENU_PREVIEW_NATIVE_ID &&
          typeof node.type !== 'string',
      );
    const host = (tree: renderer.ReactTestRenderer) =>
      tree.root.findAll(
        node => String(node.type) === SYSTEM_MENU_COMPONENT_NAME,
      )[0]!;

    it('a revision-2 binary gets hasPreview, the theme mode and the off-screen root after the trigger', () => {
      registerNative();
      setPlatformInfoModuleForTesting(info(2));
      expect(isSystemMenuPreviewAvailable()).toBe(true);
      const tree = mount(
        <NativeSystemMenu
          menu={MENU}
          trigger="longPress"
          {...handlers()}
          preview={<View testID="card" />}
          previewColorScheme="dark">
          <View testID="area" />
        </NativeSystemMenu>,
      );
      expect(host(tree).props).toMatchObject({
        hasPreview: true,
        colorScheme: 'dark',
      });
      const roots = previewRoots(tree);
      expect(roots).toHaveLength(1);
      expect(roots[0]!.props).toMatchObject({
        collapsable: false,
        pointerEvents: 'none',
      });
      expect(roots[0]!.props.style).toMatchObject({
        position: 'absolute',
        left: -10000,
        top: 0,
      });
      expect(roots[0]!.props.style.width).toBeGreaterThan(0);
      expect(roots[0]!.props.style.maxWidth).toBeUndefined();
      expect(roots[0]!.props.style.maxHeight).toBeGreaterThan(0);
      expect(
        roots[0]!.findAll(node => node.props.testID === 'card').length,
      ).toBeGreaterThan(0);
      // The trigger stays the first child; the preview root comes after it.
      const children = host(tree).children as renderer.ReactTestInstance[];
      expect(children[0]!.props.testID).toBe('area');
    });

    it('omitted colour scheme follows the system', () => {
      registerNative();
      setPlatformInfoModuleForTesting(info(2));
      const tree = mount(
        <NativeSystemMenu
          menu={MENU}
          trigger="longPress"
          {...handlers()}
          preview={<View />}
        />,
      );
      expect(host(tree).props).toMatchObject({
        hasPreview: true,
        colorScheme: 'system',
      });
    });

    it('a revision-1 binary, a tap trigger or no preview sends nothing: the area lifts as before', () => {
      registerNative();
      setPlatformInfoModuleForTesting(info(1));
      expect(isSystemMenuPreviewAvailable()).toBe(false);
      const old = mount(
        <NativeSystemMenu
          menu={MENU}
          trigger="longPress"
          {...handlers()}
          preview={<View />}
        />,
      );
      expect(host(old).props.hasPreview).toBeUndefined();
      expect(previewRoots(old)).toHaveLength(0);
      setPlatformInfoModuleForTesting(info(2));
      const tap = mount(
        <NativeSystemMenu
          menu={MENU}
          trigger="tap"
          {...handlers()}
          preview={<View />}
        />,
      );
      expect(host(tap).props.hasPreview).toBeUndefined();
      expect(previewRoots(tap)).toHaveLength(0);
      const none = mount(
        <NativeSystemMenu menu={MENU} trigger="longPress" {...handlers()} />,
      );
      expect(host(none).props.hasPreview).toBeUndefined();
      expect(previewRoots(none)).toHaveLength(0);
    });

    it('a Preview project runtime never gets the card: no keys, no off-screen root', () => {
      registerNative();
      setPlatformInfoModuleForTesting(info(2));
      const global = globalThis as Record<string, unknown>;
      global.__astryxPreviewPrelude = {};
      try {
        expect(isSystemMenuPreviewAvailable()).toBe(false);
        const tree = mount(
          <NativeSystemMenu
            menu={MENU}
            trigger="longPress"
            {...handlers()}
            preview={<View testID="card" />}
            previewColorScheme="dark"
          />,
        );
        expect(host(tree).props.hasPreview).toBeUndefined();
        expect(host(tree).props.colorScheme).toBeUndefined();
        expect(previewRoots(tree)).toHaveLength(0);
        expect(
          tree.root.findAll(node => node.props.testID === 'card'),
        ).toHaveLength(0);
      } finally {
        delete global.__astryxPreviewPrelude;
      }
    });

    it('without the native view the preview is not rendered', () => {
      setPlatformInfoModuleForTesting(info(2));
      // The view is not registered here even though the platform info lists it at revision 2.
      setViewRegisteredForTesting(SYSTEM_MENU_COMPONENT_NAME, false);
      expect(isSystemMenuPreviewAvailable()).toBe(false);
      const tree = mount(
        <NativeSystemMenu
          menu={MENU}
          trigger="longPress"
          {...handlers()}
          preview={<View testID="card" />}
        />,
      );
      expect(
        tree.root.findAll(node => node.props.testID === 'card'),
      ).toHaveLength(0);
    });
  });
});
