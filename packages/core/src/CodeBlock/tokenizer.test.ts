// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect} from 'vitest';
import {
  tokenize,
  tokenizeAsync,
  tokenizeStreaming,
  flatTokensToLines,
  diffLineKind,
  parseFenceLanguage,
  splitDiffLines,
} from './tokenizer';
import type {TokenLine} from './tokenizer';

describe('tokenize', () => {
  it('starts no Markdown emphasis at a * bullet', () => {
    const code = '* one\n* two *em*\n* three';
    const lines = code.split('\n');
    const strings = tokenize(code, 'markdown').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'string')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([[], ['*em*'], []]);
  });

  it('returns per-line tokens with line-relative offsets', () => {
    const code = 'const x = 1;\nlet y = 2;';
    const result = tokenize(code, 'typescript');

    expect(result.length).toBe(2);

    // Line 0: "const x = 1;"
    const line0 = result[0];
    const constToken = line0.find(t => t.type === 'keyword');
    expect(constToken).toEqual({type: 'keyword', start: 0, end: 5});

    const numToken = line0.find(t => t.type === 'number');
    expect(numToken).toEqual({type: 'number', start: 10, end: 11});

    // Line 1: "let y = 2;"
    const line1 = result[1];
    const letToken = line1.find(t => t.type === 'keyword');
    expect(letToken).toEqual({type: 'keyword', start: 0, end: 3});
  });

  it('starts no HTML string at an apostrophe in text', () => {
    const code =
      "<p>Don't</p>\n<p>cafe\u0301's</p>\n<a href='x' id=\"y\">It's</a>";
    const lines = code.split('\n');
    const strings = tokenize(code, 'html').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'string')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([[], [], ["'x'", '"y"']]);
  });

  it.each(['<p>他说"你好！"然后走了。</p>'])(
    'paints no HTML string for a quotation right after a letter in %s',
    line => {
      const [tokens] = tokenize(`${line}\n<a href="/next">Next</a>`, 'html');
      const painted = tokens.map(t => [t.type, line.slice(t.start, t.end)]);
      expect(painted).toContainEqual(['tag', '</p>']);
      expect(painted.filter(([type]) => type === 'string')).toEqual([]);
    },
  );

  it('ends a quotation that opens an HTML paragraph at its own quote', () => {
    const line = '<p>"Stop!" he said.</p>';
    const [tokens] = tokenize(`${line}\n<a href="/next">Next</a>`, 'html');
    const painted = tokens.map(t => [t.type, line.slice(t.start, t.end)]);
    expect(painted).toContainEqual(['string', '"Stop!"']);
    expect(painted).toContainEqual(['tag', '</p>']);
    expect(painted.filter(([type]) => type === 'string')).toHaveLength(1);
  });

  it('omits default-type tokens (variable for JS)', () => {
    const code = 'const foo = bar;';
    const result = tokenize(code, 'typescript');

    const line = result[0];
    // "foo" would match as function (followed by no parens) then variable
    // "bar" would match as variable — should be omitted
    const variableTokens = line.filter(t => t.type === 'variable');
    expect(variableTokens).toEqual([]);
  });

  it('ends a single-quoted JavaScript string on its line', () => {
    const code = "<p>Don't</p>\nconst s = 'x';\n<p>It's</p>";
    const lines = code.split('\n');
    const strings = tokenize(code, 'tsx').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'string')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([[], ["'x'"], []]);
  });

  it('returns empty array for unknown languages', () => {
    expect(tokenize('hello', 'unknown')).toEqual([]);
  });

  it('reads a triple-quoted Python f-string as one string', () => {
    const code = 'q = f"""a "b" # c"""\nn = 1';
    const lines = code.split('\n');
    const strings = tokenize(code, 'python').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'string')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([['f"""a "b" # c"""'], []]);
  });

  it('starts no bash string at an escaped quote', () => {
    const strings = (code: string) =>
      tokenize(code, 'bash').flatMap((line, i) =>
        line
          .filter(t => t.type === 'string')
          .map(t => code.split('\n')[i].slice(t.start, t.end)),
      );
    expect(strings("echo it\\'s up\nexport A=1\necho 'done'")).toEqual([
      "'done'",
    ]);
    expect(strings('echo \\"a\\" # note\necho "b"')).toEqual(['"b"']);
    // The usual way to put an apostrophe in a single-quoted string.
    expect(strings("echo 'it'\\''s up'\nexport A=1\necho 'done'")).toEqual([
      "'it'",
      "'s up'",
      "'done'",
    ]);
    // An escaped backslash escapes no quote, and inside single quotes a
    // backslash is text.
    expect(strings("echo \\\\'a' 'b\\' c")).toEqual(["'a'", "'b\\'"]);
  });

  it('tokenizes JSON correctly', () => {
    const code = '{"key": "value", "num": 42}';
    const result = tokenize(code, 'json');

    expect(result.length).toBe(1);
    const line = result[0];

    const prop = line.find(t => t.type === 'property');
    expect(prop).toBeDefined();
    expect(code.slice(prop!.start, prop!.end)).toBe('"key"');

    const str = line.find(t => t.type === 'string');
    expect(str).toBeDefined();

    const num = line.find(t => t.type === 'number');
    expect(num).toBeDefined();
    expect(code.slice(num!.start, num!.end)).toBe('42');
  });

  it('starts no PHP comment at an attribute', () => {
    const code = '#[Route("/x")]\nf(); # c';
    const lines = code.split('\n');
    const strings = tokenize(code, 'php').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'comment')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([[], ['# c']]);
  });

  it('handles empty lines', () => {
    const code = 'const a = 1;\n\nconst b = 2;';
    const result = tokenize(code, 'typescript');

    expect(result.length).toBe(3);
    expect(result[1]).toEqual([]); // empty line
  });

  it.each([
    ['ts', 'comment', '/**\n * Return "id" for this\n\n */\nlet a = 1;', 4],
    ['ts', 'string', '`a\n  for ${b}\n`\nlet a = 1;', 3],
    ['python', 'string', '"""Doc\n  for the class\n"""\na = 1', 3],
    ['css', 'comment', '/* a\n color: red */\na { b: c; }', 2],
    ['html', 'comment', '<!-- a\n <b> -->\n<i>x</i>', 2],
    ['go', 'string', '`a\n for\n`\nvar a = 1', 3],
  ])(
    'paints every line of a multi-line %s %s',
    async (language, type, code, painted) => {
      const lines = code.split('\n');
      const result = tokenize(code, language);
      // An end past the line means the token goes on; paint stops at the line.
      expect(
        result
          .slice(0, painted)
          .map((tokens, i) =>
            tokens.map(t => ({...t, end: Math.min(t.end, lines[i].length)})),
          ),
      ).toEqual(
        lines
          .slice(0, painted)
          .map(line =>
            line === '' ? [] : [{type, start: 0, end: line.length}],
          ),
      );
      expect(result[painted].length).toBeGreaterThan(0);
      expect(result[painted].some(t => t.type === type)).toBe(false);

      expect(await tokenizeAsync(code, language)).toEqual(result);
      const streamed: unknown[] = [];
      await tokenizeStreaming(code, language, batch => streamed.push(...batch));
      expect(streamed).toEqual(result);
    },
  );

  it.each([
    ["const a = url.replace(/\\/*$/, '');", 'string'],
    ['const a = url.split(/[/*]/);', 'string'],
    ['const a = s.replace(/`/g, "");', 'string'],
    ['const a = (p) => /^\\/*$/.test(p);', 'string'],
    ['  case /\\/*/:', 'string'],
    ['                    /\\/*/.test(a);', 'string'],
    ['<p>All of src/*.ts here</p>', null],
    ['const a = b / c / d;', null],
    ['  /></p>', null],
    ['<p>{a} / {b} / {c}</p>', null],
  ])('starts no multi-line token in %s', (line, regexType) => {
    const next = 'const x = 1;';
    const code = `${line}\n${next}\n/** doc */ const t = \`\`;`;
    const [first, second] = tokenize(code, 'tsx');
    expect(second).toEqual(tokenize(next, 'tsx')[0]);
    expect(first.some(t => t.type === 'comment')).toBe(false);
    const regex = first.find(t => t.type === 'string' && line[t.start] === '/');
    expect(regex?.type ?? null).toBe(regexType);
  });

  it('keeps a plain quoted string on its line', () => {
    expect(tokenize('x = "a\nfor\nb"', 'python')[1]).toEqual([
      {type: 'keyword', start: 0, end: 3},
    ]);
  });

  it('reads an unquoted CSS url() as a string, not a comment', () => {
    const code = 'a { background: url(https://x.com/a.png); color: red; } // c';
    const tokens = tokenize(code, 'scss')[0].map(t => [
      t.type,
      code.slice(t.start, t.end),
    ]);
    expect(tokens).toContainEqual(['string', 'https://x.com/a.png']);
    expect(tokens).toContainEqual(['property', 'color']);
    expect(tokens.filter(([type]) => type === 'comment')).toEqual([
      ['comment', '// c'],
    ]);
  });

  it('reads a long run of CSS whitespace in time linear in its length', () => {
    // The url() rule looks back for its opener at every position, so an
    // unbounded look back costs time quadratic in a whitespace run.
    const fastest = (code: string) => {
      let best = Infinity;
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        tokenize(code, 'css');
        best = Math.min(best, performance.now() - start);
      }
      return best;
    };
    const blank = Array.from({length: 800}, () => ' '.repeat(50)).join('\n');
    const words = Array.from({length: 800}, () => 'a'.repeat(50)).join('\n');
    // Linear is about 1x the same length of words; quadratic is 50x or more.
    expect(fastest(blank)).toBeLessThan(fastest(words) * 10 + 20);
  });

  it('tokenizes CSS properties', () => {
    const code = 'color: red;';
    const result = tokenize(code, 'css');

    expect(result.length).toBe(1);
    const line = result[0];
    const prop = line.find(t => t.type === 'property');
    expect(prop).toBeDefined();
  });

  it.each([
    ['bash', 'curl https://example.com/#top # fetch', 30],
    ['bash', 'make build;# then deploy', 11],
    ['bash', 'sleep 10 &# in the background', 10],
    ['yaml', 'url: https://example.com/#top # docs', 30],
  ])(
    'starts a %s comment only at a # that begins a word',
    (language, code, commentStart) => {
      const comments = tokenize(code, language)[0].filter(
        t => t.type === 'comment',
      );
      expect(comments).toEqual([
        {type: 'comment', start: commentStart, end: code.length},
      ]);
      expect(tokenize('# note', language)[0]).toEqual([
        {type: 'comment', start: 0, end: 6},
      ]);
    },
  );

  it('starts no YAML string at a quote inside a plain scalar', () => {
    const code =
      "a: don't\nb: 'it''s'\nc: it's\nd: 'C:\\' # dir\ne: say\"hi\"\nf: ['x',\"y\"]";
    const lines = code.split('\n');
    const strings = tokenize(code, 'yaml').map((tokens, i) =>
      tokens
        .filter(t => t.type === 'string')
        .map(t => lines[i].slice(t.start, t.end)),
    );
    expect(strings).toEqual([
      [],
      ["'it''s'"],
      [],
      ["'C:\\'"],
      [],
      ["'x'", '"y"'],
    ]);
  });

  it('handles trailing newline', () => {
    const code = 'const x = 1;\n';
    const result = tokenize(code, 'typescript');
    // Should handle trailing newline (produces an empty last line)
    expect(result.length).toBeGreaterThanOrEqual(1);
  });
});

