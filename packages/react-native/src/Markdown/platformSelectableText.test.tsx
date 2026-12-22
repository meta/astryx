// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Selectable text, the platform package's JavaScript side (src/selectableText): the document model (offsets, block
 * ranges, the wire JSON), the one availability probe, the host props and events, the commands, the fallback, and the
 * library's Markdown composing its prose into one view per run of prose blocks. The native views are not run here.
 */
import React from 'react';
import {Image, Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {AstryxProvider, Markdown} from '../index';
import {IMAGE_ALTS, IMAGE_HEAVY_SOURCE} from '../../test/markdownImages';
import {textContent} from '../../test/tree';
import {
  isNativeSelectableTextViewAvailable,
  NativeSelectableTextView,
} from '../../platform/src/index';
import type {
  NativeSelectableTextViewHandle,
  SelectableTextBlock,
} from '../../platform/src/index';
import {
  SELECTABLE_TEXT_COMPONENT_NAME,
  setSelectableTextHostsForTesting,
} from '../../platform/src/testing/index';
import {
  blockAt,
  blockRanges,
  describeSelection,
  documentText,
  rangeOfBlocks,
} from '../../platform/src/selectableText/content';
import {
  selectableTextContent,
  selectableTextVersion,
} from '../../platform/src/selectableText/SelectableTextView';
import {LinkContext} from '../internal/link';
import {
  AstryxPerformance,
  resetPerformanceMarks,
} from '../platform/performance/marks';

const BLOCKS: SelectableTextBlock[] = [
  {
    role: 'heading',
    level: 1,
    runs: [{text: 'Title', fontSize: 28, fontWeight: '700'}],
  },
  {
    role: 'paragraph',
    runs: [
      {text: 'Hello '},
      {text: 'world', fontStyle: 'italic', href: 'https://example.com'},
    ],
  },
  {
    role: 'listItem',
    runs: [{text: '• ', isMarker: true}, {text: 'One'}],
    indent: 0,
  },
];

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxProvider mode="light">{node}</AstryxProvider>,
      {createNodeMock: () => ({})},
    );
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  setSelectableTextHostsForTesting(null);
});

const register = (isRegistered: boolean) => {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(
      name => isRegistered && name === SELECTABLE_TEXT_COMPONENT_NAME,
    );
  setSelectableTextHostsForTesting(null);
};
/** The words under a test instance (its string children, recursively). */
const textOf = (node: renderer.ReactTestInstance): string =>
  node.children
    .map(child => (typeof child === 'string' ? child : textOf(child)))
    .join('');
const hosts = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => String(node.type) === SELECTABLE_TEXT_COMPONENT_NAME,
  );

describe('selectable text: the document model', () => {
  it('joins blocks with "\\n" and gives each block its range', () => {
    expect(documentText(BLOCKS)).toBe('Title\nHello world\n• One');
    expect(blockRanges(BLOCKS)).toEqual([
      {start: 0, end: 5},
      {start: 6, end: 17},
      {start: 18, end: 23},
    ]);
    expect(blockAt(BLOCKS, 0)).toBe(0);
    expect(blockAt(BLOCKS, 5)).toBe(0);
    expect(blockAt(BLOCKS, 6)).toBe(1);
    expect(blockAt(BLOCKS, 99)).toBe(2);
    expect(blockAt([], 0)).toBe(-1);
    expect(rangeOfBlocks(BLOCKS, 1, 2)).toEqual({start: 6, end: 23});
    expect(rangeOfBlocks(BLOCKS, 2, 1)).toBeNull();
  });

  it('describes a selection across blocks: block-relative ranges and the copied text', () => {
    expect(describeSelection(BLOCKS, 3, 10)).toEqual({
      start: 3,
      end: 10,
      blocks: [
        {index: 0, start: 3, end: 5},
        {index: 1, start: 0, end: 4},
      ],
      text: 'le\nHell',
    });
    // Reversed, out of range and empty selections are ordered, clamped and empty.
    expect(describeSelection(BLOCKS, 30, 18)).toMatchObject({
      start: 18,
      end: 23,
      blocks: [{index: 2, start: 0, end: 5}],
      text: '• One',
    });
    expect(describeSelection(BLOCKS, 4, 4)).toEqual({
      start: 4,
      end: 4,
      blocks: [],
      text: '',
    });
    // The separator alone touches no block.
    expect(describeSelection(BLOCKS, 5, 6).blocks).toEqual([]);
  });

  it('counts UTF-16 code units like the platforms do', () => {
    const emoji: SelectableTextBlock[] = [
      {runs: [{text: 'a😀b'}]},
      {runs: [{text: 'c'}]},
    ];
    expect(documentText(emoji).length).toBe(6);
    expect(describeSelection(emoji, 1, 6)).toMatchObject({
      text: '😀b\nc',
      blocks: [
        {index: 0, start: 1, end: 4},
        {index: 1, start: 0, end: 1},
      ],
    });
  });

  it('serialises the wire JSON with numbers for colours and only the fields that are set', () => {
    const json = JSON.parse(
      selectableTextContent([
        {
          runs: [
            {text: 'x', color: '#ff0000', textDecorationLine: 'none', href: ''},
          ],
          spacingAfter: 8,
          textAlign: 'auto',
        },
      ]),
    );
    expect(json.version).toBe(1);
    expect(json.blocks[0]).toEqual({
      role: 'paragraph',
      spacingAfter: 8,
      runs: [{text: 'x', color: expect.any(Number)}],
    });
  });
});

