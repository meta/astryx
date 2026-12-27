// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Markdown. These tests check what the view tree sets (components, roles, states, styles, handlers), not what
 * VoiceOver or TalkBack read or what a device draws. The parser itself is covered in internal/parse.test.ts.
 */
import React from 'react';
import {Animated, Image} from 'react-native';
import renderer, {act, type ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {IMAGE_ALTS, IMAGE_HEAVY_SOURCE} from '../../test/markdownImages';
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
  isHost,
  press,
  textContent,
} from '../../test/tree';
import {Blockquote} from '../Blockquote/Blockquote';
import {Code} from '../Code/Code';
import {CodeBlock} from '../CodeBlock/CodeBlock';
import {Divider} from '../Divider/Divider';
import {Heading} from '../Heading/Heading';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {LinkContext} from '../internal/link';
import {Link} from '../Link/Link';
import {isPressControlled} from '../platform/pressController';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {createRecordingPlatform} from '../../test/capabilities';
import {Markdown, type MarkdownProps} from './Markdown';
import {MARKDOWN_CONTRACT} from './Markdown.contract';
import {examples} from './Markdown.examples';

const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function view(
  props: Partial<MarkdownProps> & {children: string},
  openURL: (href: string) => void = jest.fn(),
) {
  return (
    <LinkContext.Provider value={{openURL}}>
      <Markdown id="md" {...props} />
    </LinkContext.Provider>
  );
}

function render(
  props: Partial<MarkdownProps> & {children: string},
  openURL: (href: string) => void = jest.fn(),
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {view(props, openURL)}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'md'), a: a as Astryx};
}

/** The first host node at or under `instance`. */
function hostOf(instance: ReactTestInstance): ReactTestInstance {
  if (isHost(instance)) {
    return instance;
  }
  return instance.findAll(isHost, {deep: true})[0] as ReactTestInstance;
}

/** The top-level block frames: the first host view of each child of the root. */
function frames(root: ReactTestInstance): ReactTestInstance[] {
  return root.children
    .filter((child): child is ReactTestInstance => typeof child !== 'string')
    .map(hostOf);
}

/** The nearest host ancestor view of a node. */
function hostParent(instance: ReactTestInstance): ReactTestInstance {
  for (let current = instance.parent; current; current = current.parent) {
    if (isHost(current) && (current.type as unknown) === 'View') {
      return current;
    }
  }
  throw new Error('hostParent: no host View above the node');
}