describe('tokenizeAsync', () => {
  it('returns same result as sync tokenize', async () => {
    const code = 'const x = 1;\nlet y = "hello";';
    const sync = tokenize(code, 'typescript');
    const async_ = await tokenizeAsync(code, 'typescript');

    expect(async_).toEqual(sync);
  });

  it('respects abort signal', async () => {
    const code = 'const x = 1;'.repeat(100);
    const controller = new AbortController();
    controller.abort();

    const result = await tokenizeAsync(code, 'typescript', controller.signal);
    // Should return partial/empty result
    expect(result.length).toBeLessThanOrEqual(
      tokenize(code, 'typescript').length,
    );
  });
});

describe('tokenizeStreaming', () => {
  it('calls onBatch with progressive results', async () => {
    const lines = Array.from({length: 50}, (_, i) => `const x${i} = ${i};`);
    const code = lines.join('\n');
    const batches: {lines: TokenLine[]; startLine: number}[] = [];

    await tokenizeStreaming(code, 'typescript', (batchLines, startLine) => {
      batches.push({lines: batchLines, startLine});
    });

    expect(batches.length).toBeGreaterThanOrEqual(1);

    // All lines should be covered
    const totalLines = batches.reduce((sum, b) => sum + b.lines.length, 0);
    expect(totalLines).toBe(50);

    // Start lines should be monotonically increasing
    for (let i = 1; i < batches.length; i++) {
      expect(batches[i].startLine).toBeGreaterThan(batches[i - 1].startLine);
    }
  });
});