describe('NativeSelectableTextView', () => {
  it('is available only when this binary registers the view', () => {
    register(false);
    expect(isNativeSelectableTextViewAvailable()).toBe(false);
    register(true);
    expect(isNativeSelectableTextViewAvailable()).toBe(true);
  });

  it('renders the host with the document and maps its events to one-object callbacks', () => {
    register(true);
    const onSelectionChange = jest.fn();
    const onLinkPress = jest.fn();
    const tree = mount(
      <NativeSelectableTextView
        blocks={BLOCKS}
        onSelectionChange={onSelectionChange}
        onLinkPress={onLinkPress}
        selectionColor="#00f"
      />,
    );
    const [host] = hosts(tree);
    expect(host!.props).toMatchObject({
      isSelectable: true,
      colorScheme: 'system',
      allowFontScaling: true,
      maxFontSizeMultiplier: 0,
      selectionColor: '#00f',
    });
    expect(JSON.parse(host!.props.content).blocks).toHaveLength(3);
    act(() =>
      host!.props.onSelectableTextSelectionChange({
        nativeEvent: {start: 7, end: 20},
      }),
    );
    expect(onSelectionChange).toHaveBeenCalledWith({
      start: 7,
      end: 20,
      blocks: [
        {index: 1, start: 1, end: 11},
        {index: 2, start: 0, end: 2},
      ],
      text: 'ello world\n• ',
    });
    act(() =>
      host!.props.onSelectableTextLinkPress({
        nativeEvent: {href: 'https://example.com', blockIndex: 1},
      }),
    );
    expect(onLinkPress).toHaveBeenCalledWith({
      href: 'https://example.com',
      blockIndex: 1,
    });
  });

  it('takes the height the native view reports, unless the style sets one', () => {
    register(true);
    const tree = mount(<NativeSelectableTextView blocks={BLOCKS} />);
    act(() =>
      hosts(tree)[0]!.props.onSelectableTextContentSizeChange({
        nativeEvent: {width: 320, height: 99.2},
      }),
    );
    expect(hosts(tree)[0]!.props.style).toEqual([undefined, {height: 100}]);
    const fixed = mount(
      <NativeSelectableTextView blocks={BLOCKS} style={{height: 40}} />,
    );
    act(() =>
      hosts(fixed)[0]!.props.onSelectableTextContentSizeChange({
        nativeEvent: {width: 320, height: 99},
      }),
    );
    expect(hosts(fixed)[0]!.props.style).toEqual([{height: 40}, null]);
  });

  it('holds an estimated height until the native view reports its own', () => {
    register(true);
    const tree = mount(
      <NativeSelectableTextView blocks={BLOCKS} estimatedHeight={80.4} />,
    );
    expect(hosts(tree)[0]!.props.style).toEqual([undefined, {height: 81}]);
    act(() =>
      hosts(tree)[0]!.props.onSelectableTextContentSizeChange({
        nativeEvent: {width: 320, height: 64},
      }),
    );
    expect(hosts(tree)[0]!.props.style).toEqual([undefined, {height: 64}]);
  });

  it('selects ranges and whole blocks through the setSelection command', () => {
    const setSelection = jest.fn();
    jest
      .spyOn(UIManager, 'hasViewManagerConfig')
      .mockImplementation(name => name === SELECTABLE_TEXT_COMPONENT_NAME);
    setSelectableTextHostsForTesting({Commands: {setSelection}}, true);
    const ref = React.createRef<NativeSelectableTextViewHandle>();
    mount(<NativeSelectableTextView ref={ref} blocks={BLOCKS} />);
    act(() => ref.current!.setSelection({start: 2.7, end: 9}));
    act(() => ref.current!.selectBlocks({first: 1, last: 2}));
    act(() => ref.current!.selectBlocks({first: 9}));
    act(() => ref.current!.clearSelection());
    expect(setSelection.mock.calls.map(call => call.slice(1))).toEqual([
      [2, 9],
      [6, 23],
      [0, 0],
    ]);
  });

  it('reports the binary revision: the view manager constant, else this JavaScript revision, else null', () => {
    register(false);
    expect(isNativeSelectableTextViewAvailable()).toBe(false);
    expect(selectableTextVersion()).toBeNull();
    register(true);
    expect(selectableTextVersion()).toBe(1);
    jest
      .spyOn(UIManager, 'getViewManagerConfig')
      .mockImplementation(name =>
        name === SELECTABLE_TEXT_COMPONENT_NAME
          ? ({Constants: {version: 2}} as never)
          : (null as never),
      );
    expect(selectableTextVersion()).toBe(2);
  });

  it('without the native view reports no-native-view once and draws the fallback prop when given', () => {
    register(false);
    const onError = jest.fn();
    const tree = mount(
      <NativeSelectableTextView
        blocks={BLOCKS}
        onError={onError}
        fallback={<Text testID="mine">plain</Text>}
      />,
    );
    act(() =>
      tree.update(
        <AstryxProvider mode="light">
          <NativeSelectableTextView
            blocks={[...BLOCKS]}
            onError={onError}
            fallback={<Text testID="mine">plain</Text>}
          />
        </AstryxProvider>,
      ),
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith({
      reason: 'no-native-view',
      message: expect.any(String),
    });
    expect(
      tree.root.findAll(
        node => node.props.testID === 'mine' && node.type === Text,
      ),
    ).toHaveLength(1);
    expect(
      tree.root.findAll(
        node => node.type === Text && node.props.selectable === true,
      ),
    ).toHaveLength(0);
  });

  it('with the native view reports no error', () => {
    register(true);
    const onError = jest.fn();
    mount(<NativeSelectableTextView blocks={BLOCKS} onError={onError} />);
    expect(onError).not.toHaveBeenCalled();
  });

  it('without the native view draws a selectable Text per block, links pressable', () => {
    register(false);
    const onLinkPress = jest.fn();
    const tree = mount(
      <NativeSelectableTextView blocks={BLOCKS} onLinkPress={onLinkPress} />,
    );
    expect(hosts(tree)).toHaveLength(0);
    const blocks = tree.root.findAll(
      node => node.type === Text && node.props.selectable === true,
    );
    expect(blocks).toHaveLength(3);
    expect(blocks[0]!.props.accessibilityRole).toBe('header');
    const link = tree.root.find(
      node => node.type === Text && node.props.accessibilityRole === 'link',
    );
    act(() => link.props.onPress());
    expect(onLinkPress).toHaveBeenCalledWith({
      href: 'https://example.com',
      blockIndex: 1,
    });
  });
});

describe('Markdown isSelectable through the platform view', () => {
  const SOURCE =
    '# Notes\n\nFirst **bold** [link](https://example.com).\n\n- one\n- two\n\n```\ncode\n```\n\nAfter the code.';

  it('composes each run of prose blocks into one native view; code ends a run', () => {
    register(true);
    const tree = mount(<Markdown isSelectable>{SOURCE}</Markdown>);
    const views = hosts(tree);
    expect(views).toHaveLength(2);
    const first = JSON.parse(views[0]!.props.content);
    expect(first.blocks.map((block: {role: string}) => block.role)).toEqual([
      'heading',
      'paragraph',
      'listItem',
      'listItem',
    ]);
    const text = first.blocks
      .map((block: {runs: Array<{text: string}>}) =>
        block.runs.map(run => run.text).join(''),
      )
      .join('\n');
    expect(text).toBe('Notes\nFirst bold link.\n• one\n• two');
    // The link run carries its href; the bullet is a marker with no words for a screen reader.
    expect(
      first.blocks[1].runs.find(
        (run: {href?: string}) => run.href !== undefined,
      ),
    ).toMatchObject({text: 'link', href: 'https://example.com'});
    expect(first.blocks[2]).toMatchObject({accessibilityLabel: 'one'});
    expect(first.blocks[2].runs[0]).toMatchObject({text: '• ', isMarker: true});
    expect(first.blocks[0].spacingAfter).toBeGreaterThan(0);
    expect(JSON.parse(views[1]!.props.content).blocks).toHaveLength(1);
  });

  it("images='alt' through the platform view: every image node is alt words in its run or in place; no Image, no request", () => {
    register(true);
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
      const tree = mount(
        <Markdown isSelectable images="alt">
          {IMAGE_HEAVY_SOURCE}
        </Markdown>,
      );
      expect(tree.root.findAllByType(Image)).toHaveLength(0);
      // Inline images are alt words inside the native runs; block images (they end a run) are plain Text in place.
      const runsText = hosts(tree)
        .map(view =>
          JSON.parse(view.props.content)
            .blocks.map((block: {runs: Array<{text: string}>}) =>
              block.runs.map(run => run.text).join(''),
            )
            .join('\n'),
        )
        .join('\n');
      for (const alt of ['inline image', 'reference image', 'relative image']) {
        expect(runsText).toContain(alt);
      }
      const words =
        runsText +
        tree.root
          .findAll(node => String(node.type) === 'Text')
          .map(node => textContent(node))
          .join('\n');
      for (const alt of IMAGE_ALTS) {
        expect(words).toContain(alt);
      }
      expect(getSize).not.toHaveBeenCalled();
      expect(prefetch).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      getSize.mockRestore();
      prefetch.mockRestore();
      fetchSpy.mockRestore();
    }
  });

  it('a blockquote keeps its frame with its own run inside; a nested list item is indented past its parent', () => {
    register(true);
    const tree = mount(
      <Markdown isSelectable>
        {'> Quoted **words**\n>\n> more\n\n- one\n  - inner\n- two'}
      </Markdown>,
    );
    const views = hosts(tree).map(view => JSON.parse(view.props.content));
    expect(views).toHaveLength(2);
    expect(
      views[0].blocks.map((block: {runs: Array<{text: string}>}) =>
        block.runs.map(run => run.text).join(''),
      ),
    ).toEqual(['Quoted words', 'more']);
    const list = views[1].blocks;
    expect(list.map((block: {level: number}) => block.level)).toEqual([
      0, 1, 0,
    ]);
    expect(list[1].indent).toBeGreaterThan(list[0].indent);
    expect(list[1].runs[0]).toMatchObject({text: '\u25E6 ', isMarker: true});
  });

  it('a link run opens through the library link handler and onLinkClick', () => {
    register(true);
    const onLinkClick = jest.fn();
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        <Markdown isSelectable onLinkClick={onLinkClick}>
          {'See [docs](https://example.com/docs) now.'}
        </Markdown>
      </LinkContext.Provider>,
    );
    act(() =>
      hosts(tree)[0]!.props.onSelectableTextLinkPress({
        nativeEvent: {href: 'https://example.com/docs', blockIndex: 0},
      }),
    );
    expect(onLinkClick).toHaveBeenCalledWith('https://example.com/docs');
    expect(openURL).toHaveBeenCalledWith('https://example.com/docs');
    // A link the native side reports that the document never accepted opens nothing.
    act(() =>
      hosts(tree)[0]!.props.onSelectableTextLinkPress({
        nativeEvent: {href: 'vbscript:msgbox', blockIndex: 0},
      }),
    );
    expect(onLinkClick).toHaveBeenCalledTimes(1);
  });

  it('while streaming, the last prose run keeps a Text per block and earlier runs stay unchanged', () => {
    register(true);
    const start = '# Title\n\nFirst.\n\n```\ncode\n```\n\nGrowing';
    const tree = mount(
      <Markdown isSelectable isStreaming>
        {start}
      </Markdown>,
    );
    const before = hosts(tree).map(view => view.props.content);
    expect(before).toHaveLength(1);
    expect(
      tree.root
        .findAll(node => node.type === Text && node.props.selectable === true)
        .some(node => textOf(node).includes('Growing')),
    ).toBe(true);
    act(() =>
      tree.update(
        <AstryxProvider mode="light">
          <Markdown isSelectable isStreaming>
            {start + ' text'}
          </Markdown>
        </AstryxProvider>,
      ),
    );
    expect(hosts(tree).map(view => view.props.content)).toEqual(before);
    act(() =>
      tree.update(
        <AstryxProvider mode="light">
          <Markdown isSelectable>{start + ' text'}</Markdown>
        </AstryxProvider>,
      ),
    );
    expect(hosts(tree)).toHaveLength(2);
  });

  it('a settling run holds the height it measured as Text until the native view reports', () => {
    register(true);
    const source = '# Title\n\nFirst.\n\n```\ncode\n```\n\nGrowing text';
    const tree = mount(
      <Markdown isSelectable isStreaming>
        {source}
      </Markdown>,
    );
    const streaming = tree.root.find(
      node =>
        typeof node.props.onLayout === 'function' &&
        node.findAll(
          child => child.type === Text && textOf(child).includes('Growing'),
        ).length > 0,
    );
    act(() =>
      streaming.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 119.5}},
      }),
    );
    act(() =>
      tree.update(
        <AstryxProvider mode="light">
          <Markdown isSelectable>{source}</Markdown>
        </AstryxProvider>,
      ),
    );
    const settled = hosts(tree)[1]!;
    expect(JSON.parse(settled.props.content).blocks[0].runs[0].text).toBe(
      'Growing text',
    );
    expect(settled.props.style).toEqual([undefined, {height: 120}]);
    // The earlier run never streamed: no estimate, its height comes from the native report alone.
    expect(hosts(tree)[0]!.props.style).toEqual([undefined, null]);
  });

  it('keeps a selectable Text per block without the native view', () => {
    register(false);
    const tree = mount(<Markdown isSelectable>{SOURCE}</Markdown>);
    expect(hosts(tree)).toHaveLength(0);
    expect(
      tree.root.findAll(
        node => node.type === Text && node.props.selectable === true,
      ).length,
    ).toBeGreaterThan(2);
  });
});

