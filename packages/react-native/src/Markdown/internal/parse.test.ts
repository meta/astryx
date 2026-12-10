// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's Markdown parser (internal/parse.ts, internal/inline.ts). These tests check the tree it builds from
 * a source string; drawing is covered in Markdown.test.tsx.
 */
import {MAX_EMPHASIS_DEPTH, plainText, type InlineNode} from './inline';
import {
  MAX_BLOCK_DEPTH,
  parseInlineMarkdown,
  parseMarkdown,
  type BlockNode,
} from './parse';

const inline = (source: string, autolink?: 'gfm') =>
  parseInlineMarkdown(source, {autolink});
const text = (value: string): InlineNode => ({type: 'text', value});

describe('Markdown parser — blocks', () => {
  it('reads ATX and setext headings, with closing hashes removed and # needing a space', () => {
    expect(
      parseMarkdown('# One #\n## Two\n###### Six\n####### Seven\n#hashtag'),
    ).toEqual([
      {type: 'heading', depth: 1, children: [text('One')]},
      {type: 'heading', depth: 2, children: [text('Two')]},
      {type: 'heading', depth: 6, children: [text('Six')]},
      {
        type: 'paragraph',
        children: [
          text('####### Seven'),
          {type: 'softbreak'},
          text('#hashtag'),
        ],
      },
    ]);
    expect(parseMarkdown('Title\n=====\n\nSub\n---')).toEqual([
      {type: 'heading', depth: 1, children: [text('Title')]},
      {type: 'heading', depth: 2, children: [text('Sub')]},
    ]);
  });

  it('separates paragraphs by blank lines and keeps soft and hard breaks', () => {
    expect(parseMarkdown('one\ntwo  \nthree\\\nfour\n\nnext')).toEqual([
      {
        type: 'paragraph',
        children: [
          text('one'),
          {type: 'softbreak'},
          text('two'),
          {type: 'break'},
          text('three'),
          {type: 'break'},
          text('four'),
        ],
      },
      {type: 'paragraph', children: [text('next')]},
    ]);
  });

  it('reads fenced code (backticks and tildes, info word, unclosed to the end) and indented code', () => {
    expect(
      parseMarkdown('```ts title="x"\nconst a = 1;\n\n  b();\n```'),
    ).toEqual([
      {type: 'code', language: 'ts', value: 'const a = 1;\n\n  b();'},
    ]);
    expect(parseMarkdown('~~~\n```\n~~~')).toEqual([
      {type: 'code', language: undefined, value: '```'},
    ]);
    expect(parseMarkdown('```js\nstill streaming')).toEqual([
      {type: 'code', language: 'js', value: 'still streaming'},
    ]);
    expect(parseMarkdown('    indented\n\n      deeper\n\npara')).toEqual([
      {type: 'code', language: undefined, value: 'indented\n\n  deeper'},
      {type: 'paragraph', children: [text('para')]},
    ]);
    expect(parseMarkdown('\tTabbed')).toEqual([
      {type: 'code', language: undefined, value: 'Tabbed'},
    ]);
  });

  it('reads thematic breaks in all three characters and prefers them over list items', () => {
    expect(parseMarkdown('***\n- - -\n___')).toEqual([
      {type: 'thematicBreak'},
      {type: 'thematicBreak'},
      {type: 'thematicBreak'},
    ]);
  });

  it('reads blockquotes with nested blocks and lazy continuation', () => {
    expect(parseMarkdown('> # Quote\n> body\nlazy\n>\n> > inner')).toEqual([
      {
        type: 'blockquote',
        children: [
          {type: 'heading', depth: 1, children: [text('Quote')]},
          {
            type: 'paragraph',
            children: [text('body'), {type: 'softbreak'}, text('lazy')],
          },
          {
            type: 'blockquote',
            children: [{type: 'paragraph', children: [text('inner')]}],
          },
        ],
      },
    ]);
  });

  it('reads bullet and ordered lists, start numbers, delimiters, nesting and tight vs loose', () => {
    const [tight, ordered] = parseMarkdown(
      '- a\n- b\n  - c\n\n3) three\n4) four',
    ) as [
      Extract<BlockNode, {type: 'list'}>,
      Extract<BlockNode, {type: 'list'}>,
    ];
    expect(tight).toMatchObject({type: 'list', ordered: false, isTight: true});
    expect(tight.items).toHaveLength(2);
    expect(tight.items[1]?.children[1]).toMatchObject({
      type: 'list',
      items: [{children: [{type: 'paragraph', children: [text('c')]}]}],
    });
    expect(ordered).toMatchObject({
      type: 'list',
      ordered: true,
      start: 3,
      delimiter: ')',
      isTight: true,
    });
    expect(parseMarkdown('- a\n\n- b')[0]).toMatchObject({
      type: 'list',
      isTight: false,
    });
    expect(parseMarkdown('- a\n\n  more')[0]).toMatchObject({
      type: 'list',
      isTight: false,
      items: [{children: [{type: 'paragraph'}, {type: 'paragraph'}]}],
    });
    // A different bullet character starts a new list.
    expect(parseMarkdown('- a\n+ b')).toHaveLength(2);
  });

  it('reads GFM task items', () => {
    expect(
      parseMarkdown('- [x] done\n- [ ] todo\n- [X] Done\n- plain')[0],
    ).toMatchObject({
      items: [
        {checked: true},
        {checked: false},
        {checked: true},
        {checked: null},
      ],
    });
  });

  it('only lets an ordered list that starts at 1 interrupt a paragraph', () => {
    expect(parseMarkdown('The year\n1999. was long')).toEqual([
      {
        type: 'paragraph',
        children: [
          text('The year'),
          {type: 'softbreak'},
          text('1999. was long'),
        ],
      },
    ]);
    expect(parseMarkdown('Steps\n1. one')[1]).toMatchObject({
      type: 'list',
      ordered: true,
    });
  });

  it('reads GFM tables with alignment, escaped pipes and padded rows', () => {
    expect(
      parseMarkdown('| a | b | c |\n|:-|:-:|-:|\n| 1 | 2 \\| 3 |\n\nafter'),
    ).toEqual([
      {
        type: 'table',
        align: ['start', 'center', 'end'],
        header: [[text('a')], [text('b')], [text('c')]],
        rows: [[[text('1')], [text('2 | 3')], []]],
      },
      {type: 'paragraph', children: [text('after')]},
    ]);
    // A delimiter row with a different cell count is not a table.
    expect(parseMarkdown('| a | b |\n| - |')[0]).toMatchObject({
      type: 'paragraph',
    });
  });

  it('keeps HTML blocks as written text, never markup', () => {
    expect(
      parseMarkdown(
        '<div class="x">*not emphasis*</div>\n<script>alert(1)</script>\n\nafter',
      ),
    ).toEqual([
      {
        type: 'html',
        value: '<div class="x">*not emphasis*</div>\n<script>alert(1)</script>',
      },
      {type: 'paragraph', children: [text('after')]},
    ]);
  });

  it('reads link reference definitions anywhere and resolves full, collapsed and shortcut references', () => {
    const [paragraph] = parseMarkdown(
      '[full][Docs] [docs][] [docs]\n\n[docs]: <https://example.com/docs> "The docs"',
    );
    expect(paragraph).toEqual({
      type: 'paragraph',
      children: [
        {
          type: 'link',
          href: 'https://example.com/docs',
          title: 'The docs',
          children: [text('full')],
        },
        text(' '),
        {
          type: 'link',
          href: 'https://example.com/docs',
          title: 'The docs',
          children: [text('docs')],
        },
        text(' '),
        {
          type: 'link',
          href: 'https://example.com/docs',
          title: 'The docs',
          children: [text('docs')],
        },
      ],
    });
    expect(parseMarkdown('[missing]')).toEqual([
      {type: 'paragraph', children: [text('[missing]')]},
    ]);
  });

  it('normalises line endings and NUL, and reads deep containers as text past the depth limit', () => {
    expect(parseMarkdown('a\r\nb\rc\u0000')).toEqual([
      {
        type: 'paragraph',
        children: [
          text('a'),
          {type: 'softbreak'},
          text('b'),
          {type: 'softbreak'},
          text('c\uFFFD'),
        ],
      },
    ]);
    const deep = parseMarkdown('>'.repeat(MAX_BLOCK_DEPTH + 10) + ' x');
    let levels = 0;
    let node: BlockNode | undefined = deep[0];
    while (node?.type === 'blockquote') {
      levels += 1;
      node = node.children[0];
    }
    expect(levels).toBe(MAX_BLOCK_DEPTH);
    expect(node?.type).toBe('paragraph');
  });
});

