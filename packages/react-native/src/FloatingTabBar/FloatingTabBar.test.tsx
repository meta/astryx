// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingTabBar. These tests check what the view tree sets (the tab list, the tabs' roles and states, the badge words,
 * the accessory, the placement over the safe area, hiding, the platform looks), not what a device draws.
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {InsetsProvider} from '../platform/insets';
import {FloatingTabBar, type FloatingTabBarProps} from './FloatingTabBar';
import {floatingTabBarFoot} from './internal/foot';
import {FLOATING_TAB_BAR_CONTRACT} from './FloatingTabBar.contract';
import {examples} from './FloatingTabBar.examples';
import {
  M3_FAB,
  M3_GLYPH,
  PILL_HEIGHT,
  TAB_GLYPH,
  TAB_LABEL,
  TAB_MIN_WIDTH,
} from './FloatingTabBar.styles';
import {Icon} from '../Icon/Icon';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_GLASS_CONTAINER,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';

const ITEMS: FloatingTabBarProps['items'] = [
  {key: 'library', label: 'Library', icon: 'grid'},
  {
    key: 'activity',
    label: 'Activity',
    icon: 'bell',
    badge: 'dot',
    badgeLabel: 'Unread',
  },
];

function renderBar(
  props: Partial<FloatingTabBarProps> = {},
  insets = {top: 59, right: 0, bottom: 34, left: 0},
) {
  const onSelect = jest.fn();
  const onClick = jest.fn();
  const tree = renderWithTheme(
    <InsetsProvider insets={insets}>
      <FloatingTabBar
        id="bar"
        label="Tabs"
        items={ITEMS}
        selectedKey="library"
        onSelect={onSelect}
        accessory={{label: 'Create', icon: 'plus', onClick}}
        {...props}
      />
    </InsetsProvider>,
  );
  return {tree, onSelect, onClick, root: findByTestID(tree.root, 'bar')};
}

const withOS = (os: 'ios' | 'android', run: () => void) => {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
};

