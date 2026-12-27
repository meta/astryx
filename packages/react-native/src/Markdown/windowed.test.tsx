// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Markdown windowing (internal/groups.ts, internal/windowed.tsx): inside a screen whose scroll view feeds the chrome
 * scroll source, a long document composes only the groups near the viewport and holds the others' space; without a
 * source, with `isWindowed={false}`, or with a screen reader running, every block composes. The groups are
 * slices of the parsed block tree (no list, fence, quote or table is ever split); a group holding a selection stays
 * mounted; a height change above the viewport moves the scroll offset by the difference.
 */
import React from 'react';
import {AccessibilityInfo, Image, UIManager, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {AstryxProvider, Markdown, type MarkdownHandle} from '../index';
import {IMAGE_HEAVY_SOURCE} from '../../test/markdownImages';
import {textContent} from '../../test/tree';
import {
  ChromeScrollAnchorContext,
  ChromeScrollProvider,
  createChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {
  SELECTABLE_TEXT_COMPONENT_NAME,
  setSelectableTextHostsForTesting,
} from '../../platform/src/testing/index';
import {
  WINDOW_GROUP_TARGET_BLOCKS,
  WINDOW_GROUP_TARGET_CHARS,
  blockWeight,
  groupBlocks,
  groupOfBlock,
} from './internal/groups';
import * as groupsModule from './internal/groups';
import {
  WINDOW_DEFAULT_VIEWPORT,
  WINDOW_MOUNTS_PER_UPDATE,
  WINDOW_OVERSCAN_VIEWPORTS,
  WindowedBlocks,
  estimateGroupHeight,
  groupsInWindow,
} from './internal/windowed';
import {parseMarkdown} from './internal/parse';

jest.setTimeout(60000);

/** A deterministic long document: headings, list items and styled paragraphs (the example app's Labs generator). */
function largeDocument(count: number): string {
  let seed = 12345;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 8;
  };
  const words = [
    'alpha',
    'bravo',
    'charlie',
    'delta',
    'echo',
    'foxtrot',
    'golf',
    'hotel',
    'india',
    'juliet',
    'kilo',
    'lima',
    'layout',
    'selection',
    'paragraph',
    'document',
  ];
  const sentence = (n: number) =>
    Array.from({length: n}, (_, i) =>
      i === 0
        ? words[next() % words.length]!.replace(/^./, c => c.toUpperCase())
        : words[next() % words.length]!,
    ).join(' ') + '.';
  const blocks: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const kind = next() % 10;
    if (kind === 0) {
      blocks.push(`## ${sentence(3 + (next() % 4))}`);
    } else if (kind <= 2) {
      blocks.push(`- ${sentence(5 + (next() % 6))}`);
    } else if (kind === 3) {
      blocks.push('```\ncode line one\ncode line two\n```');
    } else {
      blocks.push(`${sentence(8 + (next() % 12))} **${sentence(4)}**`);
    }
  }
  return blocks.join('\n\n');
}

const mounted: ReactTestRenderer[] = [];
/** Every view's measured top in the scroll view's content (the preset's View mock carries `measureLayout` as a jest.fn). */
let documentTop = 0;
const viewMeasureLayout = (
  View as unknown as {prototype: {measureLayout: jest.Mock}}
).prototype.measureLayout;
const viewMeasureInWindow = (
  View as unknown as {prototype: {measureInWindow: jest.Mock}}
).prototype.measureInWindow;
beforeEach(() => {
  viewMeasureLayout.mockImplementation(
    (
      _relativeTo: unknown,
      onSuccess: (x: number, y: number, w: number, h: number) => void,
    ) => onSuccess(0, documentTop, 390, 0),
  );
  // Every view measures as the document's root at content y `documentTop`, seen through a scroll view at `windowOffset`.
  viewMeasureInWindow.mockImplementation(
    (cb: (x: number, y: number, w: number, h: number) => void) =>
      cb(0, HOST_WINDOW_Y + documentTop - windowOffset, 390, 0),
  );
});
function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxProvider mode="light">{node}</AstryxProvider>,
    );
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  viewMeasureLayout.mockReset();
  viewMeasureInWindow.mockReset();
  setSelectableTextHostsForTesting(null);
  documentTop = 0;
  windowOffset = 0;
});