describe('Markdown parser — inline', () => {
  it('pairs emphasis and strong as CommonMark does, with *** as strong around emphasis (core)', () => {
    expect(inline('*see **bold** more*')).toEqual([
      {
        type: 'emphasis',
        children: [
          text('see '),
          {type: 'strong', children: [text('bold')]},
          text(' more'),
        ],
      },
    ]);
    expect(inline('***both***')).toEqual([
      {
        type: 'strong',
        children: [{type: 'emphasis', children: [text('both')]}],
      },
    ]);
    expect(inline('__strong__ _em_ snake_case_word')).toEqual([
      {type: 'strong', children: [text('strong')]},
      text(' '),
      {type: 'emphasis', children: [text('em')]},
      text(' snake_case_word'),
    ]);
    expect(inline('a * b * c')).toEqual([text('a * b * c')]);
    expect(inline('*a **b*')).toEqual([
      text('*a *'),
      {type: 'emphasis', children: [text('b')]},
    ]);
    expect(inline('**unclosed')).toEqual([text('**unclosed')]);
  });

  it('applies the rule of three', () => {
    expect(inline('*foo**bar**baz*')).toEqual([
      {
        type: 'emphasis',
        children: [
          text('foo'),
          {type: 'strong', children: [text('bar')]},
          text('baz'),
        ],
      },
    ]);
  });

  it('reads GFM strikethrough with one or two tildes, matching lengths only', () => {
    expect(inline('~~gone~~ ~one~ ~~mismatch~ ~~~three~~~')).toEqual([
      {type: 'delete', children: [text('gone')]},
      text(' '),
      {type: 'delete', children: [text('one')]},
      text(' ~~mismatch~ ~~~three~~~'),
    ]);
  });

  it('keeps emphasis nested past the limit as written text', () => {
    // Each ** pair adds one strong level: 2 × (limit + 10) asterisks nest past the limit.
    const run = '*'.repeat(2 * (MAX_EMPHASIS_DEPTH + 10));
    const nodes = inline(`${run}x${run}`);
    expect(plainText(nodes)).toContain('**');
    let levels = 0;
    let current: InlineNode | undefined = nodes.find(
      node => node.type === 'strong',
    );
    while (current?.type === 'strong') {
      levels += 1;
      current = current.children[0];
    }
    expect(levels).toBe(MAX_EMPHASIS_DEPTH);
    expect(plainText(inline(`${'**'.repeat(10)}x${'**'.repeat(10)}`))).toBe(
      'x',
    );
  });

  it('reads code spans: longer runs, one stripped space, line endings as spaces, no markup inside', () => {
    expect(inline('`a` `` b`c `` ` *x* ` `\nline\n` `unclosed')).toEqual([
      {type: 'code', value: 'a'},
      text(' '),
      {type: 'code', value: 'b`c'},
      text(' '),
      {type: 'code', value: '*x*'},
      text(' '),
      {type: 'code', value: 'line'},
      text(' `unclosed'),
    ]);
  });

  it('reads backslash escapes and character references', () => {
    expect(
      inline('\\*lit\\* \\a &copy; &#169; &#xA9; &#0; &bogus; &amp'),
    ).toEqual([text('*lit* \\a © © © \uFFFD &bogus; &amp')]);
  });

  it('keeps a bare ! as text: only ![ may start an image (it was read as a line break, "up! This" drew "up This")', () => {
    expect(inline('Heads up! This works.')).toEqual([
      text('Heads up! This works.'),
    ]);
    expect(inline('Wow!! Really!')).toEqual([text('Wow!! Really!')]);
    expect(inline('!')).toEqual([text('!')]);
    expect(inline('done!\nnext')).toEqual([
      text('done!'),
      {type: 'softbreak'},
      text('next'),
    ]);
    expect(inline('Look! ![a chart](c.png) ![not an image')).toEqual([
      text('Look! '),
      {type: 'image', src: 'c.png', alt: 'a chart'},
      text(' ![not an image'),
    ]);
  });

  it('reads inline links and images with titles, angle destinations and balanced parentheses', () => {
    expect(
      inline(
        '[a *b*](https://x.example/p_(1) "T") ![alt *text*](<img one.png> \'I\')',
      ),
    ).toEqual([
      {
        type: 'link',
        href: 'https://x.example/p_(1)',
        title: 'T',
        children: [text('a '), {type: 'emphasis', children: [text('b')]}],
      },
      text(' '),
      {type: 'image', src: 'img one.png', alt: 'alt text', title: 'I'},
    ]);
    expect(inline('[not a link] (x)')).toEqual([text('[not a link] (x)')]);
    expect(inline('[outer [inner](b)](a)')).toEqual([
      {type: 'link', href: 'a', children: [text('outer [inner](b)')]},
    ]);
  });

  it('reads angle autolinks and keeps raw HTML as written text', () => {
    expect(
      inline(
        '<https://a.example/x?y=1> <mailto:a@b.c> <me@example.org> <b>bold</b> <img src=x onerror=alert(1)>',
      ),
    ).toEqual([
      {
        type: 'link',
        href: 'https://a.example/x?y=1',
        children: [text('https://a.example/x?y=1')],
      },
      text(' '),
      {type: 'link', href: 'mailto:a@b.c', children: [text('mailto:a@b.c')]},
      text(' '),
      {
        type: 'link',
        href: 'mailto:me@example.org',
        children: [text('me@example.org')],
      },
      text(' <b>bold</b> <img src=x onerror=alert(1)>'),
    ]);
  });

  it('applies GFM literal autolinks only when asked, trimming trailing punctuation and unbalanced parentheses', () => {
    const source =
      'Visit https://example.com. or www.example.com/a_(b)) or contact@example.com. (https://x.io) `https://code.example` [l](https://y.example)';
    expect(inline(source).filter(node => node.type === 'link')).toHaveLength(1);
    expect(inline(source, 'gfm')).toEqual([
      text('Visit '),
      {
        type: 'link',
        href: 'https://example.com',
        children: [text('https://example.com')],
      },
      text('. or '),
      {
        type: 'link',
        href: 'http://www.example.com/a_(b)',
        children: [text('www.example.com/a_(b)')],
      },
      text(') or '),
      {
        type: 'link',
        href: 'mailto:contact@example.com',
        children: [text('contact@example.com')],
      },
      text('. ('),
      {type: 'link', href: 'https://x.io', children: [text('https://x.io')]},
      text(') '),
      {type: 'code', value: 'https://code.example'},
      text(' '),
      {type: 'link', href: 'https://y.example', children: [text('l')]},
    ]);
    expect(
      inline('foo@bar_ and xwww.example.com and a.b@c', 'gfm').some(
        node => node.type === 'link',
      ),
    ).toBe(false);
  });

  it('plainText reads the words of a tree', () => {
    expect(plainText(inline('**a** `b` ![c](d) [e](f)\ng'))).toBe('a b c e g');
  });
});
