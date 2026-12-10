// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader on the engine's GlassView (wave 3 of the nav chrome): each part's glass is one
 * GlassView whose shape the platform lerps from the part's resting frame to its collapsed one (morphFrom / morphTo with
 * native-driver progress), never moved, scaled or faded by the library; the parts' content (glyphs, words, presses)
 * sits inside their glass. Recorded with the platform's prop names (the library's isInteractive / isMaterialized never
 * reach the view). Not what a device draws. The cases run against the platform root's NativeGlassView.
 */
import React from 'react';
import {Animated, Dimensions, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_GLASS_CONTAINER,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {InsetsProvider} from '../platform/insets';
import {FloatingHeader, type FloatingHeaderProps} from './FloatingHeader';
import {
  BAR_Y,
  PILL_PADDING,
  REST_CIRCLE,
  REST_PILL,
  SPACING,
  TARGET,
  TRAILING,
} from './internal/layout';

const ACTIONS: NonNullable<FloatingHeaderProps['actions']> = [
  {key: 'select', label: 'Select', icon: 'checkDouble', onClick: jest.fn()},
  {
    key: 'settings',
    label: 'Settings',
    icon: 'settings',
    staysWhenCollapsed: false,
    onClick: jest.fn(),
  },
  {
    key: 'filter',
    label: 'Filter',
    icon: 'funnel',
    rest: 'controls',
    menuItems: [{label: 'Images'}],
  },
  {
    key: 'display',
    label: 'Display',
    icon: 'viewColumns',
    rest: 'controls',
    onClick: jest.fn(),
  },
];

const byName = (root: ReactTestInstance, name: string) =>
  root.findAll(
    node => (node.type as {displayName?: string}).displayName === name,
  );
const glassOf = (root: ReactTestInstance, testID: string) =>
  glassViews(root).find(node => node.props.testID === testID)!;
const recordings: RecordingPlatform[] = [];
afterEach(() => {
  while (recordings.length > 0) recordings.pop()!.restore();
});
const hosts = (root: ReactTestInstance, testID: string) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.testID === testID,
  );
/** The x of a collapsed or bar slot's 44 pt frame, `index` from the trailing edge. */
const slotX = (width: number, index: number) =>
  width - TRAILING - TARGET / 2 - index * (TARGET + SPACING) - TARGET / 2;

function renderGlassHeader(props: Partial<FloatingHeaderProps> = {}, at = 0) {
  const scrollY = new Animated.Value(at);
  recordings.push(
    createRecordingPlatform({glassView: true, glassContainer: true}),
  );
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <FloatingHeader
          id="h"
          title="Library"
          search={{placeholder: 'Search files', onPress: jest.fn()}}
          actions={ACTIONS}
          scrollY={scrollY}
          {...props}
        />
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
  return {tree, scrollY};
}

