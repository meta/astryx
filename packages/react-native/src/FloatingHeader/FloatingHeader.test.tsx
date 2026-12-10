// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader. The layout model (internal/layout) against the reference numbers, and what the view tree sets: the
 * parts' interpolations of the scroll offset (native-driver transforms at rest and collapsed), which parts take touches
 * and are read once collapsed, the title and its menu, the search starter, the buttons' faces, the height report and
 * Reduce Motion. Not what a device draws.
 */
import React from 'react';
import {Animated, Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Badge} from '../Badge/Badge';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {GlassSurface} from '../platform/capabilities/GlassSurface';
import {
  FloatingHeader,
  useFloatingHeaderScroll,
  type FloatingHeaderProps,
} from './FloatingHeader';
import {FLOATING_HEADER_CONTRACT} from './FloatingHeader.contract';
import {examples} from './FloatingHeader.examples';
import {
  ASTRYX_SPRINGS,
  SPRING_REST_UNITLESS,
  springPhysics,
} from '../theme/springs';
import {
  BAR_Y,
  collapsedTitleScale,
  CONTROLS_Y,
  GUTTER,
  restingHeight,
  rows,
  searchField,
  slotFrame,
  TARGET,
  TITLE_Y,
  titleLimit,
  TRAILING,
  travel,
} from './internal/layout';

/** Host nodes a screen reader can reach: not under an ancestor that hides its descendants. */
const reachable = (root: ReactTestInstance) =>
  root.findAll(node => {
    if (typeof node.type !== 'string') return false;
    for (let at: ReactTestInstance | null = node; at; at = at.parent)
      if (
        at.props.accessibilityElementsHidden === true ||
        at.props.importantForAccessibility === 'no-hide-descendants'
      )
        return false;
    return true;
  });
/** Reachable hosts that carry `words` (as a label or as their text). */
const carrying = (root: ReactTestInstance, words: string) =>
  reachable(root).filter(
    node =>
      node.props.accessibilityLabel === words || node.props.children === words,
  );

describe('FloatingHeader layout model', () => {
  it('rows, resting height and travel: the reference header (26 / 78 / 126; 152 pt with a controls row, travel 100)', () => {
    const r = rows();
    expect([r.barY, r.titleY, r.controlsY]).toEqual([
      BAR_Y,
      TITLE_Y,
      CONTROLS_Y,
    ]);
    expect(restingHeight(r, true)).toBe(126 + 22 + 4);
    expect(restingHeight(r, false)).toBe(78 + 22 + 4);
    expect(travel(r, true)).toBe(100);
    expect(travel(r, false)).toBe(52);
  });

  it('larger text grows the title row and pushes the lower rows down by the same amount', () => {
    const r = rows(20, 8);
    expect(r.titleY).toBe(TITLE_Y + 10);
    expect(r.controlsY).toBe(CONTROLS_Y + 20 + 4);
    expect(r.field).toBe(44);
    expect(travel(r, true)).toBe(travel(rows(), true) + 24);
  });

  it('slots count from the trailing edge, 44 pt targets 4 pt apart; the field runs from the gutter to the controls row’s buttons', () => {
    const r = rows();
    expect(slotFrame({row: 'bar', index: 0}, 402, r)).toEqual({
      midX: 402 - TRAILING - 22,
      midY: BAR_Y,
      width: TARGET,
      height: TARGET,
    });
    expect(slotFrame({row: 'controls', index: 1}, 402, r).midX).toBe(
      402 - TRAILING - 22 - 48,
    );
    const field = searchField(402, 2, r);
    expect(field.midX - field.width / 2).toBe(GUTTER);
    expect(field.midX + field.width / 2).toBe(402 - TRAILING - 2 * 48);
    // At rest the title has its whole row (it was also limited by the collapsed row, truncating "Library" at AX5).
    expect(titleLimit(402)).toBe(402 - GUTTER - TRAILING);
    // Collapsed: the bar's size when the pill clears the row's four circles; smaller for a title too wide for that.
    const room = 402 - 2 * TRAILING - 4 * 48 - 2 * 12 - 4;
    expect(collapsedTitleScale(402, 4, 150, 0.5)).toBe(0.5);
    expect(collapsedTitleScale(402, 4, 360, 0.5)).toBeCloseTo(room / 360, 5);
    expect(collapsedTitleScale(402, 4, 360, 0.5) * 360).toBeLessThanOrEqual(
      room + 0.001,
    );
  });
});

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