describe('flatTokensToLines', () => {
  it('converts absolute offsets to line-relative', () => {
    const code = 'const x = 1;\nlet y = 2;';
    const flatTokens = [
      {type: 'keyword', start: 0, end: 5}, // "const" in line 0
      {type: 'number', start: 10, end: 11}, // "1" in line 0
      {type: 'keyword', start: 13, end: 16}, // "let" in line 1
      {type: 'number', start: 21, end: 22}, // "2" in line 1
    ];

    const result = flatTokensToLines(flatTokens, code);

    expect(result.length).toBe(2);

    // Line 0 tokens should have offsets relative to line start (0)
    expect(result[0]).toContainEqual({type: 'keyword', start: 0, end: 5});
    expect(result[0]).toContainEqual({type: 'number', start: 10, end: 11});

    // Line 1 tokens should have offsets relative to line start (13)
    expect(result[1]).toContainEqual({type: 'keyword', start: 0, end: 3});
    expect(result[1]).toContainEqual({type: 'number', start: 8, end: 9});
  });
});

describe('diffLineKind', () => {
  it('classifies unified-diff lines by their first character', () => {
    expect(diffLineKind('+added line')).toBe('added');
    expect(diffLineKind('-removed line')).toBe('removed');
    expect(diffLineKind(' context line')).toBe('context');
    expect(diffLineKind('')).toBe('context');
  });

  it('keeps hunk headers out of the change rows; a lone --- or +++ is a change', () => {
    expect(diffLineKind('@@ -1,3 +1,4 @@')).toBe('header');
    expect(diffLineKind('--- a/file.ts')).toBe('removed');
    expect(diffLineKind('+++ b/file.ts')).toBe('added');
    // Lines with no glyph are context, whatever tool wrote them.
    expect(diffLineKind('diff --git a/x b/x')).toBe('context');
    expect(diffLineKind('index 83db48f..bf269f4 100644')).toBe('context');
  });

  it('splits the glyph column from the code the base language sees', () => {
    const {kinds, glyphs, content} = splitDiffLines([
      '@@ -1 +1 @@',
      '-  const a = 1;',
      '+  const a = 2;',
      '   const b = 3;',
      '',
    ]);
    expect(kinds).toEqual(['header', 'removed', 'added', 'context', 'context']);
    expect(glyphs).toEqual(['', '-', '+', ' ', '']);
    expect(content).toEqual([
      '',
      '  const a = 1;',
      '  const a = 2;',
      '  const b = 3;',
      '',
    ]);
  });

  it('treats a ---/+++ pair directly before @@ as a file header anywhere, and keeps unindented context whole', () => {
    const {kinds, glyphs, content} = splitDiffLines([
      '--- a/x.ts',
      '+++ b/x.ts',
      '@@ -1 +1 @@',
      '--x;',
      '---',
      '+++y;',
      'plain',
      '--- a/y.ts',
      '+++ b/y.ts',
      '@@ -1 +1 @@',
      '-old',
    ]);
    expect(kinds).toEqual([
      'header',
      'header',
      'header',
      'removed',
      'removed',
      'added',
      'context',
      'header',
      'header',
      'header',
      'removed',
    ]);
    expect(glyphs.slice(0, 7)).toEqual(['', '', '', '-', '-', '+', '']);
    expect(content.slice(3, 7)).toEqual(['-x;', '--', '++y;', 'plain']);
    // No hunk after the pair: both lines are changes, not headers.
    expect(splitDiffLines(['--- gone', '+++ here', ' same']).kinds).toEqual([
      'removed',
      'added',
      'context',
    ]);
    // A hunk ending in `---i;` / `+++i;` right before the next `@@` is code,
    // not a file header: the header form has a space after the signs.
    expect(
      splitDiffLines(['@@ -1 +1 @@', '---i;', '+++i;', '@@ -9 +9 @@', ' x'])
        .kinds,
    ).toEqual(['header', 'removed', 'added', 'header', 'context']);
    expect(diffLineKind('--- a/x.ts')).toBe('removed');
    expect(diffLineKind('--- a/x.ts', {isFileHeader: true})).toBe('header');
  });

  it('tokenizes the code past the glyph with the base language', () => {
    const {content} = splitDiffLines(['-const a = 1;', '+const a = 2;']);
    const lines = tokenize(content.join('\n'), 'typescript');
    expect(lines[0][0]).toEqual({type: 'keyword', start: 0, end: 5});
    expect(lines[1][0]).toEqual({type: 'keyword', start: 0, end: 5});
  });

  it('reads fence info strings: diff, diff-<lang>, and a plain language (patch is just a language)', () => {
    expect(parseFenceLanguage('diff')).toEqual({
      language: 'plaintext',
      isDiff: true,
    });
    expect(parseFenceLanguage('patch')).toEqual({
      language: 'patch',
      isDiff: false,
    });
    expect(parseFenceLanguage('diff-tsx')).toEqual({
      language: 'tsx',
      isDiff: true,
    });
    expect(parseFenceLanguage('tsx')).toEqual({language: 'tsx', isDiff: false});
    expect(parseFenceLanguage(undefined)).toEqual({
      language: 'plaintext',
      isDiff: false,
    });
  });
});