/** Where the scroll view's host sits in the window (its measureInWindow y), for the offset seed. */
const HOST_WINDOW_Y = 100;
/** The scroll view every view's measureInWindow is read against: the window y of a view at content `y` is HOST_WINDOW_Y + y − offset. */
let windowOffset = 0;
const scrollHost = () => ({
  __nativeTag: 1,
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
    cb(0, HOST_WINDOW_Y, 390, 1200),
});
/** A source whose scroll view reported a viewport and a content height, scrolled to `offset`. */
function sourceAt(
  offset: number,
  viewport = WINDOW_DEFAULT_VIEWPORT,
  content = 100000,
  scrollTo: jest.Mock = jest.fn(),
): ChromeScroll {
  const source = createChromeScroll();
  source.scrollViewRef({scrollTo, getNativeScrollRef: scrollHost});
  windowOffset = offset;
  act(() => {
    source.boundsProps.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: viewport}},
    } as never);
    source.boundsProps.onContentSizeChange(390, content);
    source.scrollY.setValue(offset);
  });
  return source;
}
const scrollTo = (source: ChromeScroll, offset: number) =>
  act(() => {
    windowOffset = offset;
    source.scrollY.setValue(offset);
  });
/** Runs the window's pending frames (requestAnimationFrame is a timer under the preset; timers are fake) and settles promises. */
const settle = async () => {
  for (let round = 0; round < 12; round++) {
    await act(async () => {
      jest.runOnlyPendingTimers();
      await Promise.resolve();
    });
  }
};
/** Host nodes (the native views, not their component wrappers) whose testID starts with `prefix`. */
const hostsWithPrefix = (tree: ReactTestRenderer, prefix: string) =>
  tree.root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.testID === 'string' &&
      node.props.testID.startsWith(prefix),
  );
const layoutRoot = (tree: ReactTestRenderer, width = 390, height = 0) =>
  act(() =>
    hostsWithPrefix(tree, 'doc')
      .filter(
        node =>
          node.props.testID === 'doc' &&
          typeof node.props.onLayout === 'function',
      )[0]!
      .props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
  );
const groupViews = (tree: ReactTestRenderer) =>
  hostsWithPrefix(tree, 'doc-group-');
const placeholders = (tree: ReactTestRenderer) =>
  hostsWithPrefix(tree, 'doc-placeholder-');
const groupIndex = (view: ReactTestInstance) =>
  Number(String(view.props.testID).split('-').pop());
const layoutGroup = (view: ReactTestInstance, height: number) =>
  act(() =>
    view.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
    }),
  );
/** Host Text nodes under a tree (the paragraphs and spans of the unwindowed rendering). */
const textHosts = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => String(node.type) === 'Text').length;

const SOURCE = largeDocument(5000);
const BLOCKS = parseMarkdown(SOURCE, {});
// A smaller document for the renders that compose every block (5,000 blocks whole take Jest tens of seconds).
const WHOLE_SOURCE = largeDocument(1000);
const WHOLE_BLOCKS = parseMarkdown(WHOLE_SOURCE, {});