function renderHeader(props: Partial<FloatingHeaderProps> = {}) {
  const scrollY = new Animated.Value(0);
  const onHeightChange = jest.fn();
  const onSearch = jest.fn();
  const tree = renderWithTheme(
    <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
      <FloatingHeader
        id="h"
        title="Library"
        titleMenuItems={[{label: 'All files'}]}
        titleAccessibilityLabel="Library, places"
        search={{placeholder: 'Search files', onPress: onSearch}}
        actions={ACTIONS}
        scrollY={scrollY}
        onHeightChange={onHeightChange}
        {...props}
      />
    </InsetsProvider>,
  );
  return {tree, scrollY, onHeightChange, onSearch};
}

it('the collapsed pill grows on the quick spring with unitless rest thresholds (a scale: it eases all the way, no early jump)', () => {
  const spring = jest.spyOn(Animated, 'spring');
  const {tree, scrollY} = renderHeader();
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
  act(() => scrollY.setValue(1000));
  const grow = spring.mock.calls.find(
    ([, config]) => (config as {toValue: number}).toValue === 1,
  );
  expect(grow).toBeDefined();
  expect(grow![1]).toMatchObject({
    ...springPhysics(ASTRYX_SPRINGS.quick),
    restDisplacementThreshold: SPRING_REST_UNITLESS,
    restSpeedThreshold: SPRING_REST_UNITLESS,
  });
  spring.mockRestore();
});

/** The current translate of a part (the Animated values resolve in the test renderer). */
const translate = (node: ReactTestInstance) => {
  const style = StyleSheet.flatten(node.props.style as never) as {
    transform?: Array<Record<string, number>>;
  };
  const t = Object.assign({}, ...(style.transform ?? [])) as {
    translateX?: number;
    translateY?: number;
  };
  return {x: t.translateX ?? 0, y: t.translateY ?? 0};
};
const container = (
  tree: ReturnType<typeof renderHeader>['tree'],
  testID: string,
) => {
  let node = findByTestID(tree.root, testID).parent;
  while (
    node &&
    !(StyleSheet.flatten(node.props.style) as {transform?: unknown} | undefined)
      ?.transform
  )
    node = node.parent;
  return node!;
};

