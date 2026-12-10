// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader's motion for the content props (`search`, `searchEndContent`, `endContent`): the field keeps its whole
 * capsule at every offset; `searchEndContent`'s buttons sit beside it; at the collapse crossing the search button and
 * those buttons join the bar (timed), in one capsule with endContent's icon buttons on iOS and as plain icon buttons on
 * Android; the floating header's top row stays, its Search button materializes at 30 % and its glyphs merge at 98 %;
 * `onCollapsedChange` fires at the crossings only; a header written with the deprecated props keeps its collapse.
 * Render-model facts (structure, accessibility, interpolation outputs), not device feel.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {IconButton} from '../IconButton/IconButton';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {
  ChromeScrollProvider,
  createChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {SearchInput} from '../SearchInput/SearchInput';
import {SearchBarView} from './internal/searchBar';
import {GlassSurface} from '../platform/capabilities/GlassSurface';
import {AppHeader, headerLayout, type AppHeaderProps} from './AppHeader';
import {resolveHeaderProps} from './internal/content';
import {
  floatingCollapsedRow,
  m3BandLift,
  m3BarFills,
  steppedOff,
  timedDuration,
  TIMED_MS,
} from './internal/motion';
import {lightnessStep} from '../internal/paint';

const noop = () => undefined;

function isHidden(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at; at = at.parent)
    if (
      at.props.accessibilityElementsHidden === true ||
      at.props.importantForAccessibility === 'no-hide-descendants'
    )
      return true;
  return false;
}

function render(
  element: React.ReactElement,
  source: ChromeScroll = createChromeScroll(),
) {
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={source}>{element}</ChromeScrollProvider>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
  return {tree, source};
}

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function Inbox(
  props: Partial<AppHeaderProps> & {query?: string},
): React.JSX.Element {
  const {query = '', ...rest} = props;
  return (
    <AppHeader
      id="h"
      title="Inbox"
      titleDisplayMode="large"
      endContent={
        <IconButton id="compose" icon="compose" label="New" onClick={noop} />
      }
      search={<SearchInput label="Search" value={query} onChange={noop} />}
      {...rest}
    />
  );
}

const value = (node: unknown): number =>
  typeof node === 'number'
    ? node
    : ((node as {__getValue(): number}).__getValue() as number);