describe('FloatingTabBar', () => {
  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: placed over the screen, visible and the accessory at the end by default; items, selection and label required', () => {
    expect(FLOATING_TAB_BAR_CONTRACT.core.placement?.default).toBe('screen');
    expect(FLOATING_TAB_BAR_CONTRACT.core.accessoryEdge?.default).toBe('end');
    expect(FLOATING_TAB_BAR_CONTRACT.core.isVisible?.default).toBe(true);
    for (const name of ['items', 'selectedKey', 'onSelect', 'label'])
      expect(FLOATING_TAB_BAR_CONTRACT.core[name]?.required).toBe(true);
  });

  it('a tab list named by its label; each tab a tab with its word and the selected state; a press selects (again too)', () => {
    const {tree, onSelect} = renderBar();
    expect(findByTestID(tree.root, 'bar-tabs').props).toMatchObject({
      accessibilityRole: 'tablist',
      accessibilityLabel: 'Tabs',
    });
    const library = findByTestID(tree.root, 'bar-tab-library');
    const activity = findByTestID(tree.root, 'bar-tab-activity');
    expect(library.props).toMatchObject({
      accessibilityRole: 'tab',
      accessibilityLabel: 'Library',
      accessibilityState: {selected: true, disabled: false},
    });
    expect(activity.props.accessibilityState).toMatchObject({selected: false});
    press(activity);
    press(library);
    expect(onSelect.mock.calls).toEqual([['activity'], ['library']]);
  });

  it('a dot badge is read as the tab’s value (its badgeLabel, else the catalog word for new); a count reads the count', () => {
    const {tree} = renderBar({
      items: [
        {key: 'a', label: 'A', icon: 'grid', badge: 'dot'},
        {key: 'b', label: 'B', icon: 'bell', badge: 3},
        ITEMS[1]!,
      ],
    });
    expect(
      findByTestID(tree.root, 'bar-tab-a').props.accessibilityValue,
    ).toEqual({text: 'New'});
    expect(
      findByTestID(tree.root, 'bar-tab-b').props.accessibilityValue,
    ).toEqual({text: '3'});
    expect(
      findByTestID(tree.root, 'bar-tab-activity').props.accessibilityValue,
    ).toEqual({text: 'Unread'});
    expect(
      renderBar().tree.root.findAll(
        node =>
          node.props.testID === 'bar-tab-library' &&
          typeof node.type === 'string',
      )[0]!.props.accessibilityValue?.text,
    ).toBeUndefined();
  });

  it('a disabled tab is disabled and does not select', () => {
    const {tree, onSelect} = renderBar({
      items: [ITEMS[0]!, {...ITEMS[1]!, isDisabled: true}],
    });
    const activity = findByTestID(tree.root, 'bar-tab-activity');
    expect(activity.props.accessibilityState).toMatchObject({disabled: true});
    press(activity);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('iOS: a 62 pt pill, the selected tab on the pressed-overlay capsule; the accessory a 62 pt button at the end (or the start), outside the tab list', () => {
    withOS('ios', () => {
      const {tree, onClick} = renderBar();
      expect(flattenedStyle(findByTestID(tree.root, 'bar-tabs'))).toMatchObject(
        {height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2},
      );
      const selected = flattenedStyle(
        findByTestID(tree.root, 'bar-tab-library'),
      );
      const other = flattenedStyle(findByTestID(tree.root, 'bar-tab-activity'));
      expect(selected.backgroundColor).toBeDefined();
      expect(other.backgroundColor).toBeUndefined();
      const accessory = findByTestID(tree.root, 'bar-accessory');
      expect(accessory.props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'Create',
        accessibilityShowsLargeContentViewer: true,
      });
      expect(flattenedStyle(accessory)).toMatchObject({
        width: PILL_HEIGHT,
        height: PILL_HEIGHT,
        position: 'absolute',
        end: 16,
      });
      expect(
        findByTestID(tree.root, 'bar-tabs').findAll(
          node => node.props.testID === 'bar-accessory',
        ),
      ).toHaveLength(0);
      press(accessory);
      expect(onClick).toHaveBeenCalledTimes(1);
      const left = renderBar({accessoryEdge: 'start'});
      expect(
        flattenedStyle(findByTestID(left.tree.root, 'bar-accessory')),
      ).toMatchObject({start: 16});
    });
  });

  it('iOS: tabs show the large content viewer and their label keeps its size at large text (the system bar’s)', () => {
    withOS('ios', () => {
      const {tree} = renderBar();
      expect(findByTestID(tree.root, 'bar-tab-library').props).toMatchObject({
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: 'Library',
      });
      // The label draws the reference app's fixed 10 pt (`.system(size: 10)`), whatever the theme's type sizes and the
      // window's text size (divided by its fontScale, which React Native multiplies back).
      const {fontScale} = Dimensions.get('window');
      expect(fontScale).not.toBe(1);
      const label = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.children === 'Library' &&
          node.props.numberOfLines === 1,
      )[0]!;
      expect(TAB_LABEL).toBe(10);
      expect(
        (flattenedStyle(label).fontSize as number) * fontScale,
      ).toBeCloseTo(TAB_LABEL, 5);
    });
  });

  it('iOS over a screen: at the bottom of its parent, 14 pt into the home indicator’s safe area (20 pt up with a 34 pt inset); the bar inset without one; inline has none', () => {
    expect(floatingTabBarFoot(34, 16)).toBe(20);
    expect(floatingTabBarFoot(0, 16)).toBe(16);
    withOS('ios', () => {
      const {root} = renderBar();
      expect(flattenedStyle(root)).toMatchObject({
        position: 'absolute',
        bottom: 0,
        paddingBottom: 20,
      });
      const inline = renderBar({placement: 'inline'});
      const style = flattenedStyle(inline.root);
      expect(style.position).toBeUndefined();
      expect(style.paddingBottom).toBe(0);
    });
  });

  it('iOS: each tab takes at most its share of the window (a long label truncates) and at least 84 pt where that fits', () => {
    withOS('ios', () => {
      const two = renderBar();
      expect(
        flattenedStyle(findByTestID(two.tree.root, 'bar-tab-library')).minWidth,
      ).toBe(TAB_MIN_WIDTH);
      // Jest's window is 750 pt wide: nine tabs do not fit at 84 pt beside the accessory.
      const five = renderBar({
        items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map(key => ({
          key,
          label: key,
          icon: 'home' as const,
        })),
      });
      const tab = flattenedStyle(findByTestID(five.tree.root, 'bar-tab-a'));
      expect(tab.maxWidth as number).toBeLessThan(TAB_MIN_WIDTH);
      expect(tab.minWidth).toBe(tab.maxWidth);
    });
  });

  it('hidden: slides away, takes no touches and leaves the accessibility tree; shown again it comes back', () => {
    const {tree, root} = renderBar({isVisible: false});
    expect(root.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    act(() =>
      tree.update(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <FloatingTabBar
            id="bar"
            label="Tabs"
            items={ITEMS}
            selectedKey="library"
            onSelect={() => undefined}
          />
        </InsetsProvider>,
      ),
    );
    expect(findByTestID(tree.root, 'bar').props.pointerEvents).toBe('box-none');
  });

  it('reports how far it reaches up from its parent’s bottom edge', () => {
    const onHeightChange = jest.fn();
    const {root} = renderBar({onHeightChange});
    act(() =>
      root.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 82}},
      }),
    );
    expect(onHeightChange).toHaveBeenCalledWith(82);
  });

  it('Android: Material 3’s navigation bar (equal tabs, the selected glyph in the active indicator, over the bottom inset) with the accessory as a floating action button', () => {
    withOS('android', () => {
      const {tree} = renderBar();
      const bar = flattenedStyle(findByTestID(tree.root, 'bar-tabs'));
      expect(bar).toMatchObject({flexDirection: 'row', paddingBottom: 34});
      expect(
        flattenedStyle(findByTestID(tree.root, 'bar-tab-library')),
      ).toMatchObject({flex: 1});
      const fab = findByTestID(tree.root, 'bar-accessory');
      expect(flattenedStyle(fab)).toMatchObject({
        width: M3_FAB,
        height: M3_FAB,
        position: 'absolute',
        top: 0,
      });
      expect(fab.props.accessibilityShowsLargeContentViewer).toBeUndefined();
    });
  });

  it('reading order follows the screen: a leading accessory comes before the tabs, a trailing one after (iOS over a screen and Android)', () => {
    for (const os of ['ios', 'android'] as const) {
      withOS(os, () => {
        const order = (edge: 'start' | 'end') => {
          const {tree} = renderBar({accessoryEdge: edge});
          return tree.root
            .findAll(
              node =>
                typeof node.type === 'string' &&
                (node.props.testID === 'bar-accessory' ||
                  node.props.testID === 'bar-tabs'),
            )
            .map(node => node.props.testID as string)
            .filter((value, index, all) => all.indexOf(value) === index);
        };
        expect([os, order('start')]).toEqual([
          os,
          ['bar-accessory', 'bar-tabs'],
        ]);
        expect([os, order('end')]).toEqual([os, ['bar-tabs', 'bar-accessory']]);
      });
    }
  });

  it('Android: the floating action button is outside the tab list (it is not a tab)', () => {
    withOS('android', () => {
      const {tree} = renderBar();
      expect(
        findByTestID(tree.root, 'bar-tabs').findAll(
          node => node.props.testID === 'bar-accessory',
        ),
      ).toHaveLength(0);
    });
  });

  it('glyphs keep the system bar’s size at the largest text size (21 pt iOS tabs, 24 pt the accessory)', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <FloatingTabBar
            id="bar"
            label="Tabs"
            items={ITEMS}
            selectedKey="library"
            onSelect={() => undefined}
            accessory={{
              label: 'Create',
              icon: 'plus',
              onClick: () => undefined,
            }}
          />
        </InsetsProvider>,
        {textScale: 3.1},
      );
      const side = (icon: string) => {
        const glyph = tree.root.findAll(
          node => node.type === Icon && node.props.icon === icon,
        )[0]!;
        return (
          StyleSheet.flatten(
            glyph.findAll(node => typeof node.type === 'string')[0]!.props
              .style,
          ) as {width?: number}
        ).width;
      };
      expect([side('grid'), side('bell'), side('plus')]).toEqual([
        TAB_GLYPH,
        TAB_GLYPH,
        M3_GLYPH,
      ]);
    });
  });

  it('iOS: the tabs share the bar’s own measured width (a narrow column), not the window’s', () => {
    withOS('ios', () => {
      const {tree, root} = renderBar({placement: 'inline'});
      act(() =>
        root.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 62}},
        }),
      );
      const tab = flattenedStyle(findByTestID(tree.root, 'bar-tab-library'));
      // 300 less the edges (32), the accessory beside (70) and the pill's padding (8), over two tabs.
      expect(tab.maxWidth).toBe(Math.floor((300 - 32 - 70 - 8) / 2));
    });
  });

  const renderGlassBar = () => {
    const recording = createRecordingPlatform({
      glassView: true,
      glassContainer: true,
    });
    recordings.push(recording);
    return renderWithTheme(
      <AstryxCapabilitiesProvider isHapticsEnabled={false}>
        <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
          <FloatingTabBar
            id="bar"
            label="Tabs"
            items={ITEMS}
            selectedKey="library"
            onSelect={() => undefined}
            accessory={{
              label: 'Create',
              icon: 'plus',
              onClick: () => undefined,
            }}
          />
        </InsetsProvider>
      </AstryxCapabilitiesProvider>,
    );
  };
  const recordings: RecordingPlatform[] = [];
  afterEach(() => {
    while (recordings.length > 0) recordings.pop()!.restore();
  });

  it('iOS without the platform’s glass view: the material behind the tabs and the glyph, tinted with the surface at 0.6, in the platform’s glass container', () => {
    withOS('ios', () => {
      const tree = renderGlassBar();
      const group = tree.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_GLASS_CONTAINER,
      );
      expect(group).toHaveLength(1);
      if (glassViews(tree.root).length > 0) return;
      const materials = tree.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_MATERIAL,
      );
      expect(materials.length).toBeGreaterThanOrEqual(2);
      expect(
        materials.every(node => String(node.props.glassTint).endsWith('99')),
      ).toBe(true);
      expect(group[0]!.findAll(node => materials.includes(node))).toHaveLength(
        materials.length,
      );
    });
  });

  itWithGlassView(
    'iOS with the platform’s glass view: the tabs sit inside the pill’s glass and the glyph inside the circle’s, both tinted with the surface at 0.6, interactive, in one glass group',
    () => {
      withOS('ios', () => {
        const tree = renderGlassBar();
        const views = glassViews(tree.root);
        const pill = views.find(node => node.props.testID === 'bar-tabs')!;
        const circle = views.find(
          node => node.props.testID === 'bar-accessory-glass',
        )!;
        expect(pill.props).toMatchObject({
          accessibilityRole: 'tablist',
          accessibilityLabel: 'Tabs',
          interactive: true,
          cornerRadius: PILL_HEIGHT / 2,
        });
        expect(
          pill.findAll(node => node.props.testID === 'bar-tab-activity').length,
        ).toBeGreaterThan(0);
        expect(circle.props).toMatchObject({interactive: true});
        expect(
          circle.findAll(
            node => node.type === Icon && node.props.icon === 'plus',
          ),
        ).toHaveLength(1);
        expect(pill.props.tint).toBe(circle.props.tint);
        expect(String(pill.props.tint)).toMatch(/99$/);
        const group = tree.root.findAll(
          node =>
            (node.type as {displayName?: string}).displayName ===
            RECORDED_GLASS_CONTAINER,
        )[0]!;
        expect(
          group.findAll(node => node === pill || node === circle),
        ).toHaveLength(2);
      });
    },
  );

  it('iOS opaque paint (Reduce Transparency): the solid surface with the reference edge, keeping the bar’s shadow', () => {
    withOS('ios', () => {
      const {tree} = renderBar();
      act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
      const pill = flattenedStyle(findByTestID(tree.root, 'bar-tabs'));
      expect(pill.borderWidth).toBeGreaterThan(0);
      expect(pill.boxShadow).toBeDefined();
      expect(pill.backgroundColor).toBeDefined();
    });
  });

  it('without an accessory there is no circle', () => {
    const {tree} = renderBar({
      accessory: undefined,
    } as unknown as Partial<FloatingTabBarProps>);
    expect(queryByTestID(tree.root, 'bar-accessory')).toBeNull();
  });
});
