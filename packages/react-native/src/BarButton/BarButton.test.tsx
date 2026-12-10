// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButton. Render-model facts: roles, names, values and states; the 44 pt
 * target around a 36 pt drawing (build 38's gap b), the menu anchored to the whole target through the system menu host;
 * the glass per paint (the engine's GlassView with the glyph inside, shared capsules, prominent tint); the grouping
 * rules. Not device feel.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../test/capabilities';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, iconGlyphs, press} from '../../test/tree';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {BarButton} from './BarButton';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {BAR_BUTTON_CONTRACT} from './BarButton.contract';
import {examples} from './BarButton.examples';
import {BAR_COMPACT, BAR_TARGET, M3_TARGET} from './BarButton.styles';

const byName = (root: ReactTestInstance, name: string) =>
  root.findAll(
    node => (node.type as {displayName?: string}).displayName === name,
  );
let recording: RecordingPlatform | null = null;
afterEach(() => {
  recording?.restore();
  recording = null;
});
/** The recording platform with its chrome glass views registered (the glass view is read once the platform root exports it). */
const withGlass = (node: React.ReactElement) => {
  recording?.restore();
  recording = createRecordingPlatform({glassView: true, glassContainer: true});
  return (
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      {node}
    </AstryxCapabilitiesProvider>
  );
};
const withOS = <T,>(os: 'ios' | 'android', run: () => T): T => {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
};
const noop = () => undefined;

describe('BarButton', () => {
  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label required; a button by default, regular drawing, sharing its neighbours’ glass', () => {
    expect(BAR_BUTTON_CONTRACT.core.label?.required).toBe(true);
    expect(BAR_BUTTON_CONTRACT.core.type?.default).toBe('button');
    expect(BAR_BUTTON_CONTRACT.core.drawnSize?.default).toBe('regular');
    expect(BAR_BUTTON_CONTRACT.core.sharesBackground?.default).toBe(true);
  });

  it('a button named by accessibilityLabel ?? label, its badge read as its value, selected and disabled said; a press calls onClick', () => {
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <>
        <BarButton
          id="b"
          label="Inbox"
          icon="inbox"
          badge={3}
          onClick={onClick}
        />
        <BarButton
          id="named"
          label="Filter"
          accessibilityLabel="Filter files"
          icon="funnel"
          isSelected
          badge="dot"
          onClick={noop}
        />
        <BarButton
          id="off"
          label="Share"
          icon="share"
          isDisabled
          onClick={onClick}
        />
      </>,
    );
    const button = findByTestID(tree.root, 'b');
    expect(button.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Inbox',
      accessibilityValue: {text: '3'},
    });
    press(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(findByTestID(tree.root, 'named').props).toMatchObject({
      accessibilityLabel: 'Filter files',
      accessibilityState: {selected: true},
      accessibilityValue: {text: 'New'},
    });
    const off = findByTestID(tree.root, 'off');
    expect(off.props.accessibilityState).toMatchObject({disabled: true});
    press(off);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('iOS: the whole 44 pt target takes the touch; the drawing is 44 pt, or 36 pt centred in it (compact); the large content viewer', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <>
          <BarButton id="r" label="Share" icon="share" onClick={noop} />
          <BarButton
            id="c"
            label="Share"
            icon="share"
            drawnSize="compact"
            onClick={noop}
          />
        </>,
      );
      const regular = findByTestID(tree.root, 'r');
      expect(flattenedStyle(regular)).toMatchObject({
        minWidth: BAR_TARGET,
        minHeight: BAR_TARGET,
      });
      expect(regular.props).toMatchObject({
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: 'Share',
      });
      expect(flattenedStyle(findByTestID(tree.root, 'r-glass'))).toMatchObject({
        width: BAR_TARGET,
        height: BAR_TARGET,
      });
      expect(flattenedStyle(findByTestID(tree.root, 'c'))).toMatchObject({
        minWidth: BAR_TARGET,
        minHeight: BAR_TARGET,
      });
      expect(flattenedStyle(findByTestID(tree.root, 'c-glass'))).toMatchObject({
        width: BAR_COMPACT,
        height: BAR_COMPACT,
      });
    });
  });

  it('a menu: the system menu host wraps the whole 44 pt target (the compact drawing centred in it), which says its expanded state', () => {
    let hostProps: SystemMenuProps | null = null;
    function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
      hostProps = props;
      return <View testID="system-menu">{props.children}</View>;
    }
    const FAKE: SystemMenuHost = {
      isAvailable: () => true,
      version: () => null,
      component: FakeSystemMenu,
    };
    withOS('ios', () => {
      const tree = renderWithTheme(
        <SystemMenuProvider host={FAKE}>
          <BarButton
            id="more"
            type="menu"
            label="More"
            icon="moreHorizontal"
            drawnSize="compact"
            menu={[{label: 'Rename'}, {label: 'Move'}]}
            menuTitle="Actions"
          />
        </SystemMenuProvider>,
      );
      expect(hostProps).not.toBeNull();
      const host = findByTestID(tree.root, 'system-menu');
      const trigger = findByTestID(tree.root, 'more-trigger');
      expect(host.findAll(node => node === trigger)).toHaveLength(1);
      expect(flattenedStyle(trigger)).toMatchObject({
        minWidth: BAR_TARGET,
        minHeight: BAR_TARGET,
      });
      expect(trigger.props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'More',
        accessibilityState: {expanded: false},
      });
      expect(
        flattenedStyle(findByTestID(tree.root, 'more-glass')),
      ).toMatchObject({width: BAR_COMPACT});
    });
  });

  it('a menu is named by the item’s label, on the system menu and drawn (not DropdownMenu’s default "Menu")', () => {
    let hostProps: SystemMenuProps | null = null;
    function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
      hostProps = props;
      return <View testID="system-menu">{props.children}</View>;
    }
    const FAKE: SystemMenuHost = {
      isAvailable: () => true,
      version: () => null,
      component: FakeSystemMenu,
    };
    withOS('ios', () => {
      renderWithTheme(
        <SystemMenuProvider host={FAKE}>
          <BarButton
            id="sections"
            type="menu"
            label="On this page"
            accessibilityLabel="On this page, Props"
            icon="menu"
            menu={[{label: 'Overview'}, {label: 'Props'}]}
            menuTitle="On this page"
          />
        </SystemMenuProvider>,
      );
      expect((hostProps as SystemMenuProps | null)?.menu.title).toBe(
        'On this page',
      );
    });
    withOS('android', () => {
      const tree = renderWithTheme(
        <BarButton
          id="sections"
          type="menu"
          label="On this page"
          accessibilityLabel="On this page, Props"
          icon="menu"
          menu={[{label: 'Overview'}, {label: 'Props'}]}
          menuTitle="On this page"
        />,
      );
      const trigger = findByTestID(tree.root, 'sections-trigger');
      expect(trigger.props.accessibilityLabel).toBe('On this page, Props');
      press(trigger);
      const menus = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'menu',
      );
      expect(menus.length).toBeGreaterThan(0);
      expect(menus.map(node => node.props.accessibilityLabel)).toEqual(
        menus.map(() => 'On this page'),
      );
      act(() => tree.unmount());
    });
  });

  it('iOS without the platform’s glass view: the material behind the glyph, the chrome tint on it', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        withGlass(
          <BarButton id="share" label="Share" icon="share" onClick={noop} />,
        ),
      );
      if (glassViews(tree.root).length > 0) return;
      const [material] = byName(tree.root, RECORDED_MATERIAL);
      expect(material!.props).toMatchObject({
        testID: 'share-glass-material',
        variant: 'glass',
        interactive: true,
      });
      expect(String(material!.props.glassTint)).toMatch(/99$/);
    });
  });

  itWithGlassView(
    'with the platform’s glass view the glyph sits inside the interactive glass; prominent tints it with the accent',
    () => {
      withOS('ios', () => {
        const tree = renderWithTheme(
          withGlass(
            <>
              <BarButton id="share" label="Share" icon="share" onClick={noop} />
              <BarButton
                id="done"
                label="Done"
                icon="check"
                prominent
                onClick={noop}
              />
            </>,
          ),
        );
        const [share, done] = glassViews(tree.root);
        expect(share!.props).toMatchObject({
          testID: 'share-glass',
          interactive: true,
          cornerRadius: 'capsule',
        });
        expect(iconGlyphs(share!).length).toBeGreaterThan(0);
        expect(String(share!.props.tint)).toMatch(/99$/);
        expect(done!.props.tint).not.toBe(share!.props.tint);
      });
    },
  );

  it('Android: Material 3’s 48 dp icon button, no glass', () => {
    withOS('android', () => {
      const tree = renderWithTheme(
        withGlass(
          <BarButton id="share" label="Share" icon="share" onClick={noop} />,
        ),
      );
      expect(flattenedStyle(findByTestID(tree.root, 'share'))).toMatchObject({
        minWidth: M3_TARGET,
        minHeight: M3_TARGET,
      });
      expect(glassViews(tree.root)).toHaveLength(0);
      expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    });
  });
});

describe('BarButton words under Show Borders (iOS Button Shapes; the platform’s accessibility settings module)', () => {
  it('underlines a words button’s title, as the system underlines a bar button’s title; plain otherwise', async () => {
    const mock = mockPlatform({accessibilitySettings: 'current'});
    try {
      const tree = renderWithTheme(
        <BarButton id="w" label="Done" onClick={() => undefined} />,
      );
      // The settings store resyncs with the module after mount: let that answer land inside act.
      await act(async () => {
        await Promise.resolve();
      });
      const words = () =>
        tree.root
          .findAll(
            node =>
              typeof node.type === 'string' && node.props.children === 'Done',
          )
          .map(flattenedStyle)[0]!;
      expect(words()).not.toHaveProperty('textDecorationLine');
      act(() => scriptAccessibilitySettings({isShowBorders: true}));
      expect(words()).toMatchObject({textDecorationLine: 'underline'});
      act(() => tree.unmount());
    } finally {
      mock.restore();
    }
  });
});