describe('groups from the parsed blocks', () => {
  it('cover every block once, in order, within the targets, and never split a block', () => {
    const groups = groupBlocks(BLOCKS);
    expect(groups.length).toBeGreaterThan(100);
    expect(groups[0]!.start).toBe(0);
    expect(groups[groups.length - 1]!.end).toBe(BLOCKS.length);
    for (let k = 1; k < groups.length; k++) {
      expect(groups[k]!.start).toBe(groups[k - 1]!.end);
    }
    for (const group of groups) {
      expect(group.end).toBeGreaterThan(group.start);
      // The target plus the lookahead, never more; the weight is the blocks' own.
      expect(group.end - group.start).toBeLessThanOrEqual(
        WINDOW_GROUP_TARGET_BLOCKS + 5,
      );
      let weight = 0;
      for (let i = group.start; i < group.end; i++) {
        weight += blockWeight(BLOCKS[i]!);
      }
      expect(group.weight).toBe(weight);
    }
    // Each block's group is found by binary search.
    expect(groupOfBlock(groups, 0)).toBe(0);
    expect(groupOfBlock(groups, BLOCKS.length - 1)).toBe(groups.length - 1);
    expect(groupOfBlock(groups, groups[7]!.start)).toBe(7);
    expect(groupOfBlock(groups, -1)).toBe(-1);
  });

  it('close on characters too, so a few very long blocks still make several groups', () => {
    const long = Array.from(
      {length: 12},
      (_, i) => `Paragraph ${i} ${'word '.repeat(600)}`,
    ).join('\n\n');
    const groups = groupBlocks(parseMarkdown(long, {}));
    expect(groups.length).toBeGreaterThan(2);
    for (const group of groups) {
      expect(group.weight).toBeLessThan(WINDOW_GROUP_TARGET_CHARS + 3200);
    }
  });

  it('prefer a cut where a selectable run ends anyway (a code block), within the lookahead', () => {
    const parts: string[] = [];
    for (let i = 0; i < WINDOW_GROUP_TARGET_BLOCKS + 2; i++) {
      parts.push(`Paragraph ${i}.`);
    }
    parts.push('```\ncode\n```');
    for (let i = 0; i < 10; i++) {
      parts.push(`After ${i}.`);
    }
    const blocks = parseMarkdown(parts.join('\n\n'), {});
    const groups = groupBlocks(blocks);
    // The first group runs to the code block (the cut before it costs a selection nothing).
    expect(blocks[groups[0]!.end]!.type).toBe('code');
  });

  it('one group for a short document', () => {
    expect(
      groupBlocks(parseMarkdown('# Title\n\nHello **world**\n\n- one', {})),
    ).toEqual([{start: 0, end: 3, weight: expect.any(Number)}]);
    expect(groupBlocks([])).toEqual([]);
  });
});

describe('the window arithmetic', () => {
  it('estimates a group from its lines at the body face plus the gaps, and finds the groups a window intersects', () => {
    const groups = groupBlocks(BLOCKS);
    const estimate = estimateGroupHeight(BLOCKS, groups[0]!, 390, 16, 22, 16);
    expect(estimate).toBeGreaterThan(groups[0]!.end * 22);
    const heights = [100, 100, 100, 100];
    expect(groupsInWindow(heights, 10, 0, 50)).toEqual({first: 0, last: 0});
    expect(groupsInWindow(heights, 10, 105, 215)).toEqual({first: 1, last: 1});
    expect(groupsInWindow(heights, 10, 105, 225)).toEqual({first: 1, last: 2});
    expect(groupsInWindow(heights, 10, 1000, 2000)).toBeNull();
    expect(groupsInWindow(heights, 10, -500, 5000)).toEqual({
      first: 0,
      last: 3,
    });
  });
});