describe('Markdown isSelectable performance mark', () => {
  const globals = globalThis as {performance?: unknown};
  const originalPerformance = globals.performance;
  let clock = 1000;
  beforeEach(() => {
    resetPerformanceMarks();
    clock = 1000;
    globals.performance = {
      now: () => clock,
      mark: () => undefined,
      measure: () => undefined,
    };
  });
  afterEach(() => {
    resetPerformanceMarks();
    globals.performance = originalPerformance;
  });

  it('measures a selectable run from its first render to its first layout at a height (astryx.text.selectable-layout)', () => {
    register(true);
    AstryxPerformance.start();
    const tree = mount(
      <Markdown isSelectable>{'# Title\n\nHello **world**\n\n- one'}</Markdown>,
    );
    const [host] = hosts(tree);
    const content = JSON.parse(host!.props.content) as {
      blocks: Array<{runs: Array<{text: string}>}>;
    };
    const chars = content.blocks.reduce(
      (sum, block) =>
        sum + block.runs.reduce((inner, run) => inner + run.text.length, 0),
      0,
    );
    expect(chars).toBe('Title'.length + 'Hello world'.length + '• one'.length);
    const marks = AstryxPerformance.getEntries().filter(
      entry => entry.entryType === 'mark',
    );
    expect(marks.map(mark => [mark.name, mark.detail])).toEqual([
      [
        'astryx.text.selectable-layout',
        {component: 'Markdown', blocks: 3, chars, phase: 'start'},
      ],
    ]);
    // The first layout is the view before its height report (0 tall): not the end.
    clock = 1010;
    act(() =>
      host!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 0}},
      }),
    );
    expect(
      AstryxPerformance.getEntries().filter(
        entry => entry.entryType === 'measure',
      ),
    ).toHaveLength(0);
    clock = 1250;
    act(() =>
      host!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 142.4}},
      }),
    );
    const measures = AstryxPerformance.getEntries().filter(
      entry => entry.entryType === 'measure',
    );
    expect(measures).toEqual([
      {
        name: 'astryx.text.selectable-layout',
        entryType: 'measure',
        startTime: 1000,
        duration: 250,
        detail: {component: 'Markdown', blocks: 3, chars, height: 142},
      },
    ]);
    // Later layouts measure nothing more, and the handler is gone.
    act(() =>
      tree.update(
        <AstryxProvider mode="light">
          <Markdown isSelectable>
            {'# Title\n\nHello **world**\n\n- one'}
          </Markdown>
        </AstryxProvider>,
      ),
    );
    expect(hosts(tree)[0]!.props.onLayout).toBeUndefined();
  });

  it('off: the run attaches no layout handler and records nothing', () => {
    register(true);
    const tree = mount(<Markdown isSelectable>{'Hello'}</Markdown>);
    expect(hosts(tree)[0]!.props.onLayout).toBeUndefined();
    expect(AstryxPerformance.getEntries()).toHaveLength(0);
  });
});