describe('FloatingHeader on the engine’s GlassView (glass reshaping, not transforms)', () => {
  const width = Math.round(Dimensions.get('window').width);

  itWithGlassView(
    'at rest only the bar’s buttons show glass: the pill, the search and the controls reach the platform view as materialized: false, in its names only (never isMaterialized / isInteractive / appearance)',
    () => {
      // The seam's one job here: a name the platform's view does not read leaves the glass materialized (its default), so
      // the title pill and the controls' rims draw at rest — what a host showed while it read build 40's names.
      const {tree, scrollY} = renderGlassHeader();
      const measured = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            (
              StyleSheet.flatten(node.props.style) as
                {maxWidth?: number} | undefined
            )?.maxWidth !== undefined &&
            node.findAll(inner => inner.props.testID === 'h-title').length > 0,
        )
        .at(-1)!;
      act(() =>
        measured.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 160, height: 41}},
        }),
      );
      const atRest = Object.fromEntries(
        glassViews(tree.root).map(node => [
          node.props.testID,
          node.props.materialized,
        ]),
      );
      expect(atRest).toEqual({
        'h-title-pill': false,
        'h-search-glass': false,
        'h-action-filter-glass': false,
        'h-action-display-glass': false,
        'h-action-select-glass': true,
        'h-action-settings-glass': true,
      });
      const collapsedAt = () =>
        Object.fromEntries(
          glassViews(tree.root).map(node => [
            node.props.testID,
            node.props.materialized,
          ]),
        );
      act(() => scrollY.setValue(1000));
      // Collapsed: every part that stays is glass; Settings (left the row) is not, so no glass sits at its slot.
      expect(collapsedAt()).toEqual({
        'h-title-pill': true,
        'h-search-glass': true,
        'h-action-filter-glass': true,
        'h-action-display-glass': true,
        'h-action-select-glass': true,
        'h-action-settings-glass': false,
      });
      for (const node of glassViews(tree.root)) {
        expect(node.props).toMatchObject({
          interactive: expect.any(Boolean) as unknown,
        });
        expect(node.props.isMaterialized).toBeUndefined();
        expect(node.props.isInteractive).toBeUndefined();
        expect(node.props.appearance).toBeUndefined();
      }
    },
  );

  itWithGlassView(
    'each button’s glass is one interactive GlassView lerping its frame from the resting slot to the collapsed one; the glass itself has no transform and no opacity',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      const select = glassOf(tree.root, 'h-action-select-glass');
      // Select rests in the bar (second from the trailing edge) and collapses to the third slot (Search, Select, Filter, Display).
      expect(select.props.isInteractive).toBeUndefined();
      expect(select.props.isMaterialized).toBeUndefined();
      expect(select.props).toMatchObject({
        interactive: true,
        materialized: true,
        morphFrom: {
          x: slotX(width, 1),
          y: BAR_Y - TARGET / 2,
          width: TARGET,
          height: TARGET,
          cornerRadius: 'capsule',
        },
        morphTo: {
          x: slotX(width, 2),
          y: BAR_Y - TARGET / 2,
          width: TARGET,
          height: TARGET,
          cornerRadius: 'capsule',
        },
        progress: 0,
      });
      expect(select.props.morph).toBeUndefined();
      const style = StyleSheet.flatten(select.props.style) as {
        transform?: unknown;
        opacity?: unknown;
        width: number;
      };
      expect(style.transform).toBeUndefined();
      expect(style.opacity).toBeUndefined();
      expect(style.width).toBe(width);
      // The press target is inside its glass (interactive glass sees the touch).
      expect(
        select.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.testID === 'h-action-select',
        ),
      ).toHaveLength(1);
      act(() => scrollY.setValue(1000));
      expect(glassOf(tree.root, 'h-action-select-glass').props.progress).toBe(
        1,
      );
    },
  );

  itWithGlassView(
    'a controls-row button’s glass grows from the 36 pt resting circle to 44 pt in the bar; the muted circle is content inside it, fading as the glass shows',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      const filter = glassOf(tree.root, 'h-action-filter-glass');
      // At rest no glass under the muted circle (the reference app's glass at opacity 0); it materializes once moving.
      expect(filter.props.materialized).toBe(false);
      act(() => scrollY.setValue(5));
      expect(
        glassOf(tree.root, 'h-action-filter-glass').props.materialized,
      ).toBe(true);
      act(() => scrollY.setValue(0));
      expect(
        glassOf(tree.root, 'h-action-filter-glass').props.materialized,
      ).toBe(false);
      expect(filter.props.morphFrom).toMatchObject({
        width: REST_CIRCLE,
        height: REST_CIRCLE,
        cornerRadius: 'capsule',
      });
      expect(filter.props.morphTo).toMatchObject({
        x: slotX(width, 1),
        y: BAR_Y - TARGET / 2,
        width: TARGET,
        height: TARGET,
      });
      // No glass layer drawn inside the face (one paint at a time: the muted fill as content at rest).
      expect(glassViews(filter)).toHaveLength(1);
      const muted = filter.findAll(
        node =>
          typeof node.type === 'string' &&
          (
            StyleSheet.flatten(node.props.style) as
              {opacity?: number} | undefined
          )?.opacity === 1 &&
          node.props.pointerEvents === undefined &&
          (StyleSheet.flatten(node.props.style) as {position?: string})
            .position === 'absolute' &&
          typeof (
            StyleSheet.flatten(node.props.style) as {backgroundColor?: unknown}
          ).backgroundColor === 'string',
      );
      expect(muted.length).toBeGreaterThan(0);
      act(() => scrollY.setValue(1000));
      const after = filter.findAll(node => muted.includes(node));
      expect(
        after.every(
          node =>
            (StyleSheet.flatten(node.props.style) as {opacity?: number})
              .opacity === 0,
        ),
      ).toBe(true);
    },
  );

  itWithGlassView(
    'a button that leaves (Settings) dematerializes its glass at the crossing; it is never faded',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      expect(
        glassOf(tree.root, 'h-action-settings-glass').props.materialized,
      ).toBe(true);
      act(() => scrollY.setValue(1000));
      const settings = glassOf(tree.root, 'h-action-settings-glass');
      expect(settings.props.materialized).toBe(false);
      expect(
        (StyleSheet.flatten(settings.props.style) as {opacity?: unknown})
          .opacity,
      ).toBeUndefined();
    },
  );

  itWithGlassView(
    'the search is one glass from the resting field’s capsule to the collapsed circle, holding both presses; at rest not materialized (the muted capsule alone)',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      expect(glassOf(tree.root, 'h-search-glass').props.materialized).toBe(
        false,
      );
      act(() => scrollY.setValue(5));
      expect(glassOf(tree.root, 'h-search-glass').props.materialized).toBe(
        true,
      );
      const search = glassOf(tree.root, 'h-search-glass');
      expect(search.props.morphFrom.height).toBeGreaterThanOrEqual(REST_CIRCLE);
      expect(search.props.morphFrom.width).toBeGreaterThan(TARGET * 2);
      expect(search.props.morphTo).toEqual({
        x: slotX(width, 3),
        y: BAR_Y - TARGET / 2,
        width: TARGET,
        height: TARGET,
        cornerRadius: 'capsule',
      });
      expect(
        search.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === 'h-search',
        ),
      ).toHaveLength(1);
      expect(
        search.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.testID === 'h-search-button',
        ),
      ).toHaveLength(1);
      // Every glass in the header: four buttons and the search (the pill mounts once the title is measured).
      expect(glassViews(tree.root)).toHaveLength(5);
    },
  );

  itWithGlassView(
    'the title pill stays mounted once the title is measured and materializes past halfway (never faded), its glass lerping from the title’s resting frame (34 pt) to the collapsed pill (44 pt)',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      expect(hosts(tree.root, 'h-title-pill')).toHaveLength(0);
      const measured = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            (
              StyleSheet.flatten(node.props.style) as
                {maxWidth?: number} | undefined
            )?.maxWidth !== undefined &&
            node.findAll(inner => inner.props.testID === 'h-title').length > 0,
        )
        .at(-1)!;
      act(() =>
        measured.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 160, height: 41}},
        }),
      );
      expect(glassOf(tree.root, 'h-title-pill').props.materialized).toBe(false);
      act(() => scrollY.setValue(1000));
      const pill = glassOf(tree.root, 'h-title-pill');
      expect(pill.props.morphFrom).toMatchObject({
        width: 160 + PILL_PADDING * 2,
        height: REST_PILL,
        cornerRadius: 'capsule',
      });
      expect(pill.props.morphTo).toMatchObject({
        y: BAR_Y - TARGET / 2,
        height: TARGET,
        cornerRadius: 'capsule',
      });
      expect(pill.props.morphTo.width).toBeLessThan(pill.props.morphFrom.width);
      expect(pill.props.materialized).toBe(true);
      const style = StyleSheet.flatten(pill.props.style) as {
        opacity?: unknown;
        transform?: unknown;
      };
      expect(style.opacity).toBeUndefined();
      expect(style.transform).toBeUndefined();
    },
  );

  itWithGlassView(
    'groupsGlass holds every part’s glass in one glass container (4 pt spacing); off by default',
    () => {
      expect(
        byName(renderGlassHeader().tree.root, RECORDED_GLASS_CONTAINER),
      ).toHaveLength(0);
      const {tree} = renderGlassHeader({groupsGlass: true});
      const group = byName(tree.root, RECORDED_GLASS_CONTAINER)[0]!;
      // (The pill is not mounted here: the title is unmeasured in this render.)
      expect(group).toBeDefined();
      expect(glassViews(group)).toHaveLength(5);
    },
  );

  itWithGlassView('a selected button draws its tint, no glass', () => {
    const {tree} = renderGlassHeader({
      actions: [
        {
          key: 'select',
          label: 'Select',
          icon: 'checkDouble',
          isSelected: true,
          onClick: jest.fn(),
        },
      ],
    });
    expect(
      glassViews(tree.root).find(
        node => node.props.testID === 'h-action-select-glass',
      ),
    ).toBeUndefined();
  });

  itWithGlassView(
    'the glass’s progress follows the scroll on the native driver, between rest (0) and collapsed (1)',
    () => {
      const {tree, scrollY} = renderGlassHeader();
      act(() => scrollY.setValue(25));
      const progress = glassOf(tree.root, 'h-action-select-glass').props
        .progress as number;
      expect(progress).toBeGreaterThan(0);
      expect(progress).toBeLessThan(1);
    },
  );

  itWithGlassView(
    'mounted already collapsed (a restored offset): Settings’ glass is dematerialized and out of reach, the controls’ and the search’s glass materialized, the pill materialized',
    () => {
      const {tree} = renderGlassHeader({}, 1000);
      expect(
        glassOf(tree.root, 'h-action-settings-glass').props.materialized,
      ).toBe(false);
      // Settings has left: out of the screen reader's tree and taking no touches (an ancestor says so).
      let walk: ReactTestInstance | null = hosts(
        tree.root,
        'h-action-settings',
      )[0]!;
      let hiddenAncestor = false;
      while (walk) {
        if (
          typeof walk.type === 'string' &&
          walk.props.accessibilityElementsHidden === true &&
          walk.props.pointerEvents === 'none'
        )
          hiddenAncestor = true;
        walk = walk.parent;
      }
      expect(hiddenAncestor).toBe(true);
      expect(
        glassOf(tree.root, 'h-action-filter-glass').props.materialized,
      ).toBe(true);
      expect(glassOf(tree.root, 'h-search-glass').props.materialized).toBe(
        true,
      );
      const measured = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function' &&
            (
              StyleSheet.flatten(node.props.style) as
                {maxWidth?: number} | undefined
            )?.maxWidth !== undefined &&
            node.findAll(inner => inner.props.testID === 'h-title').length > 0,
        )
        .at(-1)!;
      act(() =>
        measured.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 160, height: 41}},
        }),
      );
      expect(glassOf(tree.root, 'h-title-pill').props.materialized).toBe(true);
      // Collapsed reading order and touches: the search button takes the search.
      expect(hosts(tree.root, 'h-search-button')[0]!.props.pointerEvents).toBe(
        'auto',
      );
    },
  );

  itWithGlassView(
    'under Reduce Motion the controls’ glass materializes at halfway, where the muted fill swaps (never under an opaque fill)',
    async () => {
      fakeAccessibilityInfo.set('reduceMotion', true);
      const {tree, scrollY} = renderGlassHeader();
      // The setting is read asynchronously by the provider.
      await act(async () => {
        await Promise.resolve();
      });
      act(() => scrollY.setValue(5));
      expect(
        glassOf(tree.root, 'h-action-filter-glass').props.materialized,
      ).toBe(false);
      act(() => scrollY.setValue(1000));
      expect(
        glassOf(tree.root, 'h-action-filter-glass').props.materialized,
      ).toBe(true);
    },
  );
  itWithGlassView(
    'a re-render whose shapes did not move hands every glass view the shapes it already has (React Native keeps its native-driver binding)',
    () => {
      const scrollY = new Animated.Value(0);
      recordings.push(
        createRecordingPlatform({glassView: true, glassContainer: true}),
      );
      let bump: (() => void) | undefined;
      function Host(): React.JSX.Element {
        const [, setRev] = React.useState(0);
        bump = () => setRev(r => r + 1);
        return (
          <AstryxCapabilitiesProvider isHapticsEnabled={false}>
            <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
              <FloatingHeader
                id="h"
                title="Library"
                search={{placeholder: 'Search files', onPress: () => undefined}}
                actions={ACTIONS.map(action => ({...action}))}
                scrollY={scrollY}
              />
            </InsetsProvider>
          </AstryxCapabilitiesProvider>
        );
      }
      const tree = renderWithTheme(<Host />);
      const shapes = () =>
        glassViews(tree.root).map(
          node =>
            [
              node.props.testID,
              node.props.morphFrom,
              node.props.morphTo,
              node.props.progress,
            ] as const,
        );
      const before = shapes();
      expect(
        before.filter(([, from, to]) => from !== undefined && to !== undefined)
          .length,
      ).toBeGreaterThanOrEqual(3);
      act(() => bump!());
      act(() => bump!());
      const after = shapes();
      expect(after.length).toBe(before.length);
      after.forEach(([id, from, to, progress], i) => {
        const [beforeId, beforeFrom, beforeTo, beforeProgress] = before[i]!;
        expect(id).toBe(beforeId);
        expect(from).toBe(beforeFrom);
        expect(to).toBe(beforeTo);
        expect(progress).toBe(beforeProgress);
      });
    },
  );
});
