// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CodeBlock. These tests check what the view tree sets (rows, spans, colours, header, scrolling, which line chunks
 * mount), not what VoiceOver or TalkBack read, what a device draws or how fast.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {createRecordingPlatform} from '../../test/capabilities';
import {
  ChromeScrollAnchorContext,
  ChromeScrollProvider,
  createChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {Markdown} from '../Markdown/Markdown';
import {syntaxThemes} from '../theme/generated/syntaxPresets';
import {I18nManager, View} from 'react-native';
import {
  GestureOwnerViewProvider,
  type GestureOwns,
  type OwnerViewProps,
} from '../platform/gestureOwnerView';
import {useSyntaxColors} from '../theme/SyntaxTheme';
import type {SyntaxColors} from '../theme/syntaxTypes';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CodeBlock} from './CodeBlock';
import {CODE_BLOCK_CONTRACT} from './CodeBlock.contract';
import {examples} from './CodeBlock.examples';
import {
  classifyDiff,
  highlightLines,
  isBuiltInLanguage,
} from './internal/tokenize';
import type {Row} from './internal/lines';
import {
  CHUNK_LINES,
  chunksInView,
  expectedLines,
  lineAt,
  sumHeights,
} from './internal/lineWindow';
import {
  READ_WINDOW_CHARS,
  READ_WINDOW_LINES,
  lastPage,
  nextPage,
  previousPage,
  readPage,
  type ReadPosition,
} from './internal/readWindow';
import {
  BREAK,
  JOIN,
  NO_BREAK_SPACE,
  joinedBoundaries,
  wrapSpans,
} from './internal/wrap';

function Probe({
  onValue,
}: {
  onValue: (a: Astryx, colors: SyntaxColors) => void;
}) {
  onValue(useAstryx(), useSyntaxColors());
  return null;
}

function renderBlock(node: React.ReactElement) {
  let a: Astryx | undefined;
  let colors: SyntaxColors | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe
        onValue={(value, syntax) => {
          a = value;
          colors = syntax;
        }}
      />
    </>,
  );
  return {
    tree,
    root: findByTestID(tree.root, 'cb'),
    a: a as Astryx,
    colors: colors as SyntaxColors,
  };
}

/** The drawn rows (CodeLine instances, not the hidden width ruler), in order. */
const lineRows = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type !== 'string' &&
      node.props.row !== undefined &&
      node.props.look !== undefined &&
      node.props.isRuler !== true &&
      node.parent?.props.row !== node.props.row,
  );
/** Each drawn row's host View (its style carries the highlight and diff backgrounds). */
const rows = (root: ReactTestInstance) =>
  lineRows(root).map(
    row => row.findAll(node => typeof node.type === 'string')[0]!,
  );
/** Each drawn row's raw line. */
const raws = (root: ReactTestInstance) =>
  lineRows(root).map(row => (row.props.row as Row).raw);
/** The line numbers of the drawn rows. */
const numbers = (root: ReactTestInstance) =>
  lineRows(root).map(row => (row.props.row as Row).number);
/** Host views that are accessibility elements: `accessible` set, outside any hidden subtree. */
const elements = (root: ReactTestInstance) =>
  root.findAll(node => {
    if (typeof node.type !== 'string' || node.props.accessible !== true) {
      return false;
    }
    for (let at: ReactTestInstance | null = node; at; at = at.parent) {
      if (
        at.props.accessibilityElementsHidden === true ||
        at.props.importantForAccessibility === 'no-hide-descendants'
      ) {
        return false;
      }
    }
    return true;
  });
/** The code's one accessibility element (the body column). */
const codeElement = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessible === true &&
      node.props.accessibilityValue?.text !== undefined,
  )[0]!;
const manyLines = (count: number) =>
  Array.from({length: count}, (_, k) => `const value${k + 1} = ${k + 1};`).join(
    '\n',
  );

/** A chrome scroll source whose scroll view reported an 800 dp viewport (what a screen host provides its content). */
function fakeSource(
  viewport = 800,
  onScrollTo?: (y: number, source: ChromeScroll) => void,
) {
  const scrollToMock = jest.fn();
  const source = createChromeScroll();
  if (onScrollTo) {
    scrollToMock.mockImplementation((options: {y: number}) =>
      onScrollTo(options.y, source),
    );
  }
  source.scrollViewRef({
    scrollTo: scrollToMock,
    getNativeScrollRef: () => ({__nativeTag: 1}),
  });
  act(() => {
    source.boundsProps.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: viewport}},
    } as never);
    source.boundsProps.onContentSizeChange(390, 10_000_000);
  });
  return {
    source,
    scrollToMock,
    scrollTo: async (offset: number) => {
      act(() => source.scrollY.setValue(offset));
      await flush();
    },
  };
}

/** Lets the View mock's asynchronous measures (microtasks) land, and what they set off. */
async function flush(): Promise<void> {
  await act(async () => {
    for (let round = 0; round < 8; round++) {
      await Promise.resolve();
    }
  });
}

/**
 * Where every view measures in its scroll content (dp). The preset's View mock carries `measureLayout` as a jest.fn and
 * refs reach the mock instance, so the long-block tests give it an implementation (as Markdown's windowing tests do).
 */
let measuredTop = 0;
const viewMeasureLayout = (
  View as unknown as {prototype: {measureLayout: jest.Mock}}
).prototype.measureLayout;

/** The block's own scroller's source (maxHeight, scrollable): the ChromeScrollProvider it puts around its lines. */
const ownSourceOf = (root: ReactTestInstance) =>
  root.findByType(ChromeScrollProvider).props.source as ChromeScroll;

/** Renders with host refs (lineWindow measures the lines' view through one); `lineHeight` is the code line's. */
function renderWithRefs(node: React.ReactElement, top = 0) {
  measuredTop = top;
  let tree: renderer.ReactTestRenderer | undefined;
  let a: Astryx | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <>
          {node}
          <Probe onValue={value => (a = value)} />
        </>,
      ),
    );
  });
  return Object.assign(tree!, {lineHeight: textStyle(a!, 'code').lineHeight!});
}
const scrolls = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'RCTScrollView');
/** The nearest node (itself or an ancestor) whose style sets a font size: the line's Text. */
const lineText = (node: ReactTestInstance) => {
  let current: ReactTestInstance | null = node;
  while (current && flattenedStyle(current).fontSize === undefined) {
    current = current.parent;
  }
  return current!;
};
const roleOf = (
  spans: ReturnType<typeof highlightLines>[number],
  text: string,
) => spans.find(span => span.text === text)?.role;