describe('Markdown', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; children required; web-only props absent', () => {
    const core = MARKDOWN_CONTRACT.core;
    expect(core.children?.required).toBe(true);
    expect(core.display?.default).toBe('block');
    expect(core.density?.default).toBe('default');
    expect(core.headingLevelStart?.default).toBe(1);
    expect(core.isStreaming?.default).toBe(false);
    expect(core.contentWidth?.default).toBe(680);
    expect(core.contentAlign?.default).toBe('start');
    expect(core.autolink?.values).toEqual(['gfm']);
    expect(MARKDOWN_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'sources',
        'plugins',
        'inlinePlugins',
        'components',
        'codeLanguages',
        'citationStyle',
      ]),
    );
    expect(MARKDOWN_CONTRACT.typeOverrides).toEqual([
      'onLinkClick',
      'contentWidth',
    ]);
  });

  it('draws blocks with library components: Heading, CodeBlock, Blockquote, Divider, CheckboxIndicator', () => {
    const {tree} = render({
      children:
        '# Title\n\n```ts\nconst a = 1;\n```\n\n> quoted\n\n---\n\n- [x] done\n- [ ] todo',
    });
    expect(tree.root.findByType(Heading).props).toMatchObject({
      level: 1,
      children: 'Title',
    });
    expect(tree.root.findByType(CodeBlock).props).toMatchObject({
      code: 'const a = 1;',
      language: 'ts',
      width: 'fill',
      isWrapped: true,
    });
    expect(tree.root.findAllByType(Blockquote)).toHaveLength(1);
    expect(tree.root.findAllByType(Divider)).toHaveLength(1);
    expect(
      tree.root.findAllByType(CheckboxIndicator).map(node => node.props.state),
    ).toEqual(['checked', 'unchecked']);
    // A fence with no language word leaves CodeBlock's default.
    expect(
      render({children: '```\nplain\n```'}).tree.root.findByType(CodeBlock)
        .props.language,
    ).toBeUndefined();
  });

  it('headingLevelStart shifts heading levels and clamps at 6', () => {
    const levels = (start?: NonNullable<MarkdownProps['headingLevelStart']>) =>
      render({
        children: '# a\n\n### b\n\n###### c',
        ...(start === undefined ? null : {headingLevelStart: start}),
      })
        .tree.root.findAllByType(Heading)
        .map(node => node.props.level);
    expect(levels(undefined)).toEqual([1, 3, 6]);
    expect(levels(3)).toEqual([3, 5, 6]);
  });

  it('a heading with formatting keeps the header role and the heading type, with spans', () => {
    const {tree, root, a} = render({
      children: '## Using **bold**',
      headingLevelStart: 2,
    });
    expect(tree.root.findAllByType(Heading)).toHaveLength(0);
    const header = findAllByRole(root, 'header');
    expect(header).toHaveLength(1);
    expect(flattenedStyle(header[0] as ReactTestInstance)).toMatchObject({
      fontSize: a.tokens.font.heading3.size,
    });
    expect(textContent(header[0] as ReactTestInstance)).toBe('Using bold');
  });

  it('prose: body text with strong, emphasis, strikethrough and inline Code spans', () => {
    const {tree, root, a} = render({
      children: 'Plain **strong** *em* ~~gone~~ `code`',
    });
    const paragraph = findByText(root, 'Plain strong em gone code');
    expect(flattenedStyle(paragraph)).toMatchObject({
      fontSize: a.tokens.font.body.size,
      color: a.tokens.color.textPrimary,
    });
    expect(flattenedStyle(findByText(root, 'em')).fontStyle).toBe('italic');
    // Core Markdown `styles.strikethrough` greys the words and `styles.bold` is semibold (web parity fixes, were bold / no colour).
    expect(flattenedStyle(findByText(root, 'gone'))).toMatchObject({
      textDecorationLine: 'line-through',
      color: a.tokens.color.textSecondary,
    });
    expect(flattenedStyle(findByText(root, 'strong')).fontWeight).toBe(
      String(a.tokens.font.weight.semibold),
    );
    expect(tree.root.findByType(Code).props).toMatchObject({
      children: 'code',
      color: 'inherit',
    });
  });

  it('never renders raw HTML: blocks and inline tags are written text', () => {
    const {root} = render({children: '<div>*x*</div>\n\nSay <b>hi</b> & bye'});
    expect(findByText(root, '<div>*x*</div>')).toBeTruthy();
    expect(findByText(root, 'Say <b>hi</b> & bye')).toBeTruthy();
  });

  it('links inside a sentence: link role spans; a press calls onLinkClick then the opener; rejected hrefs are words', () => {
    const openURL = jest.fn();
    const onLinkClick = jest.fn();
    const {root} = render(
      {
        children: `Read [the guide](https://example.com/guide) or [this](${SCRIPT_URL}).`,
        onLinkClick,
      },
      openURL,
    );
    const links = findAllByRole(root, 'link');
    expect(links).toHaveLength(1);
    expect(textContent(links[0] as ReactTestInstance)).toBe('the guide');
    expect(flattenedStyle(links[0] as ReactTestInstance).color).toBeDefined();
    // Always underlined: in a theme whose accent is the text colour the span is otherwise the words around it (A3 #9).
    expect(
      flattenedStyle(links[0] as ReactTestInstance).textDecorationLine,
    ).toBe('underline');
    press(links[0] as ReactTestInstance);
    expect(onLinkClick).toHaveBeenCalledWith('https://example.com/guide');
    expect(openURL).toHaveBeenCalledWith('https://example.com/guide');
    expect(onLinkClick.mock.invocationCallOrder[0]).toBeLessThan(
      openURL.mock.invocationCallOrder[0] as number,
    );
    // The rejected destination is plain words: no link role, no handler.
    const words = findByText(root, /this/);
    expect(words.props.onPress).toBeUndefined();
  });

  it('a link that is the whole paragraph is the library Link (own press target), title as tooltip', () => {
    const openURL = jest.fn();
    const onLinkClick = jest.fn();
    const {tree} = render(
      {
        children:
          '[Release notes](https://example.com/notes "Opens the notes")',
        onLinkClick,
      },
      openURL,
    );
    const link = tree.root.findByType(Link);
    expect(link.props).toMatchObject({
      href: 'https://example.com/notes',
      children: 'Release notes',
      tooltip: 'Opens the notes',
      hasUnderline: true,
    });
    const target = findAllByRole(tree.root, 'link')[0] as ReactTestInstance;
    press(target);
    expect(onLinkClick).toHaveBeenCalledWith('https://example.com/notes');
    expect(openURL).toHaveBeenCalledWith('https://example.com/notes');
    // A rejected whole-paragraph link is words, not a Link.
    expect(
      render({children: `[run](${SCRIPT_URL})`}).tree.root.findAllByType(Link),
    ).toHaveLength(0);
  });

  it('autolink="gfm" links bare URLs and emails; off by default', () => {
    const source = 'Visit https://example.com or mail contact@example.com.';
    expect(findAllByRole(render({children: source}).root, 'link')).toHaveLength(
      0,
    );
    const linked = findAllByRole(
      render({children: source, autolink: 'gfm'}).root,
      'link',
    );
    expect(linked.map(node => textContent(node))).toEqual([
      'https://example.com',
      'contact@example.com',
    ]);
  });

  it('lists: list role, bullets hidden, ordered numbers readable from start, tasks as read-only checkboxes', () => {
    const {root} = render({
      children: '- one\n- two\n\n3. three\n4. four\n\n- [x] done',
    });
    expect(findAllByRole(root, 'list')).toHaveLength(3);
    const bullets = root.findAll(
      node =>
        isHost(node) &&
        (node.type as unknown) === 'Text' &&
        textContent(node) === '\u2022',
    );
    expect(bullets).toHaveLength(2);
    for (const bullet of bullets) {
      expect(hostParent(bullet).props.accessibilityElementsHidden).toBe(true);
    }
    expect(findByText(root, '3.')).toBeTruthy();
    expect(findByText(root, '4.')).toBeTruthy();
    const box = findAllByRole(root, 'checkbox');
    expect(box).toHaveLength(1);
    expectAccessible(box[0] as ReactTestInstance, {
      role: 'checkbox',
      state: {checked: true, disabled: true},
    });
  });

  it('nested bullets change glyph per level; loose lists space items wider than tight ones', () => {
    const {root, a} = render({children: '- a\n  - b\n    - c'});
    expect(findByText(root, '\u25E6')).toBeTruthy();
    expect(findByText(root, '\u25AA')).toBeTruthy();
    const listGap = (source: string) =>
      flattenedStyle(
        findAllByRole(
          render({children: source}).root,
          'list',
        )[0] as ReactTestInstance,
      ).gap;
    expect(listGap('- a\n- b')).toBe(a.tokens.space.s1);
    expect(listGap('- a\n\n- b')).toBe(a.tokens.space.s3);
  });

  it('tables: core grid table (square, s2 cells), header in label-size semibold secondary words on no fill, cells aligned logically', () => {
    const {root, a} = render({
      children: '| Name | Count |\n| :--- | ----: |\n| apples | 3 |',
    });
    const header = findByText(root, 'Name');
    // Core Markdown table: TableHeaderCell semibold textSecondary at the label size, no header fill, cells s2 on both axes.
    expect(flattenedStyle(header)).toMatchObject({
      fontWeight: String(a.tokens.font.weight.semibold),
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.label.size,
    });
    expect(
      flattenedStyle(hostParent(hostParent(header))).backgroundColor,
    ).toBeUndefined();
    expect(flattenedStyle(hostParent(header))).toMatchObject({
      paddingHorizontal: a.tokens.space.s2,
      paddingVertical: a.tokens.space.s2,
    });
    expect(flattenedStyle(hostParent(findByText(root, '3'))).alignItems).toBe(
      'flex-end',
    );
    expect(
      flattenedStyle(hostParent(findByText(root, 'apples'))).alignItems,
    ).toBe('flex-start');
  });

  it('blockquote paragraphs take the quote colour through SurroundingText', () => {
    const {root, a} = render({children: '> Tokens decide every value.'});
    expect(
      flattenedStyle(findByText(root, 'Tokens decide every value.')).color,
    ).toBe(a.tokens.color.textSecondary);
  });

  it('images: an image paragraph draws RN Image named by alt; data: and failed loads show the alt words', () => {
    const {tree, root} = render({
      children: '![A chart](https://example.com/chart.png)',
    });
    const image = tree.root.findByType(Image);
    // Content chose the URL: the request carries the platform's no-identity marker.
    expect(image.props.source).toEqual({
      uri: 'https://example.com/chart.png',
      headers: {'X-Astryx-No-Identity': '1'},
    });
    expect(image.props.accessibilityLabel).toBe('A chart');
    act(() =>
      image.props.onLoad({nativeEvent: {source: {width: 200, height: 100}}}),
    );
    expect(flattenedStyle(tree.root.findByType(Image)).aspectRatio).toBe(2);
    act(() => tree.root.findByType(Image).props.onError());
    expect(findByText(root, 'A chart')).toBeTruthy();
    const rejected = render({
      children: '![Inline data](data:image/png;base64,AAAA)',
    });
    expect(rejected.tree.root.findAllByType(Image)).toHaveLength(0);
    expect(findByText(rejected.root, 'Inline data')).toBeTruthy();
    // An image with no alt is decorative.
    expect(
      render({children: '![](https://example.com/x.png)'}).tree.root.findByType(
        Image,
      ).props.accessible,
    ).toBe(false);
  });

  it("images='alt': every image node — block, inline, reference, in a link, a table, a list — draws its alt words and nothing is requested", () => {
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
      const {tree, root} = render({
        images: 'alt',
        children: IMAGE_HEAVY_SOURCE,
      });
      expect(tree.root.findAllByType(Image)).toHaveLength(0);
      const words = textContent(root);
      for (const alt of IMAGE_ALTS) {
        expect(words).toContain(alt);
      }
      expect(getSize).not.toHaveBeenCalled();
      expect(prefetch).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
      // The default keeps loading accepted block images.
      expect(
        render({children: IMAGE_HEAVY_SOURCE}).tree.root.findAllByType(Image)
          .length,
      ).toBeGreaterThan(0);
    } finally {
      getSize.mockRestore();
      prefetch.mockRestore();
      fetchSpy.mockRestore();
    }
  });

  it('contentWidth caps prose at the default 680 and contentAlign places it; code stays full width', () => {
    const {root} = render({children: 'Prose\n\n```\ncode\n```'});
    const [prose, code] = frames(root) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(flattenedStyle(prose)).toMatchObject({
      maxWidth: 680,
      alignSelf: 'flex-start',
    });
    expect(flattenedStyle(code).maxWidth).toBeUndefined();
    const centred = frames(
      render({children: 'Prose', contentWidth: 240, contentAlign: 'center'})
        .root,
    )[0] as ReactTestInstance;
    expect(flattenedStyle(centred)).toMatchObject({
      maxWidth: 240,
      alignSelf: 'center',
    });
  });

  it('density sets the space between blocks', () => {
    const gap = (density: NonNullable<MarkdownProps['density']>) => {
      const {root, a} = render({children: 'a\n\nb', density});
      return {gap: flattenedStyle(root).gap, a};
    };
    const normal = gap('default');
    expect(normal.gap).toBe(normal.a.tokens.space.s4);
    const compact = gap('compact');
    expect(compact.gap).toBe(compact.a.tokens.space.s2);
  });

  it('display="inline" is one RN Text run with spans and reads no block syntax', () => {
    const {root, a} = render({
      children: '# not a heading with **bold**',
      display: 'inline',
    });
    expect(root.type).toBe('Text');
    expect(textContent(root)).toBe('# not a heading with bold');
    expect(findAllByRole(root, 'header')).toHaveLength(0);
    expect(flattenedStyle(root)).toMatchObject({
      fontSize: a.tokens.font.body.size,
      color: a.tokens.color.textPrimary,
    });
  });

  it('isStreaming: blocks that arrive later fade in; text growing in a block does not; Reduce Motion skips it', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const tree = renderWithTheme(view({children: 'First', isStreaming: true}));
    act(() =>
      tree.update(
        themedElement(view({children: 'First block grows', isStreaming: true})),
      ),
    );
    expect(timing).not.toHaveBeenCalled();
    act(() =>
      tree.update(
        themedElement(
          view({children: 'First block grows\n\nSecond', isStreaming: true}),
        ),
      ),
    );
    expect(timing).toHaveBeenCalledTimes(1);
    const second = frames(
      findByTestID(tree.root, 'md'),
    )[1] as ReactTestInstance;
    expect(flattenedStyle(second).opacity).toBe(0);
    act(() => jest.runOnlyPendingTimers());
    act(() => tree.unmount());
    timing.mockClear();
    // Not streaming: nothing fades.
    const still = renderWithTheme(view({children: 'One'}));
    act(() => still.update(themedElement(view({children: 'One\n\nTwo'}))));
    expect(timing).not.toHaveBeenCalled();
    act(() => still.unmount());
    // Reduce Motion: nothing fades.
    const reduced = renderWithTheme(view({children: 'One', isStreaming: true}));
    act(() => fakeAccessibilityInfo.set('reduceMotion', true));
    act(() =>
      reduced.update(
        themedElement(view({children: 'One\n\nTwo', isStreaming: true})),
      ),
    );
    expect(timing).not.toHaveBeenCalled();
    act(() => reduced.unmount());
    timing.mockRestore();
  });

  it('accessibility: the document is not one element; parts read on their own', () => {
    const {root} = render({children: '# Title\n\nBody'});
    expect(root.props.accessible).toBeUndefined();
    expect(root.props.accessibilityLabel).toBeUndefined();
    expect(findAllByRole(root, 'header')).toHaveLength(1);
  });

  it('base props: id → testID + nativeID on the root (block and inline); isHidden hides it', () => {
    expect(render({children: 'x'}).root.props.nativeID).toBe('md');
    expect(render({children: 'x', display: 'inline'}).root.props.nativeID).toBe(
      'md',
    );
    const hidden = render({children: 'x', isHidden: true}).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing, also while streaming', () => {
    const tree = renderWithTheme(view({children: 'One', isStreaming: true}));
    act(() =>
      tree.update(
        themedElement(view({children: 'One\n\nTwo', isStreaming: true})),
      ),
    );
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.unmount());
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      view({children: 'Body **text**\n\n| a | b |\n| - | - |\n| 1 | 2 |'}),
      root => [
        findByText(root, 'Body text'),
        findByText(root, 'a'),
        hostParent(hostParent(findByText(root, 'a'))),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Markdown id="md">{'# Hello\n\n- world'}</Markdown>,
      );
    });
    expect(findByTestID(tree!.root, 'md')).toBeTruthy();
    act(() => tree!.unmount());
  });

  describe('library additions: code Copy and selectable prose', () => {
    const SOURCE =
      '# Title\n\nSee [the docs](https://example.com) now.\n\n- one item\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```ts\nconst a = 1;\n```';

    it('a fenced code block has Copy through the clipboard capability; onCodeCopy gets its text; no engine, no button', async () => {
      const recording = createRecordingPlatform();
      const onCodeCopy = jest.fn();
      const tree = renderWithTheme(
        <recording.Provider>
          {view({children: SOURCE, onCodeCopy})}
        </recording.Provider>,
      );
      expect(tree.root.findByType(CodeBlock).props.hasCopyButton).toBe(true);
      const copy = findAllByRole(tree.root, 'button').find(
        node => node.props.accessibilityLabel === 'Copy code',
      )!;
      await act(async () => press(copy));
      expect(recording.copied).toEqual(['const a = 1;']);
      expect(onCodeCopy).toHaveBeenCalledWith('const a = 1;');
      // Without the platform's clipboard (restored: absent in Jest) no copy button draws.
      recording.restore();
      const bare = renderWithTheme(view({children: SOURCE}));
      expect(
        findAllByRole(bare.root, 'button').filter(
          node => node.props.accessibilityLabel === 'Copy code',
        ),
      ).toHaveLength(0);
    });

    it('isSelectable: paragraphs, headings, list items and table cells are selectable; code lines and plain documents are not', () => {
      const tree = renderWithTheme(
        view({children: SOURCE, isSelectable: true}),
      );
      const selectableWords = tree.root
        .findAll(node => isHost(node) && node.props.selectable === true)
        .map(node => textContent(node));
      expect(selectableWords).toEqual(
        expect.arrayContaining([
          'Title',
          'See the docs now.',
          'one item',
          'A',
          'B',
          '1',
          '2',
        ]),
      );
      expect(selectableWords.some(words => words.includes('const a'))).toBe(
        false,
      );
      const heading = tree.root.findAll(
        node => isHost(node) && node.props.accessibilityRole === 'header',
      )[0]!;
      expect(heading.props.selectable).toBe(true);
      const plain = renderWithTheme(view({children: SOURCE}));
      expect(
        plain.root.findAll(
          node => isHost(node) && node.props.selectable === true,
        ),
      ).toHaveLength(0);
      const inline = renderWithTheme(
        view({
          children: 'Hello *there*',
          display: 'inline',
          isSelectable: true,
        }),
      );
      expect(findByTestID(inline.root, 'md').props.selectable).toBe(true);
    });

    it('isSelectable: a link span opens on a still tap; a hold belongs to the selection and opens nothing', () => {
      // The Jest preset's Text is a plain host: the span's controlled handlers are called in Pressability's order.
      const event = () =>
        ({
          nativeEvent: {
            pageX: 5,
            pageY: 5,
            locationX: 5,
            locationY: 5,
            timestamp: 0,
            touches: [],
            changedTouches: [],
          },
        }) as never;
      const openURL = jest.fn();
      const tree = renderWithTheme(
        view(
          {
            children: 'See [the docs](https://example.com) now.',
            isSelectable: true,
          },
          openURL,
        ),
      );
      const link = () => findAllByRole(tree.root, 'link').filter(isHost)[0]!;
      expect(isPressControlled(link().props.onTouchStart)).toBe(true);
      act(() => {
        link().props.onTouchStart(event());
        link().props.onPressIn(event());
        link().props.onLongPress(event());
        link().props.onPressOut(event());
        link().props.onPress(event());
        link().props.onTouchEnd(event());
      });
      expect(openURL).not.toHaveBeenCalled();
      act(() => {
        link().props.onTouchStart(event());
        link().props.onPressIn(event());
        link().props.onPressOut(event());
        link().props.onPress(event());
        link().props.onTouchEnd(event());
      });
      expect(openURL).toHaveBeenCalledWith('https://example.com');
      const plain = renderWithTheme(
        view({children: 'See [the docs](https://example.com) now.'}),
      );
      expect(
        findAllByRole(plain.root, 'link').filter(isHost)[0]!.props.onLongPress,
      ).toBeUndefined();
    });
  });
});