describe('Markdown windows inside a screen scroll source', () => {
  it('mounts only the groups near the viewport, holds the others as placeholders, and composes everything without a source', async () => {
    const whole = mount(<Markdown id="doc">{WHOLE_SOURCE}</Markdown>);
    const wholeTexts = textHosts(whole);
    expect(wholeTexts).toBeGreaterThanOrEqual(WHOLE_BLOCKS.length);
    expect(placeholders(whole)).toHaveLength(0);
    act(() => whole.unmount());
    mounted.splice(mounted.indexOf(whole), 1);

    const source = sourceAt(0);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    const groups = groupBlocks(BLOCKS);
    const shown = groupViews(tree);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length + placeholders(tree).length).toBe(groups.length);
    // The first window: from the top, about (1 + overscan) viewports of estimated height, far fewer than the document.
    expect(shown.map(groupIndex)[0]).toBe(0);
    expect(shown.length).toBeLessThan(groups.length / 4);
    // Five times the blocks, a fraction of the hosts: the 1,000-block document composed whole has more.
    expect(textHosts(tree)).toBeLessThan(wholeTexts / 2);
    // Placeholders carry a positive height.
    for (const placeholder of placeholders(tree)) {
      expect(placeholder.props.style.height).toBeGreaterThan(0);
    }
  });

  it("images='alt' in the windowed path: no Image mounts and nothing is requested in the first window nor deep in the document", async () => {
    const getSize = jest
      .spyOn(Image, 'getSize')
      .mockImplementation(() => undefined);
    const prefetch = jest
      .spyOn(Image, 'prefetch')
      .mockImplementation(() => Promise.resolve(true));
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockImplementation(() => Promise.reject(new Error('no fetch expected')));
    try {
      const source = sourceAt(0);
      const document = Array.from({length: 40}, () => IMAGE_HEAVY_SOURCE).join(
        '\n\n---\n\n',
      );
      const tree = mount(
        <ChromeScrollProvider source={source}>
          <Markdown id="doc" images="alt">
            {document}
          </Markdown>
        </ChromeScrollProvider>,
      );
      layoutRoot(tree);
      await settle();
      expect(groupViews(tree).length).toBeGreaterThan(0);
      expect(placeholders(tree).length).toBeGreaterThan(0); // windowed indeed
      expect(tree.root.findAllByType(Image)).toHaveLength(0);
      expect(
        tree.root
          .findAll(node => String(node.type) === 'Text')
          .map(node => textContent(node))
          .join('\n'),
      ).toContain('Block image');
      groupViews(tree).forEach(view => layoutGroup(view, 1000));
      await settle();
      scrollTo(source, 30000);
      await settle();
      expect(tree.root.findAllByType(Image)).toHaveLength(0);
      expect(getSize).not.toHaveBeenCalled();
      expect(prefetch).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
      // Without `images`, the same windowed document mounts block images.
      const loading = mount(
        <ChromeScrollProvider source={sourceAt(0)}>
          <Markdown id="doc">{document}</Markdown>
        </ChromeScrollProvider>,
      );
      layoutRoot(loading);
      await settle();
      expect(loading.root.findAllByType(Image).length).toBeGreaterThan(0);
    } finally {
      getSize.mockRestore();
      prefetch.mockRestore();
      fetchSpy.mockRestore();
    }
  });

  it('mounts groups as the viewport moves down, a few per update, and unmounts those far behind keeping their measured height', async () => {
    const source = sourceAt(0);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    // Measure the first groups at 1,000 pt each (far from the estimate), then scroll deep into the document.
    const first = groupViews(tree);
    const firstIndices = first.map(groupIndex);
    first.forEach(view => layoutGroup(view, 1000));
    await settle();
    const before = groupViews(tree).map(groupIndex);
    scrollTo(source, 60000);
    await settle();
    const after = groupViews(tree).map(groupIndex);
    expect(after[0]!).toBeGreaterThan(before[before.length - 1]!);
    // The groups measured at 1,000 pt keep it as placeholders (the instances above have unmounted; go by index).
    const kept = placeholders(tree).filter(view =>
      firstIndices.includes(groupIndex(view)),
    );
    expect(kept.length).toBe(firstIndices.length);
    for (const view of kept) {
      expect(view.props.style.height).toBe(1000);
    }
  });

  it('the source reports the offset the value holds before anyone subscribes, then what the scroll events say', () => {
    const source = sourceAt(20000, 1200);
    expect(source.getViewport()).toEqual({
      offset: 20000,
      height: 1200,
      contentHeight: 100000,
    });
    const seen: number[] = [];
    const unsubscribe = source.subscribeViewport(v => seen.push(v.offset));
    scrollTo(source, 20400);
    expect(seen).toEqual([20400]);
    expect(source.getViewport().offset).toBe(20400);
    unsubscribe();
  });

  /** A document jumped deep into unvisited content: the window around 20000 with a 1200 pt viewport, nothing measured. */
  async function jumpedDeep(scrollSpy: jest.Mock) {
    const source = sourceAt(0, 1200, 100000, scrollSpy);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    scrollTo(source, 20000);
    await settle();
    const views = groupViews(tree);
    expect(views.length).toBeGreaterThan(1);
    // The first mounted group lies wholly above the viewport (the window starts two viewports above it).
    const above = views[0]!;
    const aboveIndex = groupIndex(above);
    expect(aboveIndex).toBeGreaterThan(0);
    const heightOf = (index: number) =>
      Number(
        placeholders(tree).find(view => groupIndex(view) === index)!.props.style
          .height,
      );
    const totalAbove = () =>
      Array.from({length: aboveIndex}, (_, k) => heightOf(k)).reduce(
        (sum, h) => sum + h,
        0,
      );
    return {source, tree, above, aboveIndex, totalAbove};
  }

  it('a group above the viewport that measures taller is absorbed by the placeholders above it (no scroll command); at rest they take the learned ratio with one command', async () => {
    const scrollSpy = jest.fn();
    const {tree, above, aboveIndex, totalAbove} = await jumpedDeep(scrollSpy);
    const totalAboveBefore = totalAbove();
    // Mounted above the visible rows and not yet measured, the group draws inside a box held at its row's height.
    const box = hostsWithPrefix(tree, `doc-box-${aboveIndex}`);
    expect(box).toHaveLength(1);
    expect(Number(box[0]!.props.style.height)).toBeGreaterThan(0);
    // Far taller than its estimate: the unmeasured placeholders above give the difference, the content above the
    // viewport keeps its total height, and no scroll command is sent (a fling through here carries on). The box goes
    // with the same commit.
    layoutGroup(above, 5000);
    expect(scrollSpy).not.toHaveBeenCalled();
    expect(hostsWithPrefix(tree, `doc-box-${aboveIndex}`)).toHaveLength(0);
    const totalAboveAfter = totalAbove();
    expect(totalAboveAfter).toBeLessThan(totalAboveBefore);
    // The scroll view rests: the rows above take the learned ratio (they grow back past their first estimates, the
    // measured group being three times its estimate). Staged: the content first grows by the difference at its end (a
    // slack row; nothing above moves, no command yet) …
    let heightsAtCommand = 0;
    scrollSpy.mockImplementation(() => {
      heightsAtCommand = totalAbove();
    });
    await settle();
    expect(scrollSpy).not.toHaveBeenCalled();
    const slackRow = hostsWithPrefix(tree, 'doc-slack')[0];
    expect(slackRow).toBeDefined();
    const delta = Number(slackRow!.props.style.height);
    expect(delta).toBeGreaterThan(0);
    expect(totalAbove()).toBe(totalAboveAfter);
    // … and once the root's layout confirms the new size, the growth moves above, the slack goes, and one command is
    // sent from the layout effect after that commit — the placeholders are already taller when it goes. (A first report
    // short of the growth — a group shrank in the same commit — arms the stage; the report after it releases it.)
    layoutRoot(tree, 390, 10);
    expect(scrollSpy).not.toHaveBeenCalled();
    expect(hostsWithPrefix(tree, 'doc-slack')).toHaveLength(1);
    layoutRoot(tree, 390, 20);
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    const call = scrollSpy.mock.calls[0]![0] as {y: number; animated: boolean};
    expect(call.animated).toBe(false);
    expect(call.y).toBeGreaterThan(20000);
    expect(hostsWithPrefix(tree, 'doc-slack')).toHaveLength(0);
    expect(totalAbove()).toBeGreaterThan(totalAboveBefore);
    expect(heightsAtCommand).toBe(totalAbove());
  });

  it('what the placeholders above cannot absorb moves the offset at once', async () => {
    const scrollSpy = jest.fn();
    const {above, aboveIndex, totalAbove} = await jumpedDeep(scrollSpy);
    // More growth than every placeholder above can give: they go to their minimum and the remainder scrolls, now.
    layoutGroup(above, 5000 + totalAbove() + 5000);
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    const call = scrollSpy.mock.calls[0]![0] as {y: number; animated: boolean};
    expect(call.animated).toBe(false);
    expect(call.y).toBeGreaterThan(20000);
    expect(totalAbove()).toBe(aboveIndex);
  });

  it('composes every block while the provided source has no scroll view feeding it, and windows once one joins', async () => {
    const source = createChromeScroll();
    act(() => {
      source.boundsProps.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 800}},
      } as never);
      source.boundsProps.onContentSizeChange(390, 100000);
    });
    expect(source.isFed()).toBe(false);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{WHOLE_SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    expect(placeholders(tree)).toHaveLength(0);
    expect(groupViews(tree)).toHaveLength(0);
    expect(textHosts(tree)).toBeGreaterThanOrEqual(WHOLE_BLOCKS.length);
    // A scroll view joins: the document windows.
    act(() =>
      source.scrollViewRef({
        scrollTo: jest.fn(),
        getNativeScrollRef: scrollHost,
      }),
    );
    expect(source.isFed()).toBe(true);
    await settle();
    layoutRoot(tree);
    await settle();
    expect(groupViews(tree).length).toBeGreaterThan(0);
    expect(placeholders(tree).length).toBeGreaterThan(0);
  });

  it('takes a provided source as fed on its first render (the scroll view attaches its ref in the same commit) and corrects an unfed one', () => {
    // Grouping happens only in a render that windows, so the spy tells what the first render did.
    const grouping = jest.spyOn(groupsModule, 'groupBlocks');
    const unfed = createChromeScroll();
    const whole = mount(
      <ChromeScrollProvider source={unfed}>
        <Markdown id="doc">{WHOLE_SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    // The first render grouped (the source counted as fed); the effect found no scroll view and composed the whole document.
    expect(grouping).toHaveBeenCalledTimes(1);
    expect(placeholders(whole)).toHaveLength(0);
    expect(textHosts(whole)).toBeGreaterThanOrEqual(WHOLE_BLOCKS.length);
    grouping.mockClear();
    const fed = sourceAt(0);
    const windowed = mount(
      <ChromeScrollProvider source={fed}>
        <Markdown id="doc">{SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    // Grouped once, on the first render, and still windowed after the effects (the source is fed).
    expect(grouping).toHaveBeenCalledTimes(1);
    expect(placeholders(windowed).length).toBeGreaterThan(0);
  });

  it('seeds the offset from window positions when it mounts into an already-scrolled scroll view', async () => {
    // The value's JavaScript reading says 0 (a native-driven scroll nobody listened to), the window positions say 20000.
    const source = sourceAt(0, 1200);
    windowOffset = 20000;
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    const indices = groupViews(tree).map(groupIndex);
    expect(indices[0]!).toBeGreaterThan(0);
    expect(source.getViewport().offset).toBe(20000);
    // A reader that never subscribed sees the seeded offset too, not the value's stale reading.
    const unsubscribed = createChromeScroll();
    unsubscribed.scrollViewRef({
      scrollTo: jest.fn(),
      getNativeScrollRef: scrollHost,
    });
    unsubscribed.measureOffsetFrom(
      {
        measureLayout: () => undefined,
        measureInWindow: cb => cb(0, HOST_WINDOW_Y - 300, 390, 0),
      },
      0,
    );
    expect(unsubscribed.getViewport().offset).toBe(300);
  });

  it('tells the content of a group above the viewport that the group anchors (so an inner windower does not)', async () => {
    const source = sourceAt(0, 1200);
    const groups = groupBlocks(BLOCKS);
    const seen = new Map<number, boolean>();
    function Probe({index}: {index: number}): null {
      const anchor = React.useContext(ChromeScrollAnchorContext);
      seen.set(index, anchor?.isAnchoring() ?? false);
      return null;
    }
    const tree = mount(
      <WindowedBlocks
        blocks={BLOCKS}
        groups={groups}
        source={source}
        gap={16}
        fontSize={16}
        lineHeight={22}
        contentWidth={680}
        testID="doc"
        renderGroup={start => <Probe index={groupOfBlock(groups, start)} />}
      />,
    );
    layoutRoot(tree);
    await settle();
    scrollTo(source, 20000);
    await settle();
    // Probes are read at render: re-render them by moving the viewport a little (the mounted set is unchanged).
    seen.clear();
    scrollTo(source, 20001);
    act(() =>
      tree.update(
        <WindowedBlocks
          blocks={BLOCKS}
          groups={groups}
          source={source}
          gap={16}
          fontSize={16}
          lineHeight={22}
          contentWidth={680}
          testID="doc"
          renderGroup={start => <Probe index={groupOfBlock(groups, start)} />}
        />,
      ),
    );
    const indices = [...seen.keys()].sort((a, b) => a - b);
    expect(indices.length).toBeGreaterThan(2);
    // The lowest group of the window lies wholly above the visible rows and anchors; the highest lies below and does not.
    expect(seen.get(indices[0]!)).toBe(true);
    expect(seen.get(indices[indices.length - 1]!)).toBe(false);
    // At the top of the scroll view nothing anchors.
    scrollTo(source, 0);
    await settle();
    seen.clear();
    act(() =>
      tree.update(
        <WindowedBlocks
          blocks={BLOCKS}
          groups={groups}
          source={source}
          gap={16}
          fontSize={16}
          lineHeight={22}
          contentWidth={680}
          testID="doc"
          renderGroup={start => <Probe index={groupOfBlock(groups, start)} />}
        />,
      ),
    );
    expect([...seen.values()].every(value => value === false)).toBe(true);
  });

  it('isWindowed={false} and a screen reader compose every block', async () => {
    const source = sourceAt(0);
    const off = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc" isWindowed={false}>
          {WHOLE_SOURCE}
        </Markdown>
      </ChromeScrollProvider>,
    );
    expect(placeholders(off)).toHaveLength(0);
    expect(groupViews(off)).toHaveLength(0);
    expect(textHosts(off)).toBeGreaterThanOrEqual(WHOLE_BLOCKS.length);
    act(() => off.unmount());
    mounted.splice(mounted.indexOf(off), 1);

    jest
      .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
      .mockResolvedValue(true);
    const reader = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">{WHOLE_SOURCE}</Markdown>
      </ChromeScrollProvider>,
    );
    await settle();
    expect(placeholders(reader)).toHaveLength(0);
    expect(groupViews(reader)).toHaveLength(0);
    expect(textHosts(reader)).toBeGreaterThanOrEqual(WHOLE_BLOCKS.length);
  });

  it('with the native selectable view, a group that holds a selection stays mounted when scrolled far away', async () => {
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === SELECTABLE_TEXT_COMPONENT_NAME);
    setSelectableTextHostsForTesting(null);
    const source = sourceAt(0);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc" isSelectable>
          {SOURCE}
        </Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    const views = groupViews(tree);
    const held = views[0]!;
    const heldIndex = groupIndex(held);
    // The group's first native run reports a selection.
    const host = held.findAll(
      node => String(node.type) === SELECTABLE_TEXT_COMPONENT_NAME,
    )[0]!;
    act(() =>
      host.props.onSelectableTextSelectionChange({
        nativeEvent: {start: 2, end: 12},
      }),
    );
    views.forEach(view => layoutGroup(view, 800));
    scrollTo(source, 70000);
    await settle();
    const stillMounted = groupViews(tree).map(groupIndex);
    expect(stillMounted).toContain(heldIndex);
    // Its neighbours left (far behind the window); a cleared selection releases it.
    expect(stillMounted).not.toContain(heldIndex + 1);
    act(() =>
      host.props.onSelectableTextSelectionChange({
        nativeEvent: {start: 0, end: 0},
      }),
    );
    scrollTo(source, 70100);
    await settle();
    expect(groupViews(tree).map(groupIndex)).not.toContain(heldIndex);
  });

  it('scrollToBlock mounts the block’s group first, then scrolls to its measured frame', async () => {
    const scrollSpy = jest.fn();
    const source = sourceAt(0, WINDOW_DEFAULT_VIEWPORT, 100000, scrollSpy);
    const handle = React.createRef<MarkdownHandle>();
    documentTop = 120;
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown ref={handle} id="doc">
          {SOURCE}
        </Markdown>
      </ChromeScrollProvider>,
    );
    layoutRoot(tree);
    await settle();
    const groups = groupBlocks(BLOCKS);
    const target = groups[groups.length - 3]!.start + 2; // a block deep in the document, far outside the window
    const targetGroup = groupOfBlock(groups, target);
    expect(groupViews(tree).map(groupIndex)).not.toContain(targetGroup);
    act(() => handle.current!.scrollToBlock(target, {animated: false}));
    await settle();
    // The group mounted on request; its layout report releases the jump.
    const view = groupViews(tree).find(
      node => groupIndex(node) === targetGroup,
    );
    expect(view).toBeDefined();
    expect(scrollSpy).not.toHaveBeenCalled();
    layoutGroup(view!, 900);
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    const call = scrollSpy.mock.calls[0]![0] as {y: number; animated: boolean};
    // The View mock measures every view at `documentTop` in the content.
    expect(call).toEqual({x: 0, y: documentTop, animated: false});
    // Past the last block: the last block (a jump to the end needs no block count); negative: nothing.
    act(() =>
      handle.current!.scrollToBlock(BLOCKS.length + 5, {animated: false}),
    );
    await settle();
    const last = groupViews(tree).find(
      node => groupIndex(node) === groups.length - 1,
    );
    expect(last).toBeDefined();
    layoutGroup(last!, 700);
    expect(scrollSpy).toHaveBeenCalledTimes(2);
    act(() => handle.current!.scrollToBlock(-1));
    expect(scrollSpy).toHaveBeenCalledTimes(2);
    const bare = React.createRef<MarkdownHandle>();
    mount(
      <Markdown ref={bare} id="plain">
        {'# Title\n\nHello'}
      </Markdown>,
    );
    expect(() => bare.current!.scrollToBlock(1)).not.toThrow();
  });

  it('a short document inside a source composes whole (one group), and the budget constant bounds a single update', () => {
    const source = sourceAt(0);
    const tree = mount(
      <ChromeScrollProvider source={source}>
        <Markdown id="doc">
          {'# Title\n\nHello **world**\n\n- one\n- two'}
        </Markdown>
      </ChromeScrollProvider>,
    );
    expect(placeholders(tree)).toHaveLength(0);
    expect(groupViews(tree)).toHaveLength(0);
    expect(
      hostsWithPrefix(tree, 'doc').filter(node => node.props.testID === 'doc'),
    ).toHaveLength(1);
    expect(WINDOW_MOUNTS_PER_UPDATE).toBeGreaterThan(0);
    expect(WINDOW_OVERSCAN_VIEWPORTS).toBeGreaterThan(0);
  });
});