describe('CodeBlock', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults', () => {
    const core = CODE_BLOCK_CONTRACT.core;
    expect([
      core.language?.default,
      core.hasLanguageLabel?.default,
      core.hasLineNumbers?.default,
      core.isDiff?.default,
      core.hasCopyButton?.default,
    ]).toEqual(['plaintext', true, false, false, true]);
    expect([
      core.isWrapped?.default,
      core.size?.default,
      core.width?.default,
      core.container?.default,
      core.isCollapsible?.default,
      core.collapsibleThreshold?.default,
    ]).toEqual([false, 'md', 'fit-content', 'card', false, 10]);
    const {root, a, colors} = renderBlock(<CodeBlock id="cb" code={'a\nb'} />);
    // Core CodeBlock `containerStyles.card`: `radius.element` (web-parity fix).
    expect(flattenedStyle(root)).toMatchObject({
      alignSelf: 'flex-start',
      backgroundColor: colors.background,
      borderRadius: a.tokens.radius.element,
      borderWidth: a.tokens.size.borderWidth,
    });
    // The contract keeps the web's default (`fit-content`), which the `content` projection means.
    expect(CODE_BLOCK_CONTRACT.projections.width).toEqual({
      content: 'fit-content',
      fill: '100%',
    });
    // plaintext: no header, no colours.
    expect(raws(root)).toEqual(['a', 'b']);
    expect(scrolls(root)).toHaveLength(1);
  });

  it('header: title and language label; plaintext and hasLanguageLabel=false hide the label; a header-less block has none', () => {
    const both = renderBlock(
      <CodeBlock id="cb" code="x" language="tsx" title="App.tsx" />,
    );
    expect(findByText(both.root, 'App.tsx')).toBeTruthy();
    expect(findByText(both.root, 'tsx')).toBeTruthy();
    const hidden = renderBlock(
      <CodeBlock id="cb" code="x" language="tsx" hasLanguageLabel={false} />,
    );
    expect(
      hidden.root.findAll(node => node.props.children === 'tsx'),
    ).toHaveLength(0);
    const diffLabel = renderBlock(
      <CodeBlock id="cb" code="+a" language="ts" isDiff />,
    );
    expect(findByText(diffLabel.root, 'ts diff')).toBeTruthy();
    expect(
      findByText(
        renderBlock(<CodeBlock id="cb" code="+a" isDiff />).root,
        'diff',
      ),
    ).toBeTruthy();
  });

  it('an unset width fills the parent for a section or wrapped block (its header rule spans the panel); explicit width wins', () => {
    const section = renderBlock(
      <CodeBlock id="cb" code="x" language="tsx" container="section" />,
    );
    expect(flattenedStyle(section.root).alignSelf).toBe('stretch');
    expect(
      flattenedStyle(renderBlock(<CodeBlock id="cb" code="x" isWrapped />).root)
        .alignSelf,
    ).toBe('stretch');
    expect(
      flattenedStyle(renderBlock(<CodeBlock id="cb" code="x" />).root)
        .alignSelf,
    ).toBe('flex-start');
    expect(
      flattenedStyle(
        renderBlock(
          <CodeBlock id="cb" code="x" container="section" width="content" />,
        ).root,
      ).alignSelf,
    ).toBe('flex-start');
  });

  it('colours spans from SyntaxTheme; syntaxTheme overrides per instance; size and width/container', () => {
    const {root, colors, a} = renderBlock(
      <CodeBlock id="cb" code={"const x = 'hi'; // note"} language="ts" />,
    );
    expect(flattenedStyle(findByText(root, 'const')).color).toBe(
      colors.keyword,
    );
    expect(flattenedStyle(findByText(root, "'hi'")).color).toBe(colors.string);
    expect(flattenedStyle(findByText(root, '// note')).color).toBe(
      colors.comment,
    );
    const themed = renderBlock(
      <CodeBlock
        id="cb"
        code="const x = 1"
        language="ts"
        syntaxTheme={syntaxThemes.dracula}
      />,
    );
    const dracula = syntaxThemes.dracula.tokens;
    const pick = (value: (typeof dracula)['keyword']) =>
      typeof value === 'string' ? value : value[0];
    expect(flattenedStyle(findByText(themed.root, 'const')).color).toBe(
      pick(dracula.keyword),
    );
    expect(flattenedStyle(themed.root).backgroundColor).toBe(
      pick(dracula.background),
    );
    const md = textStyle(a, 'code');
    expect(flattenedStyle(lineText(findByText(root, 'const'))).fontSize).toBe(
      md.fontSize,
    );
    const sm = renderBlock(
      <CodeBlock id="cb" code="const x" language="ts" size="sm" />,
    );
    // Core `styles.sizeSm`: supporting size.
    expect(
      flattenedStyle(lineText(findByText(sm.root, 'const'))).fontSize,
    ).toBe(a.tokens.font.supporting.size);
    const fill = renderBlock(
      <CodeBlock id="cb" code="x" width="fill" container="section" />,
    );
    // Core `containerStyles.section`: no frame, the syntax background kept.
    expect(flattenedStyle(fill.root)).toMatchObject({
      alignSelf: 'stretch',
      backgroundColor: colors.background,
      borderRadius: 0,
    });
    expect(flattenedStyle(fill.root).borderWidth).toBeUndefined();
  });

  it('line numbers, highlighted lines, wrapping and maxHeight', () => {
    const {root, a} = renderBlock(
      <CodeBlock
        id="cb"
        code={'a\nb\nc'}
        hasLineNumbers
        highlightLines={[2]}
      />,
    );
    const numbered = rows(root);
    expect(
      numbered[0]!.findAll(
        node => node.props.children === 1 && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(flattenedStyle(numbered[1]!).backgroundColor).toBe(
      a.tokens.color.accentMuted,
    );
    expect(flattenedStyle(numbered[0]!).backgroundColor).toBeUndefined();
    const gutter = numbered[0]!.findAll(
      node => node.props.children === 1 && typeof node.type === 'string',
    )[0]!;
    expect(gutter.props.accessibilityElementsHidden).toBe(true);
    expect(
      scrolls(renderBlock(<CodeBlock id="cb" code="a" isWrapped />).root),
    ).toHaveLength(0);
    const capped = scrolls(
      renderBlock(<CodeBlock id="cb" code="a" isWrapped maxHeight={120} />)
        .root,
    );
    expect(capped).toHaveLength(1);
    expect(flattenedStyle(capped[0]!).maxHeight).toBe(120);
  });

  it('the sideways scroller is a releasesScroll gesture owner of only the directions it can still scroll (a swipe right at its leading edge reaches the back swipe); a wrapped block has none', () => {
    const seen: Array<{owns: GestureOwns; releasesScroll?: boolean}> = [];
    function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
      seen.push({
        owns,
        ...(releasesScroll !== undefined ? {releasesScroll} : null),
      });
      return <View {...props} />;
    }
    const tree = renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        <CodeBlock
          id="cb"
          code={'const aVeryLongLineThatScrollsSideways = 1;'}
        />
      </GestureOwnerViewProvider>,
    );
    const scroller = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.horizontal === true,
    )[0] as ReactTestInstance;
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 200, height: 40, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(500, 40);
    });
    // At the leading edge it owns only "left" (scrolling on): a swipe right is the back swipe's.
    expect(seen.at(-1)).toEqual({owns: {left: true}, releasesScroll: true});
    act(() =>
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 150, y: 0}}}),
    );
    expect(seen.at(-1)).toEqual({
      owns: {left: true, right: true},
      releasesScroll: true,
    });
    act(() =>
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 300, y: 0}}}),
    );
    expect(seen.at(-1)).toEqual({owns: {right: true}, releasesScroll: true});
    const count = seen.length;
    renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        <CodeBlock id="cb" code="x" isWrapped />
      </GestureOwnerViewProvider>,
    );
    expect(seen.length).toBe(count);
  });

  it('the sideways scroller right to left: at the start (the reported range) it owns the forward (right) drag and releases the back one', () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const seen: GestureOwns[] = [];
    function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
      seen.push(owns);
      expect(releasesScroll).toBe(true);
      return <View {...props} />;
    }
    const tree = renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        <CodeBlock
          id="cb"
          code={'const aVeryLongLineThatScrollsSideways = 1;'}
        />
      </GestureOwnerViewProvider>,
    );
    const scroller = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.horizontal === true,
    )[0] as ReactTestInstance;
    const metrics = (x: number) => ({
      contentOffset: {x, y: 0},
      contentSize: {width: 500, height: 40},
      layoutMeasurement: {width: 200, height: 40},
    });
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 200, height: 40, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(500, 40);
    });
    expect(seen.at(-1)).toEqual({right: true});
    act(() => scroller.props.onScroll({nativeEvent: metrics(300)}));
    expect(seen.at(-1)).toEqual({right: true});
    act(() => scroller.props.onScroll({nativeEvent: metrics(150)}));
    expect(seen.at(-1)).toEqual({left: true, right: true});
    act(() => scroller.props.onScroll({nativeEvent: metrics(0)}));
    expect(seen.at(-1)).toEqual({left: true});
    rtl.restore();
  });

  it('isWrapped: breaks at token boundaries, keeps each token whole, leaves prose and the unwrapped block alone', () => {
    // Round 6: `'Settings'` broke as `'Setting` / `s'`. The string is one unit with an opportunity before it only.
    const wrapped = (code: string, language = 'tsx') =>
      wrapSpans(highlightLines(code, language, {keepTokens: true})[0]!)
        .map(span => span.text)
        .join('');
    expect(wrapped("navigation.navigate('Settings');")).toBe(
      `navigation.navigate(${BREAK}'${JOIN}Settings${JOIN}');`,
    );
    // Inside a token every break opportunity is removed: spaces become no-break spaces, punctuation is joined.
    expect(wrapped("f('a b/c',x)")).toBe(
      `f(${BREAK}'${JOIN}a${NO_BREAK_SPACE}b${JOIN}/${JOIN}c${JOIN}',${BREAK}x)`,
    );
    // Operators and member access stay with their operands; spaces are opportunities already.
    expect(wrapped('const total = a.b+c;')).toBe('const total = a.b+c;');
    // Comments and plain text keep their spaces (they wrap as prose).
    expect(wrapped('x; // a comment here')).toBe('x; // a comment here');
    expect(wrapped('plain words only', 'plaintext')).toBe('plain words only');
    // Rendered: the wrapped row draws the marked text, still read as its raw line; without isWrapped nothing changes.
    const code = "navigation.navigate('Settings');";
    const drawn = (root: ReactTestInstance) =>
      rows(root)[0]!.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).fontSize !== undefined,
      )[0]!;
    const on = renderBlock(
      <CodeBlock id="cb" code={code} language="tsx" isWrapped />,
    ).root;
    const text = (node: ReactTestInstance): string =>
      node.children
        .map(child => (typeof child === 'string' ? child : text(child)))
        .join('');
    expect(text(drawn(on))).toBe(wrapped(code));
    expect(raws(on)[0]).toBe(code);
    expect(codeElement(on).props.accessibilityValue).toEqual({
      text: `Line 1 of 1\n${code}`,
    });
    const off = renderBlock(
      <CodeBlock id="cb" code={code} language="tsx" />,
    ).root;
    expect(text(drawn(off))).toBe(code);
    expect(findByText(off, "'Settings'")).toBeTruthy();
  });

  it('isWrapped: never splits a multi-character operator or a JSX tag mark, in a token, across tokens or in prose', () => {
    const wrapped = (code: string, language = 'tsx') =>
      wrapSpans(highlightLines(code, language, {keepTokens: true})[0]!)
        .map(span => span.text)
        .join('');
    // Every place the drawn line may break: a space, or a zero-width space the helper inserted.
    const breaks = (marked: string) => {
      const out: number[] = [];
      let raw = 0;
      for (const ch of marked) {
        if (ch === BREAK) {
          out.push(raw);
        } else if (ch !== JOIN) {
          raw += 1;
          if (ch === ' ') {
            out.push(raw);
          }
        }
      }
      return out;
    };
    const strip = (marked: string) =>
      marked
        .split(BREAK)
        .join('')
        .split(JOIN)
        .join('')
        .split(NO_BREAK_SPACE)
        .join(' ');
    // A break between two characters is allowed only when no joined sequence spans it.
    const expectWhole = (
      code: string,
      sequences: readonly string[],
      language = 'tsx',
    ) => {
      const marked = wrapped(code, language);
      expect(strip(marked)).toBe(code);
      const opportunities = breaks(marked);
      for (const sequence of sequences) {
        let at = code.indexOf(sequence);
        expect(at).toBeGreaterThanOrEqual(0);
        while (at >= 0) {
          for (let k = 1; k < sequence.length; k++) {
            expect(opportunities).not.toContain(at + k);
          }
          at = code.indexOf(sequence, at + sequence.length);
        }
        // A word joiner sits between its characters, so the text layout's own break rules cannot split it either.
        expect(marked).toContain(sequence.split('').join(JOIN));
      }
    };
    // Round 7: the TopNav snippet broke as `heading="My App" /` | `>}`. The expression container is lexed as code, so
    // the string stays whole too, and `/>` and `>}` stay together; the line may still break at the spaces.
    const topNav = '  heading={<TopNavHeading heading="My App" />}';
    expectWhole(topNav, ['/>']);
    expect(wrapped(topNav)).toContain(`"${JOIN}My${NO_BREAK_SPACE}App${JOIN}"`);
    expect(breaks(wrapped(topNav))).toContain(topNav.indexOf(' />') + 1);
    const lexed = highlightLines(topNav, 'tsx', {keepTokens: true})[0]!;
    expect(lexed.find(span => span.text === 'TopNavHeading')?.role).toBe('tag');
    expect(lexed.find(span => span.text === '"My App"')?.role).toBe('string');
    // Operators, as tokens of their own, split over two tokens (`?` + `.`), and in a comment or plain text.
    expectWhole('const f = (a, b) => a === b || a !== c && d?.e ?? g;', [
      '=>',
      '===',
      '||',
      '!==',
      '&&',
      '?.',
      '??',
    ]);
    expectWhole('const all = [...items, ...more];', ['...']);
    expectWhole('<Card>{x}</Card>', ['</']);
    expectWhole('x; // returns a => b when a === b', ['=>', '==='], 'ts');
    expectWhole('use a => b and <View /> here', ['=>', '/>'], 'plaintext');
    // The joined boundaries are the inside of each sequence, longest match first.
    expect([...joinedBoundaries('a===b')]).toEqual([2, 3]);
    expect([...joinedBoundaries('<X />')]).toEqual([4]);
    // Unchanged elsewhere: the round-6 string case and a block that does not wrap.
    expect(wrapped("navigation.navigate('Settings');")).toBe(
      `navigation.navigate(${BREAK}'${JOIN}Settings${JOIN}');`,
    );
    const off = renderBlock(
      <CodeBlock id="cb" code={topNav} language="tsx" />,
    ).root;
    expect(findByText(off, '"My App"')).toBeTruthy();
  });

  it('diff: added, removed and header rows from the syntax theme; the glyph in its own column', () => {
    const code = [
      '--- a/x',
      '+++ b/x',
      '@@ -1 +1 @@',
      ' keep',
      '-old',
      '+new',
    ].join('\n');
    expect(classifyDiff(code.split('\n')).map(line => line.kind)).toEqual([
      'header',
      'header',
      'header',
      'context',
      'removed',
      'added',
    ]);
    expect(
      classifyDiff(['--- not a header', 'x']).map(line => line.kind),
    ).toEqual(['removed', 'context']);
    const {root, colors} = renderBlock(
      <CodeBlock id="cb" code={code} isDiff />,
    );
    const [h1, , , keep, removed, added] = rows(root);
    expect(flattenedStyle(h1!).backgroundColor).toBe(colors['diff-header']);
    expect(flattenedStyle(keep!).backgroundColor).toBeUndefined();
    expect(flattenedStyle(removed!).backgroundColor).toBe(colors.removed);
    expect(flattenedStyle(added!).backgroundColor).toBe(colors.added);
    expect(
      flattenedStyle(
        added!.findAll(
          node => node.props.children === '+' && typeof node.type === 'string',
        )[0]!,
      ).color,
    ).toBe(colors['added-marker']);
    // The code is read as its exact source.
    expect(raws(root)[5]).toBe('+new');
    expect(codeElement(root).props.accessibilityValue).toEqual({
      text: `Lines 1–6 of 6\n${code}`,
    });
    expect(codeElement(root).props.accessibilityLabel).toBe('diff, 6 lines');
  });

  it('endContent: in the header with one, beside the code without one', () => {
    const end = <CodeBlock id="inner" code="end" />;
    const withHeader = renderBlock(
      <CodeBlock id="cb" code="x" title="t" endContent={end} />,
    );
    // In the header: a sibling of the title, before any code row.
    const title = findByText(withHeader.root, 't');
    const inner = findByTestID(withHeader.root, 'inner');
    const order = withHeader.root.findAll(
      node => node === title || node === inner,
    );
    expect(order[0]).toBe(title);
    expect(raws(withHeader.root)).toEqual(['end', 'x']);
    const headerless = renderBlock(
      <CodeBlock id="cb" code="x" endContent={end} />,
    );
    // Beside the code: after the code rows, in their own column.
    expect(raws(headerless.root)).toEqual(['x', 'end']);
    expect(
      queryByTestID(renderBlock(<CodeBlock id="cb" code="x" />).root, 'inner'),
    ).toBeNull();
  });

  it('collapse: only with a header and at least collapsibleThreshold lines; starts expanded; toggles', () => {
    const long = Array.from({length: 12}, (_, k) => `line ${k}`).join('\n');
    const {root} = renderBlock(
      <CodeBlock id="cb" code={long} title="long.txt" isCollapsible />,
    );
    const [toggle] = findAllByRole(root, 'button');
    expectAccessible(toggle!, {
      role: 'button',
      label: 'long.txt',
      state: {expanded: true},
    });
    expect(rows(root)).toHaveLength(12);
    press(toggle!);
    expect(
      findAllByRole(root, 'button')[0]!.props.accessibilityState,
    ).toMatchObject({expanded: false});
    expect(rows(root)).toHaveLength(0);
    expect(
      findAllByRole(
        renderBlock(<CodeBlock id="cb" code={long} isCollapsible />).root,
        'button',
      ),
    ).toHaveLength(0);
    expect(
      findAllByRole(
        renderBlock(<CodeBlock id="cb" code="short" title="t" isCollapsible />)
          .root,
        'button',
      ),
    ).toHaveLength(0);
    expect(
      findAllByRole(
        renderBlock(
          <CodeBlock
            id="cb"
            code={'a\nb\nc'}
            title="t"
            isCollapsible
            collapsibleThreshold={3}
          />,
        ).root,
        'button',
      ),
    ).toHaveLength(1);
  });

  it('lexer: built-in names and aliases; representative roles per family', () => {
    expect(
      ['ts', 'tsx', 'jsx', 'json', 'svg', 'zsh', 'c++', 'kotlin', 'go'].every(
        isBuiltInLanguage,
      ),
    ).toBe(true);
    expect(isBuiltInLanguage('graphql')).toBe(false);
    const [ts] = highlightLines(
      'export function f(a: Thing) { return 42; }',
      'ts',
    );
    expect([
      roleOf(ts!, 'export'),
      roleOf(ts!, 'f'),
      roleOf(ts!, 'Thing'),
      roleOf(ts!, '42'),
    ]).toEqual(['keyword', 'function', 'type', 'number']);
    const [jsx] = highlightLines('return <Button label="Hi" />;', 'tsx');
    expect([
      roleOf(jsx!, 'Button'),
      roleOf(jsx!, 'label'),
      roleOf(jsx!, '"Hi"'),
    ]).toEqual(['tag', 'attribute', 'string']);
    const [json] = highlightLines('{"a": true, "b": 1}', 'json');
    expect([roleOf(json!, '"a"'), roleOf(json!, 'true')]).toEqual([
      'property',
      'constant',
    ]);
    const [py] = highlightLines('def go(): # hi', 'python');
    expect([roleOf(py!, 'def'), roleOf(py!, '# hi')]).toEqual([
      'keyword',
      'comment',
    ]);
    const [sh] = highlightLines('echo $HOME', 'sh');
    expect(roleOf(sh!, '$HOME')).toBe('variable');
    const [sql] = highlightLines('SELECT id FROM t -- c', 'sql');
    expect([roleOf(sql!, 'SELECT'), roleOf(sql!, '-- c')]).toEqual([
      'keyword',
      'comment',
    ]);
    const [css] = highlightLines('a { color: #fff; }', 'css');
    expect([roleOf(css!, 'color'), roleOf(css!, '#fff')]).toEqual([
      'property',
      'number',
    ]);
    const multi = highlightLines('/* a\nb */ x', 'ts');
    expect(roleOf(multi[0]!, '/* a')).toBe('comment');
    expect(roleOf(multi[1]!, 'b */')).toBe('comment');
    expect(highlightLines('anything at all', 'graphql')).toEqual([
      [{text: 'anything at all'}],
    ]);
  });

  it("lexer: linear in the code's length: it never copies the rest of the code per token (Hermes copies a slice)", () => {
    // A 5,000-line fence mounted in 3 s on the iPhone Air simulator while each token sliced off the rest of the code.
    const code = Array.from(
      {length: 5000},
      (_, k) =>
        `export const value${k} = await load('item-${k}', {count: ${k}}); // line ${k}`,
    ).join('\n');
    const html = Array.from(
      {length: 2000},
      (_, k) => `<div class="row" data-k="${k}"><span>${k}</span></div>`,
    ).join('\n');
    const json = Array.from(
      {length: 2000},
      (_, k) => `  "key${k}": {"value": ${k}, "name": "n${k}"},`,
    ).join('\n');
    const copied = (source: string, language: string) => {
      const slice = String.prototype.slice;
      const substring = String.prototype.substring;
      let total = 0;
      String.prototype.slice = function (
        this: string,
        ...args: [number?, number?]
      ) {
        const out = slice.apply(this, args);
        total += out.length;
        return out;
      };
      String.prototype.substring = function (
        this: string,
        ...args: [number, number?]
      ) {
        const out = substring.apply(this, args);
        total += out.length;
        return out;
      };
      try {
        highlightLines(source, language, {keepTokens: true});
      } finally {
        String.prototype.slice = slice;
        String.prototype.substring = substring;
      }
      return total;
    };
    // Each token is copied once (its own text); nothing near the code's length per token.
    expect(copied(code, 'ts')).toBeLessThan(3 * code.length);
    expect(copied(html, 'html')).toBeLessThan(3 * html.length);
    expect(copied(json, 'json')).toBeLessThan(3 * json.length);
  });

  it('copy: no button is drawn (no clipboard in React Native core)', () => {
    const onCopy = jest.fn();
    const {root} = renderBlock(
      <CodeBlock id="cb" code="x" title="t" hasCopyButton onCopy={onCopy} />,
    );
    expect(findAllByRole(root, 'button')).toHaveLength(0);
    expect(onCopy).not.toHaveBeenCalled();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderBlock(<CodeBlock id="cb" code="x" />).root.props.nativeID,
    ).toBe('cb');
    const hidden = renderBlock(<CodeBlock id="cb" code="x" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when collapsed or changed', () => {
    const tree = renderWithTheme(<CodeBlock code="a" />);
    act(() => tree.update(themedElement(<CodeBlock code="b" language="ts" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CodeBlock id="cb" code="const x = 1" language="ts" title="x.ts" />,
      root => [
        findByTestID(root, 'cb'),
        findByText(root, 'x.ts'),
        findByText(root, 'const'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<CodeBlock id="cb" code="x" />);
    });
    expect(findByTestID(tree!.root, 'cb')).toBeTruthy();
  });
  describe('long blocks: windowed lines, one accessibility element', () => {
    beforeEach(() => {
      // Asynchronous, as on a device (the measure lands after the render that asked for it).
      viewMeasureLayout.mockImplementation(
        (
          _relativeTo: unknown,
          done: (x: number, y: number, width: number, height: number) => void,
        ) => {
          const top = measuredTop;
          void Promise.resolve().then(() => done(0, top, 390, 0));
        },
      );
    });
    afterEach(() => {
      viewMeasureLayout.mockReset();
      measuredTop = 0;
    });
    const mount = async (node: React.ReactElement, top = 0) => {
      const tree = renderWithRefs(node, top);
      await flush();
      return tree;
    };
    /** The chunks the block draws (LineChunk instances). */
    const chunkViews = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onChunkLayout === 'function' &&
          typeof node.props.index === 'number',
      );
    /** A chunk reports its height; the measure a changed mounted set asks for lands (asynchronously) inside act too. */
    const layoutChunk = async (chunk: ReactTestInstance, height: number) => {
      const host = chunk.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function',
      )[0]!;
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height}},
        }),
      );
      await flush();
    };
    const scrollYs = (mock: jest.Mock) =>
      mock.mock.calls.map(call => (call[0] as {y: number}).y);

    it('window helpers: chunks in view, spacer sums, expected wrapped lines', () => {
      const heights = [100, 100, 100, 100];
      expect(chunksInView(heights, 10, 0, 50)).toEqual({first: 0, last: 0});
      expect(chunksInView(heights, 10, 150, 260)).toEqual({first: 1, last: 2});
      expect(chunksInView(heights, 10, -500, 5)).toEqual({first: 0, last: -1});
      expect(chunksInView(heights, 10, 900, 1200)).toEqual({first: 4, last: 3});
      expect(sumHeights(heights, 1, 3)).toBe(200);
      expect([
        expectedLines(0, 40),
        expectedLines(40, 40),
        expectedLines(41, 40),
        expectedLines(10, Infinity),
      ]).toEqual([1, 1, 2, 1]);
    });

    it('a 20,000-line block in a chrome scroll source mounts only the chunks near the window, and follows it', async () => {
      const owner = fakeSource();
      const code = manyLines(20000);
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={code} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const top = numbers(root);
      expect(top[0]).toBe(1);
      expect(top.length % CHUNK_LINES).toBe(0);
      expect(top.length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      const lineHeight = tree.lineHeight;
      const spacers = root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof flattenedStyle(node).height === 'number' &&
          flattenedStyle(node).height !== 0 &&
          node.children.length === 0,
      );
      expect(spacers).toHaveLength(1);
      expect(flattenedStyle(spacers[0]!).height as number).toBeCloseTo(
        (20000 - top.length) * lineHeight,
        3,
      );
      await owner.scrollTo(10000 * lineHeight);
      const middle = numbers(root);
      expect(middle).toContain(10000);
      expect(middle[0]!).toBeGreaterThan(9000);
      expect(middle.length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      await owner.scrollTo(20000 * lineHeight);
      expect(numbers(root).at(-1)).toBe(20000);
      expect(numbers(root).length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      // Far above the block (the block starts 1,000,000 dp down a page at its top): no line mounts.
      const below = fakeSource();
      const far = findByTestID(
        (
          await mount(
            <ChromeScrollProvider source={below.source}>
              <CodeBlock id="cb" code={code} />
            </ChromeScrollProvider>,
            1_000_000,
          )
        ).root,
        'cb',
      );
      expect(numbers(far)).toEqual([]);
    });

    it('the same for every size: a short block in a chrome scroll source mounts whole, through the same chunks', async () => {
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(5)} language="ts" />
        </ChromeScrollProvider>,
      );
      expect(numbers(findByTestID(tree.root, 'cb'))).toEqual([1, 2, 3, 4, 5]);
    });

    it('its own maxHeight scroller windows the lines against its own offset', async () => {
      const tree = await mount(
        <CodeBlock id="cb" code={manyLines(20000)} maxHeight={300} />,
      );
      const root = findByTestID(tree.root, 'cb');
      const vertical = scrolls(root).find(
        node => node.props.horizontal !== true,
      )!;
      act(() =>
        vertical.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 300}},
        }),
      );
      await flush();
      expect(numbers(root)[0]).toBe(1);
      expect(numbers(root).length).toBeLessThanOrEqual(4 * CHUNK_LINES);
      act(() => ownSourceOf(root).scrollY.setValue(5000 * tree.lineHeight));
      await flush();
      expect(numbers(root)).toContain(5000);
      expect(numbers(root).length).toBeLessThanOrEqual(4 * CHUNK_LINES);
    });

    it('with nothing to say what is in view (no scroll source, no maxHeight) every line mounts', () => {
      expect(
        numbers(renderBlock(<CodeBlock id="cb" code={manyLines(100)} />).root),
      ).toHaveLength(100);
    });

    it('a running screen reader keeps the windowing (the code is one element; mounting every line would give it nothing)', async () => {
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(2000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const before = numbers(root).length;
      expect(before).toBeLessThan(2000);
      fakeAccessibilityInfo.set('screenReader', true);
      await flush();
      expect(numbers(root)).toHaveLength(before);
      expect(elements(root)).toHaveLength(1);
    });

    it('the code is one adjustable element at any length: its value is a 40-line page and its place, under 64 KB, paged to the last line and back', async () => {
      const owner = fakeSource();
      const code = manyLines(20000);
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={code} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const element = () => {
        const found = elements(root);
        expect(found).toHaveLength(1);
        return found[0]!;
      };
      const value = () => element().props.accessibilityValue.text as string;
      const act_ = (name: string) =>
        act(() =>
          element().props.onAccessibilityAction({
            nativeEvent: {actionName: name},
          }),
        );
      expectAccessible(element(), {
        role: 'adjustable',
        label: 'ts, 20,000 lines',
        hint: 'Swipe up or down to read the next or previous lines',
      });
      expect(
        element().props.accessibilityActions.map(
          (action: {name: string}) => action.name,
        ),
      ).toEqual(['increment', 'decrement', 'first', 'last']);
      expect(value().split('\n')).toEqual([
        'Lines 1–40 of 20,000',
        ...code.split('\n').slice(0, READ_WINDOW_LINES),
      ]);
      expect(Buffer.byteLength(value(), 'utf8')).toBeLessThan(64 * 1024);
      act_('increment');
      expect(value().split('\n')[0]).toBe('Lines 41–80 of 20,000');
      act_('decrement');
      expect(value().split('\n')[0]).toBe('Lines 1–40 of 20,000');
      act_('last');
      expect(value().split('\n')[0]).toBe('Lines 19,961–20,000 of 20,000');
      expect(value().endsWith('const value20000 = 20000;')).toBe(true);
      expect(Buffer.byteLength(value(), 'utf8')).toBeLessThan(64 * 1024);
      // Paging scrolls the block to the page it reads (the chunk holding line 19,961).
      expect(owner.scrollToMock).toHaveBeenCalled();
      act_('increment');
      expect(value().split('\n')[0]).toBe('Lines 19,961–20,000 of 20,000');
      act_('first');
      expect(value().split('\n')[0]).toBe('Lines 1–40 of 20,000');
      // Short blocks: the same shape.
      expectAccessible(
        elements(
          renderBlock(<CodeBlock id="cb" code="x" language="ts" />).root,
        )[0]!,
        {label: 'ts, 1 line', value: {text: 'Line 1 of 1\nx'}},
      );
      expect(
        elements(renderBlock(<CodeBlock id="cb" code={'a\nb'} />).root).map(
          node => node.props.accessibilityLabel,
        ),
      ).toEqual(['2 lines']);
    });

    it('reading pages: whole lines up to 40 lines or 4,000 characters; a long line by character windows; next, previous, first and last', () => {
      const short = Array.from({length: 100}, (_, k) => `line ${k + 1}`);
      expect(readPage(short, {line: 0, char: 0}).place).toEqual({
        kind: 'lines',
        first: 0,
        last: READ_WINDOW_LINES - 1,
      });
      // The character budget comes first for lines of 150 characters (26 × 151 − 1 = 3,925).
      const wide = Array.from({length: 100}, () => 'x'.repeat(150));
      expect(readPage(wide, {line: 0, char: 0}).place).toEqual({
        kind: 'lines',
        first: 0,
        last: 25,
      });
      // A mixed document: 3 short lines, one of 10,000 characters, 3 short.
      const mixed = ['a', 'b', 'c', 'y'.repeat(10000), 'd', 'e', 'f'];
      const walk: ReadPosition[] = [{line: 0, char: 0}];
      for (let k = 0; k < 6; k++) {
        walk.push(nextPage(mixed, walk.at(-1)!));
      }
      expect(walk.map(at => readPage(mixed, at).place)).toEqual([
        {kind: 'lines', first: 0, last: 2},
        {kind: 'chars', line: 3, from: 0, to: 4000, length: 10000},
        {kind: 'chars', line: 3, from: 4000, to: 8000, length: 10000},
        {kind: 'chars', line: 3, from: 8000, to: 10000, length: 10000},
        {kind: 'lines', first: 4, last: 6},
        {kind: 'lines', first: 4, last: 6},
        {kind: 'lines', first: 4, last: 6},
      ]);
      // Back from the last page retraces the same pages.
      const back: ReadPosition[] = [{line: 4, char: 0}];
      for (let k = 0; k < 4; k++) {
        back.push(previousPage(mixed, back.at(-1)!));
      }
      expect(back).toEqual([
        {line: 4, char: 0},
        {line: 3, char: 8000},
        {line: 3, char: 4000},
        {line: 3, char: 0},
        {line: 0, char: 0},
      ]);
      expect(lastPage(mixed)).toEqual({line: 4, char: 0});
      expect(readPage(mixed, lastPage(mixed)).place).toEqual({
        kind: 'lines',
        first: 4,
        last: 6,
      });
      // A document of short lines: the last page ends at the last line.
      expect(readPage(short, lastPage(short)).place).toEqual({
        kind: 'lines',
        first: 60,
        last: 99,
      });
      // One long line: its last character window.
      expect(lastPage(['q'.repeat(10001)])).toEqual({line: 0, char: 8000});
      expect(readPage(mixed, {line: 3, char: 4000}).text).toBe(
        'y'.repeat(READ_WINDOW_CHARS),
      );
    });

    it("a single 5,000,000-character line: the value stays under 64 KB and pages to the line's last character and back", async () => {
      const code = 'z'.repeat(5_000_000);
      const tree = await mount(<CodeBlock id="cb" code={code} />);
      const root = findByTestID(tree.root, 'cb');
      const element = () => elements(root)[0]!;
      const value = () => element().props.accessibilityValue.text as string;
      const act_ = (name: string) =>
        act(() =>
          element().props.onAccessibilityAction({
            nativeEvent: {actionName: name},
          }),
        );
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 1–4,000 of 5,000,000',
      );
      expect(Buffer.byteLength(value(), 'utf8')).toBeLessThan(64 * 1024);
      act_('increment');
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 4,001–8,000 of 5,000,000',
      );
      act_('last');
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 4,996,001–5,000,000 of 5,000,000',
      );
      expect(Buffer.byteLength(value(), 'utf8')).toBeLessThan(64 * 1024);
      act_('increment');
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 4,996,001–5,000,000 of 5,000,000',
      );
      act_('decrement');
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 4,992,001–4,996,000 of 5,000,000',
      );
      act_('first');
      expect(value().split('\n')[0]).toBe(
        'Line 1, characters 1–4,000 of 5,000,000',
      );
    });

    it("the reader's page holds when the scroll lands a fraction short (device pixels) or clamps at the end, and lets go when the screen scrolls away", async () => {
      const element = (root: ReactTestInstance) => elements(root)[0]!;
      const head = (root: ReactTestInstance) =>
        (element(root).props.accessibilityValue.text as string).split(
          '\n',
        )[0] ?? '';
      const page = (root: ReactTestInstance, name: string) =>
        act(() =>
          element(root).props.onAccessibilityAction({
            nativeEvent: {actionName: name},
          }),
        );
      // A source that lands 0.3 dp short of every scroll.
      const short = fakeSource(800, (y, source) =>
        source.scrollY.setValue(y - 0.3),
      );
      const a = await mount(
        <ChromeScrollProvider source={short.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const rootA = findByTestID(a.root, 'cb');
      page(rootA, 'increment');
      await flush();
      expect(head(rootA)).toBe('Lines 41–80 of 20,000');
      page(rootA, 'increment');
      await flush();
      expect(head(rootA)).toBe('Lines 81–120 of 20,000');
      // The screen scrolls away (not the reader): the page follows the screen again.
      await short.scrollTo(5000 * a.lineHeight);
      expect(
        Number(/^Lines ([\d,]+)–/.exec(head(rootA))![1]!.replace(/,/g, '')),
      ).toBeGreaterThan(4990);
      // A source that clamps at the content's end, 10 lines before the last page's first line.
      let clampAt = 0;
      const clamped = fakeSource(800, (y, source) =>
        source.scrollY.setValue(Math.min(y, clampAt)),
      );
      const b = await mount(
        <ChromeScrollProvider source={clamped.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      clampAt = 19950 * b.lineHeight;
      const rootB = findByTestID(b.root, 'cb');
      page(rootB, 'last');
      await flush();
      expect(head(rootB)).toBe('Lines 19,961–20,000 of 20,000');
      page(rootB, 'decrement');
      await flush();
      expect(head(rootB)).toBe('Lines 19,921–19,960 of 20,000');
    });

    it('the reading page follows the screen: it starts at the first line in view', async () => {
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      await owner.scrollTo(10000 * tree.lineHeight);
      // The page starts at the first line in view (around line 10,000), not at its chunk's first line (9,985).
      const first = Number(
        /^Lines ([\d,]+)–/
          .exec(
            (codeElement(root).props.accessibilityValue.text as string).split(
              '\n',
            )[0]!,
          )![1]!
          .replace(/,/g, ''),
      );
      expect(first).toBeGreaterThanOrEqual(9998);
      expect(first).toBeLessThanOrEqual(10001);
      expect(lineAt([100, 100], 0, 99.7, 64)).toBe(32);
      expect(lineAt([100, 100], 0, 98, 64)).toBe(31);
    });

    it('anchor: a chunk above the visible lines that measures taller scrolls by its own change at once, and by the re-estimated chunks above after they commit', async () => {
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const lineHeight = tree.lineHeight;
      await owner.scrollTo(10000 * lineHeight);
      const chunk = chunkViews(root)[0]!;
      expect(chunk.props.index as number).toBeLessThan(312);
      await layoutChunk(chunk, CHUNK_LINES * lineHeight + 10);
      // Its own 10 dp (drawn already), then the 10 dp the new ratio adds to each of the other 311 chunks that end above
      // line 10,001 (9,984 lines), once their spacer has committed.
      const ys = scrollYs(owner.scrollToMock);
      expect(ys).toHaveLength(2);
      expect(ys[0]!).toBeCloseTo(10000 * lineHeight + 10, 3);
      expect(ys[1]!).toBeCloseTo(10000 * lineHeight + 312 * 10, 3);
      expect(
        owner.scrollToMock.mock.calls.every(
          call => (call[0] as {animated: boolean}).animated === false,
        ),
      ).toBe(true);
    });

    it('anchor: a size report does not clear a scroll the source has not reported yet; the next report builds on it', async () => {
      const owner = fakeSource(2000);
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const lineHeight = tree.lineHeight;
      await owner.scrollTo(10000 * lineHeight);
      const [first, second] = chunkViews(root);
      await layoutChunk(first!, CHUNK_LINES * lineHeight + 10);
      const afterFirst = scrollYs(owner.scrollToMock).at(-1)!;
      // The scrollTo did not move the offset (the mock), and a content-size report arrives in between.
      act(() => owner.source.boundsProps.onContentSizeChange(390, 10_000_123));
      await flush();
      await layoutChunk(second!, CHUNK_LINES * lineHeight + 30);
      // The second chunk's own change (30 dp over its estimate of 32 lines + 10 dp) builds on the first scroll.
      expect(scrollYs(owner.scrollToMock)).toContainEqual(
        expect.closeTo(afterFirst + 20, 3),
      );
    });

    it('anchor: two scrolls pending: the report of the first does not clear the second', async () => {
      const owner = fakeSource(4000);
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const lineHeight = tree.lineHeight;
      await owner.scrollTo(10000 * lineHeight);
      const [c0, c1, c2] = chunkViews(root);
      await layoutChunk(c0!, CHUNK_LINES * lineHeight + 10);
      const y1 = scrollYs(owner.scrollToMock).at(-1)!;
      await layoutChunk(c1!, CHUNK_LINES * lineHeight + 20);
      const y2 = scrollYs(owner.scrollToMock).at(-1)!;
      expect(y2).toBeGreaterThan(y1);
      // The first scroll's offset reaches JavaScript; the second is still pending.
      await owner.scrollTo(y1);
      await layoutChunk(c2!, CHUNK_LINES * lineHeight + 30);
      // c2's own change over its estimate: after two measures (+10, +20 over 32 rows each) every unmeasured chunk is
      // estimated 15 dp over its rows, so 30 dp over its rows is a 15 dp change. Built on the second target (y2), not on
      // the reported y1 (that would be y1 + 15).
      expect(scrollYs(owner.scrollToMock)).toContainEqual(
        expect.closeTo(y2 + 15, 3),
      );
      expect(scrollYs(owner.scrollToMock)).not.toContainEqual(
        expect.closeTo(y1 + 15, 3),
      );
    });

    it('anchor: the window follows a drag while an anchor scroll is in flight (it is never judged at the frozen target)', async () => {
      const owner = fakeSource(800);
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const lineHeight = tree.lineHeight;
      await owner.scrollTo(10000 * lineHeight);
      await layoutChunk(chunkViews(root)[0]!, CHUNK_LINES * lineHeight + 10);
      const target = scrollYs(owner.scrollToMock).at(-1)!;
      // A frame later the person drags 6,000 dp on; the reports carry the motion, never exactly the target. (The clock is
      // stubbed: these tests run on fake timers.)
      const sent = Date.now();
      const clock = jest.spyOn(Date, 'now').mockReturnValue(sent + 20);
      try {
        act(() => owner.source.scrollY.setValue(target + 6000));
      } finally {
        clock.mockRestore();
      }
      // In the same act the mounted chunks hold the line now at the viewport's top (estimates: 10 dp over 32 rows), and
      // none from the window around the old target (it ended 800 + 800 dp below it).
      const chunkHeight = CHUNK_LINES * lineHeight + 10;
      const indices = chunkViews(root).map(
        chunk => chunk.props.index as number,
      );
      expect(indices).toContain(Math.floor((target + 6000) / chunkHeight));
      expect(Math.min(...indices)).toBeGreaterThan(
        Math.floor((target + 1600) / chunkHeight),
      );
    });

    it('anchor, with a real windowed Markdown: the group anchors a change inside a fence above the viewport and the lines do not, exactly once', async () => {
      const owner = fakeSource();
      const paragraphs = Array.from(
        {length: 400},
        (_, k) => `Paragraph ${k} with a few words of prose to read.`,
      ).join('\n\n');
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <Markdown id="doc">
            {'```ts\n' + manyLines(20) + '\n```\n\n' + paragraphs}
          </Markdown>
        </ChromeScrollProvider>,
      );
      const group0 = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.testID === 'doc-group-0' &&
          typeof node.props.onLayout === 'function',
      )[0]!;
      // The group holding the fence lays out at 700 dp; then the page scrolls so it lies wholly above the viewport.
      act(() =>
        group0.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 700}},
        }),
      );
      await owner.scrollTo(1000);
      owner.scrollToMock.mockClear();
      // A chunk of the fence measures 10 dp taller than estimated: CodeBlock leaves it to the group.
      await layoutChunk(
        chunkViews(tree.root.findByType(CodeBlock))[0]!,
        CHUNK_LINES * tree.lineHeight + 10,
      );
      expect(owner.scrollToMock).not.toHaveBeenCalled();
      // The group re-lays out 10 dp taller: Markdown scrolls by that difference at once (its re-estimated placeholders
      // above, if any, follow after their commit), so the change is anchored once, by the group.
      act(() =>
        group0.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 710}},
        }),
      );
      await flush();
      expect(scrollYs(owner.scrollToMock)[0]).toBeCloseTo(1010, 3);
    });

    it("anchor: one owner per change: inside an enclosing windowed part that anchors (Markdown's group wholly above the viewport) the lines do not scroll", async () => {
      const owner = fakeSource();
      const anchoring = {isAnchoring: jest.fn(() => true)};
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <ChromeScrollAnchorContext.Provider value={anchoring}>
            <CodeBlock id="cb" code={manyLines(20000)} language="ts" />
          </ChromeScrollAnchorContext.Provider>
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      await owner.scrollTo(10000 * tree.lineHeight);
      await layoutChunk(
        chunkViews(root)[0]!,
        CHUNK_LINES * tree.lineHeight + 10,
      );
      expect(anchoring.isAnchoring).toHaveBeenCalled();
      expect(owner.scrollToMock).not.toHaveBeenCalled();
      // The part straddles the viewport (it does not anchor): the lines do.
      anchoring.isAnchoring.mockReturnValue(false);
      await layoutChunk(
        chunkViews(root)[1]!,
        CHUNK_LINES * tree.lineHeight + 30,
      );
      expect(owner.scrollToMock).toHaveBeenCalled();
    });

    it('wrapped spans are made only for the rows that mount, not for every line up front', async () => {
      const wrap =
        require('./internal/wrap') as typeof import('./internal/wrap');
      const spy = jest.spyOn(wrap, 'wrapSpans');
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={manyLines(20000)} language="ts" isWrapped />
        </ChromeScrollProvider>,
      );
      const mounted = numbers(findByTestID(tree.root, 'cb')).length;
      expect(mounted).toBeLessThanOrEqual(8 * CHUNK_LINES);
      // Once per mounted row (a re-render of the same row reuses it), never 20,000 times.
      expect(spy.mock.calls.length).toBeGreaterThanOrEqual(mounted);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(2 * mounted);
      spy.mockRestore();
    });

    it('wrapped estimates: before the first layout one line per row (never one line per character); a width change re-estimates', async () => {
      const owner = fakeSource();
      const code = Array.from(
        {length: 2000},
        (_, k) => `const value${k} = '${'x'.repeat(200)}';`,
      ).join('\n');
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <CodeBlock id="cb" code={code} language="ts" isWrapped />
        </ChromeScrollProvider>,
      );
      const root = findByTestID(tree.root, 'cb');
      const total = () =>
        root
          .findAll(
            node =>
              typeof node.type === 'string' &&
              typeof flattenedStyle(node).height === 'number' &&
              node.children.length === 0,
          )
          .reduce(
            (sum, node) => sum + (flattenedStyle(node).height as number),
            0,
          );
      // No width yet: the spacer is about one line per unmounted row.
      expect(total()).toBeLessThanOrEqual(2000 * tree.lineHeight);
      // The body lays out 300 dp wide: ~200-character rows take several lines each.
      const body = root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onLayout === 'function' &&
          flattenedStyle(node).paddingVertical !== undefined,
      )[0]!;
      act(() =>
        body.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 0}},
        }),
      );
      await flush();
      expect(total()).toBeGreaterThan(2000 * tree.lineHeight);
    });

    it('copy returns the whole code of a windowed 20,000-line block', async () => {
      const recording = createRecordingPlatform();
      const owner = fakeSource();
      const code = manyLines(20000);
      const tree = await mount(
        <recording.Provider>
          <ChromeScrollProvider source={owner.source}>
            <CodeBlock id="cb" code={code} language="ts" title="long.ts" />
          </ChromeScrollProvider>
        </recording.Provider>,
      );
      const copy = findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Copy code',
      )!;
      await act(async () => press(copy));
      expect(recording.copied).toEqual([code]);
      recording.restore();
    });

    it('the width ruler: while some chunk is not mounted, the longest line (unwrapped) is laid out at no height', async () => {
      const owner = fakeSource();
      const code = manyLines(20000).replace(
        'const value19999 = 19999;',
        'const value19999 = 19999; // the longest line of all, far below the window',
      );
      const root = findByTestID(
        (
          await mount(
            <ChromeScrollProvider source={owner.source}>
              <CodeBlock id="cb" code={code} />
            </ChromeScrollProvider>,
          )
        ).root,
        'cb',
      );
      const ruler = root.findAll(
        node =>
          node.props.isRuler === true && node.parent?.props.isRuler !== true,
      )[0]!;
      expect((ruler.props.row as Row).number).toBe(19999);
      expect(flattenedStyle(ruler.parent!)).toMatchObject({
        height: 0,
        overflow: 'hidden',
      });
      expect(ruler.parent!.props.importantForAccessibility).toBe(
        'no-hide-descendants',
      );
      // Wrapped: the width is the parent's, so no ruler; every chunk mounted: none either.
      const wrapped = findByTestID(
        (
          await mount(
            <ChromeScrollProvider source={fakeSource().source}>
              <CodeBlock id="cb" code={code} isWrapped />
            </ChromeScrollProvider>,
          )
        ).root,
        'cb',
      );
      expect(wrapped.findAll(node => node.props.isRuler === true)).toHaveLength(
        0,
      );
      expect(
        renderBlock(
          <CodeBlock id="cb" code={'a\nthe longest\nbb'} />,
        ).root.findAll(node => node.props.isRuler === true),
      ).toHaveLength(0);
    });

    it("scrollable: fills its parent and owns the vertical scroll (header inside); the screen's scroll props compose with its own; it windows against its own scroll", async () => {
      const onScroll = jest.fn();
      const onLayout = jest.fn();
      const onContentSizeChange = jest.fn();
      const ref = jest.fn();
      const tree = await mount(
        <CodeBlock
          id="cb"
          code={manyLines(20000)}
          language="json"
          title="data.json"
          hasLineNumbers
          isWrapped
          scrollable
          maxHeight={200}
          scrollProps={{
            contentInset: {top: 90, bottom: 34},
            scrollIndicatorInsets: {top: 90, bottom: 34},
            contentInsetAdjustmentBehavior: 'never',
            alwaysBounceVertical: true,
            contentContainerStyle: {padding: 16},
            scrollEventThrottle: 32,
            onScroll,
            onLayout,
            onContentSizeChange,
            ref,
          }}
        />,
        60,
      );
      const root = findByTestID(tree.root, 'cb');
      expect(flattenedStyle(root)).toMatchObject({
        flex: 1,
        alignSelf: 'stretch',
      });
      const vertical = scrolls(root).filter(
        node => node.props.horizontal !== true,
      );
      expect(vertical).toHaveLength(1);
      const scroller = vertical[0]!;
      expect(scroller.props).toMatchObject({
        contentInset: {top: 90, bottom: 34},
        scrollIndicatorInsets: {top: 90, bottom: 34},
        contentInsetAdjustmentBehavior: 'never',
        alwaysBounceVertical: true,
        contentContainerStyle: {padding: 16},
        scrollEventThrottle: 32,
      });
      expect(scroller.props.onScroll).toBe(onScroll);
      expect(
        scroller.findAll(node => node.props.children === 'data.json').length,
      ).toBeGreaterThan(0);
      expect(ref).toHaveBeenCalled();
      // onLayout and onContentSizeChange reach the screen's handlers and the block's own source.
      const source = ownSourceOf(root);
      act(() =>
        scroller.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 700}},
        }),
      );
      act(() => scroller.props.onContentSizeChange(400, 99999));
      expect(onLayout).toHaveBeenCalledTimes(1);
      expect(onContentSizeChange).toHaveBeenCalledWith(400, 99999);
      expect(source.getViewport()).toMatchObject({
        height: 700,
        contentHeight: 99999,
      });
      await flush();
      expect(numbers(root)[0]).toBe(1);
      expect(numbers(root).length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      act(() => source.scrollY.setValue(8000 * tree.lineHeight));
      await flush();
      expect(numbers(root)).toContain(8000);
      expect(numbers(root).length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      expect(
        elements(root).filter(
          node => node.props.accessibilityValue?.text !== undefined,
        ),
      ).toHaveLength(1);
      // Without scrollable the screen props do not apply (a maxHeight block's own scroller takes none of them).
      const capped = findByTestID(
        (
          await mount(
            <CodeBlock
              id="cb"
              code="x"
              maxHeight={100}
              scrollProps={{scrollEventThrottle: 32, onScroll}}
            />,
          )
        ).root,
        'cb',
      );
      expect(
        scrolls(capped).find(node => node.props.horizontal !== true)!.props
          .scrollEventThrottle,
      ).not.toBe(32);
    });

    it('firstLineNumber: numbering, highlightLines, diff rows and the gutter width count from it', () => {
      const {root, a} = renderBlock(
        <CodeBlock
          id="cb"
          code={'a\nb\nc'}
          hasLineNumbers
          firstLineNumber={98}
          highlightLines={[99]}
        />,
      );
      expect(numbers(root)).toEqual([98, 99, 100]);
      expect(flattenedStyle(rows(root)[1]!).backgroundColor).toBe(
        a.tokens.color.accentMuted,
      );
      expect(flattenedStyle(rows(root)[0]!).backgroundColor).toBeUndefined();
      const gutterOf = (r: ReactTestInstance, n: number) =>
        r.findAll(
          node => node.props.children === n && typeof node.type === 'string',
        )[0]!;
      const one = renderBlock(
        <CodeBlock id="cb" code={'a\nb\nc'} hasLineNumbers />,
      ).root;
      // Three digits (98 → 100), not one (lines 1 → 3).
      expect(
        flattenedStyle(gutterOf(rows(root)[0]!, 98)).minWidth as number,
      ).toBeGreaterThan(
        flattenedStyle(gutterOf(rows(one)[0]!, 1)).minWidth as number,
      );
      const negative = renderBlock(
        <CodeBlock
          id="cb"
          code={'a\nb\nc'}
          hasLineNumbers
          firstLineNumber={-2}
        />,
      ).root;
      expect(numbers(negative)).toEqual([-2, -1, 0]);
      const diff = renderBlock(
        <CodeBlock id="cb" code={'+a\n-b'} isDiff firstLineNumber={10} />,
      ).root;
      expect(numbers(diff)).toEqual([10, 11]);
      expect(codeElement(diff).props.accessibilityLabel).toBe('diff, 2 lines');
      expect(
        (codeElement(diff).props.accessibilityValue.text as string).split(
          '\n',
        )[0],
      ).toBe('Lines 10–11 of 2');
    });

    it('Markdown: a long fence in a chrome scroll source is windowed and one element', async () => {
      const owner = fakeSource();
      const tree = await mount(
        <ChromeScrollProvider source={owner.source}>
          <Markdown>
            {'# Notes\n\n```ts\n' + manyLines(20000) + '\n```\n'}
          </Markdown>
        </ChromeScrollProvider>,
      );
      const block = tree.root.findByType(CodeBlock);
      expect(numbers(block).length).toBeLessThanOrEqual(8 * CHUNK_LINES);
      expect(elements(block)).toHaveLength(1);
    });
  });
});