describe('FloatingHeader', () => {
  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('without scrollY it follows the screen’s chrome scroll source (a ChromeScrollProvider’s, fed by its scroll view)', () => {
    const source = createChromeScroll();
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={source}>
          <FloatingHeader
            id="h"
            title="Library"
            search={{placeholder: 'Search files', onPress: () => undefined}}
            actions={ACTIONS}
          />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    expect(findByTestID(tree.root, 'h-search').props.pointerEvents).toBe(
      'auto',
    );
    act(() => source.scrollY.setValue(100));
    expect(findByTestID(tree.root, 'h-search').props.pointerEvents).toBe(
      'none',
    );
    expect(findByTestID(tree.root, 'h-search-button').props.pointerEvents).toBe(
      'auto',
    );
  });

  it('useFloatingHeaderScroll is the provider’s chrome scroll source inside one', () => {
    const source = createChromeScroll();
    let got: ReturnType<typeof useFloatingHeaderScroll> | undefined;
    function Read() {
      got = useFloatingHeaderScroll();
      return null;
    }
    renderWithTheme(
      <ChromeScrollProvider source={source}>
        <Read />
      </ChromeScrollProvider>,
    );
    expect(got!.scrollY).toBe(source.scrollY);
    expect(got!.onScroll).toBe(source.onScroll);
  });

  it('contract: title required, scrollY optional (the screen’s chrome scroll source); placed over the screen by default', () => {
    expect(FLOATING_HEADER_CONTRACT.core.title?.required).toBe(true);
    expect(FLOATING_HEADER_CONTRACT.core.scrollY?.required).toBe(false);
    expect(FLOATING_HEADER_CONTRACT.core.placement?.default).toBe('screen');
  });

  it('reports the clearance the list needs: the safe area’s top plus the resting header', () => {
    const {onHeightChange} = renderHeader();
    expect(onHeightChange).toHaveBeenLastCalledWith(
      59 + restingHeight(rows(), true),
    );
  });

  it('the title is the screen’s heading; with a menu it opens one and reads the app’s spoken name ("Library, places")', () => {
    const {tree} = renderHeader();
    expect(findByTestID(tree.root, 'h-title').props).toMatchObject({
      accessibilityRole: 'header',
      accessibilityLabel: 'Library, places',
    });
    const plain = renderHeader({titleMenuItems: []});
    const title = findByTestID(plain.tree.root, 'h-title');
    expect(title.props.accessibilityRole).toBe('header');
  });

  it('at rest: the field takes the search; Settings and the bar buttons take touches; collapsed the circle takes it and Settings has left', () => {
    const {tree, scrollY, onSearch} = renderHeader();
    const field = findByTestID(tree.root, 'h-search');
    const circle = findByTestID(tree.root, 'h-search-button');
    expect(field.props).toMatchObject({
      accessibilityRole: 'search',
      accessibilityLabel: 'Search files',
    });
    expect(field.props.pointerEvents).toBe('auto');
    expect(circle.props.accessibilityElementsHidden).toBe(true);
    press(field);
    expect(onSearch).toHaveBeenCalledTimes(1);
    act(() => scrollY.setValue(100));
    expect(
      findByTestID(tree.root, 'h-search').props.accessibilityElementsHidden,
    ).toBe(true);
    // The collapsed circle is the search control too (the reference app's searchControl: `.isSearchField` at rest and
    // collapsed), still pressable.
    expect(findByTestID(tree.root, 'h-search-button').props).toMatchObject({
      pointerEvents: 'auto',
      accessibilityRole: 'search',
      accessibilityLabel: 'Search files',
    });
    const settings = container(tree, 'h-action-settings');
    expect(settings.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
    });
    expect(container(tree, 'h-action-select').props.pointerEvents).toBe(
      'box-none',
    );
  });

  it('every part moves from its rest slot to its collapsed slot with the scroll (Filter rises from the controls row into the bar)', () => {
    const {tree, scrollY} = renderHeader();
    const filter = container(tree, 'h-action-filter-anchor');
    const rest = translate(filter);
    act(() => scrollY.setValue(50));
    const half = translate(filter);
    act(() => scrollY.setValue(100));
    const collapsed = translate(filter);
    act(() => scrollY.setValue(400));
    expect(translate(filter)).toEqual(collapsed); // clamped past the travel
    expect(rest.y).toBe(CONTROLS_Y - 22);
    expect(collapsed.y).toBe(BAR_Y - 22);
    expect(half.y).toBeCloseTo((rest.y + collapsed.y) / 2, 5);
  });

  it('a press button is a button named by its label; a menu button opens its menu', () => {
    const {tree} = renderHeader();
    const select = findByTestID(tree.root, 'h-action-select');
    expect(select.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Select',
    });
    press(select);
    expect(ACTIONS[0]!.onClick).toHaveBeenCalled();
    press(findByTestID(tree.root, 'h-action-filter'));
    expect(queryByTestID(tree.root, 'h-action-filter-menu')).not.toBeNull();
  });

  it('a menu action draws its badge and the selected tint on its face, and its trigger reads the badge as its value', () => {
    const {tree} = renderHeader({
      actions: [
        {
          key: 'filter',
          label: 'Filter',
          icon: 'funnel',
          rest: 'controls',
          menuItems: [{label: 'Images'}],
          isSelected: true,
          badge: 2,
          badgeLabel: '2 kinds',
        },
      ],
    });
    const trigger = findByTestID(tree.root, 'h-action-filter');
    expect(trigger.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Filter',
      accessibilityValue: {text: '2 kinds'},
    });
    // The face (under the bare trigger) carries the count badge and the accent glyph.
    const face = container(tree, 'h-action-filter-anchor');
    expect(
      face.findAll(node => node.type === Badge && node.props.count === 2),
    ).toHaveLength(1);
    // On: the blue text colour's glyph (Icon inheriting textBlue from its SurroundingText).
    expect(
      face.findAll(
        node =>
          node.type === Icon &&
          node.props.icon === 'funnel' &&
          node.props.color === 'inherit',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('a menu action’s trigger keeps the circle’s 44 pt at the largest text size (it grew to 114 pt, overlapping its neighbour and leaving the screen)', () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
        <FloatingHeader
          id="h"
          title="Library"
          search={{placeholder: 'Search files', onPress: jest.fn()}}
          actions={ACTIONS}
          scrollY={new Animated.Value(0)}
        />
      </InsetsProvider>,
      {textScale: 3.1},
    );
    const style = StyleSheet.flatten(
      findByTestID(tree.root, 'h-action-filter').props.style,
    ) as {width?: number; height?: number; maxWidth?: number};
    expect([style.width, style.height, style.maxWidth]).toEqual([
      TARGET,
      TARGET,
      TARGET,
    ]);
  });

  it('the collapsed title’s glass pill mounts past halfway at full opacity, once the title is measured, at its final width (a glass created at opacity 0 and faded in never draws)', () => {
    const {tree, scrollY} = renderHeader();
    expect(
      tree.root.findAll(node => node.props.testID === 'h-title-pill'),
    ).toHaveLength(0);
    // The title's measuring box: the View holding the title under its row's width limit.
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
    // At rest it is not there (the large title needs no backing); past halfway it is, never faded.
    expect(
      tree.root.findAll(node => node.props.testID === 'h-title-pill'),
    ).toHaveLength(0);
    act(() => scrollY.setValue(60));
    const pill = tree.root.findAll(
      node =>
        node.props.testID === 'h-title-pill' && typeof node.type === 'string',
    )[0]!;
    const width = (StyleSheet.flatten(pill.props.style) as {width: number})
      .width;
    expect(width).toBeGreaterThan(24);
    expect(
      (StyleSheet.flatten(pill.props.style) as {opacity?: unknown}).opacity,
    ).toBeUndefined();
    expect(
      pill.findAll(node => node.type === GlassSurface).length +
        pill.findAll(
          node =>
            node.props.style &&
            (StyleSheet.flatten(node.props.style) as {width?: number}).width ===
              width &&
            node !== pill,
        ).length,
    ).toBeGreaterThan(0);
  });

  it('a dot badge reads the catalog word for new when it has no words of its own', () => {
    const {tree} = renderHeader({
      actions: [
        {
          key: 'select',
          label: 'Select',
          icon: 'checkDouble',
          badge: 'dot',
          onClick: jest.fn(),
        },
      ],
    });
    expect(
      findByTestID(tree.root, 'h-action-select').props.accessibilityValue,
    ).toEqual({text: 'New'});
  });

  it('glyphs keep the circle’s 20 pt at the largest text size (each face glyph and the search glyph)', () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
        <FloatingHeader
          id="h"
          title="Library"
          search={{placeholder: 'Search files', onPress: jest.fn()}}
          actions={ACTIONS}
          scrollY={new Animated.Value(0)}
        />
      </InsetsProvider>,
      {textScale: 3.1},
    );
    // The drawn glyphs (not the undrawn Large Content Viewer copies inside the presses, which are marked).
    const isUndrawnCopy = (icon: ReactTestInstance) =>
      icon.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.isLargeContentImage === true,
      ).length > 0;
    const glyphs = tree.root.findAll(
      node =>
        node.type === Icon &&
        ['checkDouble', 'settings', 'funnel', 'viewColumns', 'search'].includes(
          node.props.icon,
        ) &&
        node.parent?.type !== Badge &&
        !isUndrawnCopy(node),
    );
    expect(glyphs.length).toBeGreaterThanOrEqual(5);
    for (const glyph of glyphs) {
      const host = glyph.findAll(node => typeof node.type === 'string')[0]!;
      const style = StyleSheet.flatten(host.props.style) as {width?: number};
      expect([glyph.props.icon, style.width]).toEqual([glyph.props.icon, 20]);
    }
  });

  it('reading order follows the rows on screen: at rest the bar’s buttons, the title, the search, the controls; collapsed the title, the search, the row’s buttons', () => {
    const {tree, scrollY} = renderHeader();
    const order = () =>
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.testID === 'string' &&
            /^h-(title|search|search-button|action-[a-z]+)$/.test(
              node.props.testID,
            ),
        )
        .filter(node => {
          for (let n: ReactTestInstance | null = node; n; n = n.parent)
            if (n.props.accessibilityElementsHidden === true) return false;
          return true;
        })
        .map(node => node.props.testID as string)
        .filter((idValue, index, all) => all.indexOf(idValue) === index);
    expect(order()).toEqual([
      'h-action-select',
      'h-action-settings',
      'h-title',
      'h-search',
      'h-action-filter',
      'h-action-display',
    ]);
    // Crossing the collapse moves the buttons instead of remounting them: the same host instances before and after.
    // (A host's fiber, or its alternate after an update, is the same object while it stays mounted.)
    const fiberOf = (node: ReactTestInstance) =>
      (node as unknown as {_fiber: {alternate: unknown}})._fiber;
    const selectBefore = fiberOf(findByTestID(tree.root, 'h-action-select'));
    act(() => scrollY.setValue(100));
    expect(order()).toEqual([
      'h-title',
      'h-search-button',
      'h-action-select',
      'h-action-filter',
      'h-action-display',
    ]);
    const selectAfter = fiberOf(findByTestID(tree.root, 'h-action-select'));
    expect([selectAfter, selectAfter.alternate]).toContain(selectBefore);
  });

  it('without a search the header has no controls row: shorter, a shorter travel', () => {
    const {onHeightChange, tree} = renderHeader({
      search: undefined,
    } as unknown as Partial<FloatingHeaderProps>);
    expect(onHeightChange).toHaveBeenLastCalledWith(
      59 + restingHeight(rows(), false),
    );
    expect(queryByTestID(tree.root, 'h-search')).toBeNull();
  });

  it('inline: no safe area', () => {
    const {onHeightChange} = renderHeader({placement: 'inline'});
    expect(onHeightChange).toHaveBeenLastCalledWith(
      restingHeight(rows(), true),
    );
  });

  it('a controls-row glyph is 17 pt at rest and 20 pt in the bar (not the circle’s scale); a bar glyph stays 20 pt', () => {
    const {tree, scrollY} = renderHeader();
    const glyphScale = (key: string) => {
      const face = container(tree, `h-action-${key}`);
      const frame = face.findAll(
        node =>
          typeof node.type === 'string' &&
          (
            StyleSheet.flatten(node.props.style) as
              {transform?: Array<{scale?: number}>} | undefined
          )?.transform?.[0]?.scale !== undefined &&
          node.findAll(inner => inner.type === Icon).length > 0 &&
          (StyleSheet.flatten(node.props.style) as {position?: string})
            .position === undefined,
      );
      return (
        StyleSheet.flatten(frame.at(-1)!.props.style) as {
          transform: Array<{scale: number}>;
        }
      ).transform[0]!.scale;
    };
    expect(glyphScale('display')).toBeCloseTo(17 / 20, 5);
    expect(glyphScale('select')).toBe(1);
    act(() => scrollY.setValue(1000));
    expect(glyphScale('display')).toBeCloseTo(1, 5);
  });

  it('a capsule count: 16 pt blue capsule of the count at the target’s corner, inside by default, outside when asked; read as the value, hidden as a drawing', () => {
    const {tree} = renderHeader({
      actions: [
        {
          key: 'filter',
          label: 'Filter',
          icon: 'funnel',
          rest: 'controls',
          badge: 2,
          badgeLook: 'capsule',
          menuItems: [{label: 'Images'}],
        },
        {
          key: 'more',
          label: 'More',
          icon: 'menu',
          badge: 3,
          badgeLook: 'capsule',
          badgePlacement: 'outside',
          onClick: jest.fn(),
        },
      ],
    });
    const capsules = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityElementsHidden === true &&
        (StyleSheet.flatten(node.props.style) as {minWidth?: number})
          .minWidth === 16,
    );
    expect(capsules).toHaveLength(2);
    const holding = (digits: string) =>
      capsules.find(
        node =>
          node.findAll(inner => inner.props.children === digits).length > 0,
      )!;
    expect(StyleSheet.flatten(holding('2').props.style)).toMatchObject({
      top: 2,
      end: 2,
      height: 16,
    });
    expect(StyleSheet.flatten(holding('3').props.style)).toMatchObject({
      top: -2,
      end: -2,
    });
    // No Badge for a capsule count.
    expect(tree.root.findAll(node => node.type === Badge)).toHaveLength(0);
  });

  it('a selected button: the blue text colour’s glyph on the blue background', () => {
    const {tree} = renderHeader({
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
    const icon = container(tree, 'h-action-select').findAll(
      node => node.type === Icon,
    )[0]!;
    expect(icon.props.color).toBe('inherit');
  });

  it('an action’s own test id wins (apps use theirs: library-filter)', () => {
    const {tree} = renderHeader({
      actions: [
        {
          key: 'filter',
          label: 'Filter',
          icon: 'funnel',
          id: 'library-filter',
          onClick: jest.fn(),
        },
      ],
    });
    expect(
      findByTestID(tree.root, 'library-filter').props.accessibilityLabel,
    ).toBe('Filter');
  });

  it('collapsed, the title menu gains the collapsed-only items after a divider (where Settings goes once its button leaves)', () => {
    const {tree, scrollY} = renderHeader({
      collapsedTitleMenuItems: [{label: 'Settings'}],
    });
    const items = () =>
      tree.root.findAll(node => node.type === DropdownMenu)[0]!.props
        .items as Array<{label?: string; type?: string}>;
    expect(items()).toEqual([{label: 'All files'}]);
    act(() => scrollY.setValue(1000));
    expect(items()).toEqual([
      {label: 'All files'},
      {type: 'divider'},
      {label: 'Settings'},
    ]);
  });

  it('the search\u2019s spoken name apart from its placeholder (field and circle); an action\u2019s glyph and badge test ids', () => {
    const {tree, scrollY} = renderHeader({
      search: {
        placeholder: 'Search',
        accessibilityLabel: 'Search artifacts',
        onPress: jest.fn(),
      },
      actions: [
        {
          key: 'filter',
          label: 'Filter',
          icon: 'funnel',
          rest: 'controls',
          badge: 2,
          badgeLook: 'capsule',
          glyphId: 'glyph-funnel',
          badgeId: 'filter-count',
          onClick: jest.fn(),
        },
        {
          key: 'more',
          label: 'More',
          icon: 'menu',
          badge: 'dot',
          badgeId: 'more-dot',
          onClick: jest.fn(),
        },
      ],
    });
    expect(findByTestID(tree.root, 'h-search').props.accessibilityLabel).toBe(
      'Search artifacts',
    );
    // The only reachable element with the search's words is the labelled control (the placeholder is drawing only).
    expect(
      carrying(tree.root, 'Search').map(node => node.props.testID),
    ).toEqual([]);
    expect(
      carrying(tree.root, 'Search artifacts').map(node => node.props.testID),
    ).toEqual(['h-search']);
    act(() => scrollY.setValue(1000));
    expect(
      findByTestID(tree.root, 'h-search-button').props.accessibilityLabel,
    ).toBe('Search artifacts');
    expect(
      carrying(tree.root, 'Search').map(node => node.props.testID),
    ).toEqual([]);
    expect(
      carrying(tree.root, 'Search artifacts').map(node => node.props.testID),
    ).toEqual(['h-search-button']);
    expect(findByTestID(tree.root, 'glyph-funnel')).toBeDefined();
    expect(findByTestID(tree.root, 'filter-count')).toBeDefined();
    expect(findByTestID(tree.root, 'more-dot')).toBeDefined();
  });

  it("the starter's placeholder stays whole on one line at the largest text size, shrinking to fit down to half its size (the reference app's minimumScaleFactor 0.5), drawing only; the circle keeps the large content viewer", () => {
    const tree = renderWithTheme(
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <FloatingHeader
          id="h"
          title="Artifacts"
          search={{placeholder: 'Search artifacts', onPress: jest.fn()}}
          actions={ACTIONS}
          scrollY={new Animated.Value(0)}
        />
      </InsetsProvider>,
      {textScale: 53 / 17},
    );
    const words = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.children === 'Search artifacts',
    )[0]!;
    expect(words.props).toMatchObject({
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
      minimumFontScale: 0.5,
    });
    // In a line that can shrink (so the words fit it rather than push past the field).
    let box: ReactTestInstance | null = words;
    while (box && StyleSheet.flatten(box.props.style ?? {})?.minWidth !== 0)
      box = box.parent;
    expect(box).not.toBeNull();
    expect(StyleSheet.flatten(box!.props.style).flexShrink).toBe(1);
    // Drawing only: hidden from screen readers (the press target carries the name).
    let at: ReactTestInstance | null = words;
    while (at && at.props.accessibilityElementsHidden !== true) at = at.parent;
    expect(at).not.toBeNull();
  });

  it('Large Content Viewer (iOS): each fixed-size circle shows its words enlarged at accessibility text sizes — press and menu buttons, the collapsed search circle; the resting field (its words grow) does not', () => {
    const {tree, scrollY} = renderHeader({
      search: {
        placeholder: 'Search',
        accessibilityLabel: 'Search artifacts',
        onPress: jest.fn(),
      },
    });
    expect(findByTestID(tree.root, 'h-action-select').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Select',
    });
    // A menu button's own trigger (the DropdownMenu trigger laid over the face) carries it.
    const filter = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Filter' &&
        node.props.accessibilityShowsLargeContentViewer === true,
    );
    expect(filter.length).toBeGreaterThan(0);
    expect(filter[0]!.props.accessibilityLargeContentTitle).toBe('Filter');
    expect(
      findByTestID(tree.root, 'h-search').props
        .accessibilityShowsLargeContentViewer,
    ).toBeUndefined();
    act(() => scrollY.setValue(1000));
    expect(findByTestID(tree.root, 'h-search-button').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Search artifacts',
    });
  });

  it('a re-render with new action arrays of the same items makes no new scroll interpolations (each part keeps its animated graph)', () => {
    const scrollY = new Animated.Value(0);
    const interpolate = jest.spyOn(scrollY, 'interpolate');
    let bump: (() => void) | undefined;
    function Host(): React.JSX.Element {
      const [, setRev] = React.useState(0);
      bump = () => setRev(r => r + 1);
      return (
        <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
          <FloatingHeader
            id="h"
            title="Library"
            search={{placeholder: 'Search files', onPress: () => undefined}}
            actions={ACTIONS.map(action => ({...action}))}
            scrollY={scrollY}
          />
        </InsetsProvider>
      );
    }
    renderWithTheme(<Host />);
    const first = interpolate.mock.calls.length;
    expect(first).toBeGreaterThan(10);
    act(() => bump!());
    act(() => bump!());
    expect(interpolate.mock.calls.length).toBe(first);
    // Collapsed (past halfway: a render of its own), a re-render still makes none.
    act(() => scrollY.setValue(1000));
    const collapsed = interpolate.mock.calls.length;
    act(() => bump!());
    expect(interpolate.mock.calls.length).toBe(collapsed);
    interpolate.mockRestore();
  });

  it('Large Content Viewer: none on Android (TalkBack has no such viewer)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const {tree} = renderHeader();
      expect(
        findByTestID(tree.root, 'h-action-select').props
          .accessibilityShowsLargeContentViewer,
      ).toBeUndefined();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});