describe('AppHeader motion (content props)', () => {
  it('reads searchEndContent (and its deprecated spelling controls) as the buttons beside the field, and marks the content props for the new motion', () => {
    const resolved = resolveHeaderProps({
      title: 'A',
      search: <SearchInput label="S" value="" onChange={noop} />,
      searchEndContent: (
        <IconButton id="filter" icon="funnel" label="Filter" onClick={noop} />
      ),
    });
    expect(resolved.motion).toBe('v2');
    expect(resolved.controls?.map(item => item.id)).toEqual(['filter']);
    const alias = resolveHeaderProps({
      title: 'A',
      controls: (
        <IconButton id="grid" icon="grid" label="View" onClick={noop} />
      ),
    });
    expect(alias.controls?.map(item => item.id)).toEqual(['grid']);
    // searchEndContent wins over controls.
    const both = resolveHeaderProps({
      title: 'A',
      controls: (
        <IconButton id="grid" icon="grid" label="View" onClick={noop} />
      ),
      searchEndContent: (
        <IconButton id="filter" icon="funnel" label="Filter" onClick={noop} />
      ),
    });
    expect(both.controls?.map(item => item.id)).toEqual(['filter']);
    // The deprecated props keep the collapse as it was.
    expect(
      resolveHeaderProps({
        title: 'A',
        search: {placeholder: 'S', onPress: noop},
      }).motion,
    ).toBeUndefined();
    expect(
      resolveHeaderProps({
        title: 'A',
        trailing: [{id: 'x', icon: 'compose', label: 'X', onClick: noop}],
      }).motion,
    ).toBeUndefined();
  });

  it('iOS standard: the field keeps its whole capsule (no collapse progress), and at the crossing search and compose join ONE capsule in the bar', () => {
    withOS('ios', () => {
      const {tree, source} = render(<Inbox />);
      expect(
        tree.root.findByType(SearchBarView).props.collapseProgress,
      ).toBeUndefined();
      // At rest nothing joined the bar: the capsule holds compose alone, and no bar search is drawn.
      expect(queryByTestID(tree.root, 'h-bar-search')).toBeNull();
      const capsule = findByTestID(tree.root, 'h-trailing-capsule');
      expect(
        capsule.findAll(node => node.props.testID === 'compose').length,
      ).toBeGreaterThan(0);
      const rows = headerLayout(true, 'large', true);
      act(() => source.scrollY.setValue(rows.large + rows.search / 2 + 1));
      // Collapsed: search joined the same capsule, before compose; the row's field left the tree and takes no touches.
      const joined = findByTestID(tree.root, 'h-trailing-capsule');
      const ids = joined
        .findAll(
          node =>
            node.props.testID === 'h-bar-search' ||
            node.props.testID === 'compose',
        )
        .map(node => node.props.testID as string);
      expect(ids[0]).toBe('h-bar-search');
      expect(ids).toContain('compose');
      expect(isHidden(findByTestID(tree.root, 'h-bar-search'))).toBe(false);
      expect(isHidden(findByTestID(tree.root, 'h-search-row'))).toBe(true);
      expect(findByTestID(tree.root, 'h-search-row').props.pointerEvents).toBe(
        'none',
      );
      // Still the whole capsule in the row (it faded; it never reshaped).
      expect(
        tree.root.findByType(SearchBarView).props.collapseProgress,
      ).toBeUndefined();
    });
  });

  it('iOS standard: searchEndContent sits beside the field, joins the bar after search and before endContent, and the bar copy keeps the press', () => {
    withOS('ios', () => {
      const onFilter = jest.fn();
      const {tree, source} = render(
        <Inbox
          endContent={
            <ButtonGroup label="Actions">
              <IconButton id="plus" icon="plus" label="Add" onClick={noop} />
              <IconButton
                id="more"
                icon="moreHorizontal"
                label="More"
                onClick={noop}
              />
            </ButtonGroup>
          }
          searchEndContent={
            <>
              <IconButton
                id="filter"
                icon="funnel"
                label="Filter"
                onClick={onFilter}
              />
              <IconButton id="grid" icon="grid" label="View" onClick={noop} />
            </>
          }
        />,
      );
      const row = findByTestID(tree.root, 'h-search-row');
      expect(
        row.findAll(node => node.props.testID === 'filter').length,
      ).toBeGreaterThan(0);
      const rows = headerLayout(true, 'large', true);
      act(() => source.scrollY.setValue(rows.large + rows.search));
      const capsule = findByTestID(tree.root, 'h-trailing-capsule');
      const order = capsule
        .findAll(
          node =>
            ['h-bar-search', 'filter-bar', 'grid-bar', 'plus', 'more'].includes(
              node.props.testID as string,
            ) && typeof node.type !== 'string',
        )
        .map(node => node.props.testID as string)
        .filter((id, index, all) => all.indexOf(id) === index);
      expect(order).toEqual([
        'h-bar-search',
        'filter-bar',
        'grid-bar',
        'plus',
        'more',
      ]);
      press(findByTestID(tree.root, 'filter-bar'));
      expect(onFilter).toHaveBeenCalledTimes(1);
    });
  });

  it('iOS standard: a words button keeps its own glass; the joining buttons form their own capsule leading of it', () => {
    withOS('ios', () => {
      const {tree, source} = render(
        <Inbox
          endContent={<Button id="edit" label="Edit" onClick={noop} />}
          searchEndContent={
            <IconButton
              id="filter"
              icon="funnel"
              label="Filter"
              onClick={noop}
            />
          }
        />,
      );
      const glass = () =>
        tree.root.findAll(
          node =>
            node.type === GlassSurface &&
            node.props.testID === 'h-trailing-capsule',
        )[0]!;
      const capsule = findByTestID(tree.root, 'h-trailing-capsule');
      // The capsule of joining buttons alone is laid out but dematerialized at rest.
      expect(glass().props.isMaterialized).toBe(false);
      expect(capsule.findAll(node => node.props.testID === 'edit').length).toBe(
        0,
      );
      const rows = headerLayout(true, 'large', true);
      act(() => source.scrollY.setValue(rows.large + rows.search));
      const after = findByTestID(tree.root, 'h-trailing-capsule');
      expect(glass().props.isMaterialized).toBe(true);
      expect(
        after.findAll(node => node.props.testID === 'h-bar-search').length,
      ).toBeGreaterThan(0);
      expect(after.findAll(node => node.props.testID === 'edit').length).toBe(
        0,
      );
      expect(findByTestID(tree.root, 'edit')).toBeDefined();
    });
  });

  it('iOS standard: an endContent icon button removed while collapsed dematerializes out of the shared capsule (drawn where it was, out of the tree)', () => {
    withOS('ios', () => {
      let setShowMore: (value: boolean) => void = noop;
      function Host(): React.JSX.Element {
        const [showMore, set] = React.useState(true);
        setShowMore = set;
        return (
          <Inbox
            endContent={
              <>
                <IconButton id="plus" icon="plus" label="Add" onClick={noop} />
                {showMore ? (
                  <IconButton
                    id="more"
                    icon="moreHorizontal"
                    label="More"
                    onClick={noop}
                  />
                ) : null}
              </>
            }
          />
        );
      }
      const {tree, source} = render(<Host />);
      const rows = headerLayout(true, 'large', true);
      act(() => source.scrollY.setValue(rows.large + rows.search));
      act(() => setShowMore(false));
      const leaving = findByTestID(tree.root, 'more-leaving');
      expect(isHidden(leaving)).toBe(true);
      expect(queryByTestID(tree.root, 'more')).toBeNull();
      // Removed while at rest: gone at once (a fresh header).
      const rest = render(<Host />);
      act(() => setShowMore(false));
      expect(queryByTestID(rest.tree.root, 'more-leaving')).toBeNull();
      expect(queryByTestID(rest.tree.root, 'more')).toBeNull();
    });
  });

  it('onCollapsedChange fires at the crossings only (never on mount): search row middle; 80 % of a large title; never for inline', () => {
    withOS('ios', () => {
      const onCollapsedChange = jest.fn();
      const {source} = render(<Inbox onCollapsedChange={onCollapsedChange} />);
      expect(onCollapsedChange).not.toHaveBeenCalled();
      const rows = headerLayout(true, 'large', true);
      act(() => source.scrollY.setValue(rows.large + rows.search / 2 - 1));
      expect(onCollapsedChange).not.toHaveBeenCalled();
      act(() => source.scrollY.setValue(rows.large + rows.search / 2));
      expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
      act(() => source.scrollY.setValue(rows.large + rows.search));
      expect(onCollapsedChange).toHaveBeenCalledTimes(1);
      act(() => source.scrollY.setValue(0));
      expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
      expect(onCollapsedChange).toHaveBeenCalledTimes(2);

      const large = jest.fn();
      const second = render(
        <AppHeader
          id="l"
          title="Inbox"
          titleDisplayMode="large"
          onCollapsedChange={large}
        />,
      );
      const plain = headerLayout(true, 'large', false);
      act(() => second.source.scrollY.setValue(plain.large * 0.8 - 1));
      expect(large).not.toHaveBeenCalled();
      act(() => second.source.scrollY.setValue(plain.large * 0.8));
      expect(large).toHaveBeenLastCalledWith(true);

      const inline = jest.fn();
      const third = render(
        <AppHeader id="i" title="Inbox" onCollapsedChange={inline} />,
      );
      act(() => third.source.scrollY.setValue(400));
      expect(inline).not.toHaveBeenCalled();
    });
  });

  it('a header written with the deprecated props keeps its capsule-to-circle collapse and its own bar circle', () => {
    withOS('ios', () => {
      const {tree} = render(
        <AppHeader
          id="h"
          title="Inbox"
          variant="large"
          search={{placeholder: 'Search', onPress: noop}}
          trailing={[
            {id: 'compose', icon: 'compose', label: 'New', onClick: noop},
          ]}
        />,
      );
      expect(
        tree.root.findByType(SearchBarView).props.collapseProgress,
      ).toBeDefined();
      expect(findByTestID(tree.root, 'h-bar-search-glass')).toBeDefined();
      expect(queryByTestID(tree.root, 'h-trailing-capsule')).toBeNull();
    });
  });

  it('Android standard: a 72 dp search row, the field faded by 60 % of it, the band whole until then, and the joining buttons as plain icon buttons before endContent', () => {
    withOS('android', () => {
      const {tree, source} = render(
        <Inbox
          searchEndContent={
            <IconButton
              id="filter"
              icon="funnel"
              label="Filter"
              onClick={noop}
            />
          }
        />,
      );
      const row = findByTestID(tree.root, 'h-search-row');
      const height = StyleSheet.flatten(row.props.style).height as number;
      expect(height).toBeGreaterThanOrEqual(72);
      const large = 88;
      expect(m3BandLift(0, large, height)).toBe(0);
      expect(m3BandLift(large + 0.6 * height, large, height)).toBe(large);
      expect(m3BandLift(large + height, large, height)).toBeCloseTo(
        large + height,
        5,
      );
      const rows = headerLayout(false, 'large', true, {search: height}, true);
      act(() => source.scrollY.setValue(rows.large + rows.search / 2));
      const search = findByTestID(tree.root, 'h-bar-search');
      expect(isHidden(search)).toBe(false);
      expect(findByTestID(tree.root, 'filter-bar')).toBeDefined();
      // No capsule on Android.
      expect(queryByTestID(tree.root, 'h-trailing-capsule')).toBeNull();
    });
  });

  it('Material 3 fills: the scrolled bar is a step off the page and the field a step above it, in a theme whose muted is its page', () => {
    for (const mode of ['light', 'dark'] as const) {
      const page = mode === 'light' ? '#ffffff' : '#1b1b1b';
      const fills = m3BarFills({page, muted: page, fieldTheme: page, mode});
      expect(lightnessStep(fills.scrolled, page)).toBeGreaterThan(3);
      expect(lightnessStep(fills.field, page)).toBeGreaterThan(
        lightnessStep(fills.scrolled, page) + 3,
      );
    }
    // A muted fill a whole step off the page is the theme's own.
    const muted = steppedOff('#ffffff', 1, 'light');
    expect(
      m3BarFills({page: '#ffffff', muted, fieldTheme: muted, mode: 'light'})
        .scrolled,
    ).toBe(muted);
  });

  it('timed parts: UIKit materialize on iOS, Material fade on Android, a crossfade under Reduce Motion', () => {
    expect(timedDuration(true, false)).toBe(TIMED_MS.ios);
    expect(timedDuration(false, false)).toBe(TIMED_MS.android);
    expect(timedDuration(true, true)).toBe(TIMED_MS.crossfade);
  });

  it('floating collapsed row: search, the controls, then the top row; 48 pt slots from the trailing edge, a words button its width plus 4', () => {
    const row = floatingCollapsedRow(
      ['search', 'filter', 'grid', 'compose'],
      {},
      8,
    );
    expect(row.fromTrailing.compose).toBe(8 + 22);
    expect(row.fromTrailing.grid).toBe(8 + 48 + 22);
    expect(row.fromTrailing.search).toBe(8 + 3 * 48 + 22);
    const words = floatingCollapsedRow(
      ['search', 'filter', 'words:edit'],
      {'words:edit': 66},
      8,
    );
    expect(words.fromTrailing['words:edit']).toBe(8 + 33);
    expect(words.fromTrailing.filter).toBe(8 + 66 + 4 + 22);
  });

  it('floating: endContent stays in its top-row slot at every offset; the field rises and fades by 30 %; the Search button materializes at 30 %; the glyphs merge at 98 %', () => {
    withOS('ios', () => {
      const onCollapsedChange = jest.fn();
      const {tree, source} = render(
        <AppHeader
          id="h"
          variant="floating"
          title="Library"
          endContent={
            <IconButton
              id="compose"
              icon="compose"
              label="New"
              onClick={noop}
            />
          }
          searchEndContent={
            <>
              <IconButton
                id="filter"
                icon="funnel"
                label="Filter"
                onClick={noop}
              />
              <IconButton id="grid" icon="grid" label="View" onClick={noop} />
            </>
          }
          search={<SearchInput label="Search" value="" onChange={noop} />}
          onCollapsedChange={onCollapsedChange}
        />,
      );
      const slot = () => {
        const press = findByTestID(tree.root, 'compose');
        let node: ReactTestInstance | null = press;
        while (
          node !== null &&
          !(
            StyleSheet.flatten(node.props.style)?.transform !== undefined &&
            node.props.pointerEvents !== undefined
          )
        )
          node = node.parent;
        const transform = (StyleSheet.flatten(node!.props.style).transform ??
          []) as Array<Record<string, unknown>>;
        return transform.map(part =>
          Object.fromEntries(
            Object.entries(part).map(([k, v]) => [k, value(v)]),
          ),
        );
      };
      const rest = slot();
      // At rest the field is the row's, the Search button is not in the tree.
      expect(isHidden(findByTestID(tree.root, 'h-search-button'))).toBe(true);
      act(() => source.scrollY.setValue(100 * 0.3));
      expect(isHidden(findByTestID(tree.root, 'h-search-button'))).toBe(false);
      expect(isHidden(findByTestID(tree.root, 'h-search-field-slot'))).toBe(
        true,
      );
      expect(onCollapsedChange).not.toHaveBeenCalled();
      act(() => source.scrollY.setValue(50));
      expect(onCollapsedChange).toHaveBeenLastCalledWith(true);
      act(() => source.scrollY.setValue(100));
      expect(slot()).toEqual(rest);
      // Merged: one capsule spanning search, filter, grid and compose (4 slots: 4 × 44 + 3 × 4).
      const capsule = findByTestID(tree.root, 'h-merged-capsule');
      expect(StyleSheet.flatten(capsule.props.style).width).toBe(
        4 * 44 + 3 * 4,
      );
    });
  });

  it('floating: the deprecated props keep the old collapse (no merged capsule, the top row moves into the collapsed row)', () => {
    withOS('ios', () => {
      const {tree} = render(
        <AppHeader
          id="h"
          variant="floating"
          title="Library"
          trailing={[
            {id: 'compose', icon: 'compose', label: 'New', onClick: noop},
          ]}
          controls={[
            {id: 'filter', icon: 'funnel', label: 'Filter', onClick: noop},
          ]}
          search={{placeholder: 'Search', onPress: noop}}
        />,
      );
      expect(queryByTestID(tree.root, 'h-merged-capsule')).toBeNull();
    });
  });
});
