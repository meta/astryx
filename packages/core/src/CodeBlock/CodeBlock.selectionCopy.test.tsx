// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CodeBlock.selectionCopy.test.tsx
 * @input Uses vitest, @testing-library/react, CodeBlock and Markdown
 * @output Unit tests for empty lines and for a copy of a selection in the code
 * @position Testing; validates that displayed and copied code is the source
 *   text
 *
 * SYNC: When CodeBlock.tsx changes, update tests to match new behavior
 */

import {afterEach, describe, it, expect, vi} from 'vitest';
import {render, createEvent, fireEvent} from '@testing-library/react';
import {CodeBlock} from './CodeBlock';
import {Markdown} from '../Markdown/Markdown';

const SOURCE = [
  'def a():',
  '    return 1',
  '',
  '',
  'def b():',
  '',
  '    return 2',
].join('\n');

const DIFF = [
  '--- a/x.ts',
  '+++ b/x.ts',
  '@@ -1,4 +1,4 @@',
  ' const a = 1;',
  ' ',
  '-const b = 2;',
  '+const b = 3;',
  '',
  ' export {a};',
].join('\n');

// What a selection of the whole diff holds: every line without its marker.
const DIFF_CODE = [
  '--- a/x.ts',
  '+++ b/x.ts',
  '@@ -1,4 +1,4 @@',
  'const a = 1;',
  '',
  'const b = 2;',
  'const b = 3;',
  '',
  'export {a};',
].join('\n');

const ZERO_WIDTH_SPACE = '\u200b';
const MODES = ['spans', 'ranges'] as const;

function codeOf(container: HTMLElement): HTMLElement {
  const code = container.querySelector<HTMLElement>('pre code');
  if (code == null) {
    throw new Error('no code element');
  }
  return code;
}

/** The element that holds each line's code. */
function lineContents(container: HTMLElement): Element[] {
  return Array.from(codeOf(container).querySelectorAll('[data-line]')).map(
    row => {
      const content = row.lastElementChild;
      if (content == null) {
        throw new Error('a line with no content element');
      }
      return content;
    },
  );
}

/** The text node and offset at a character offset inside an element. */
function textPoint(element: Element, offset: number): [Node, number] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let left = offset;
  for (let node = walker.nextNode(); node != null; node = walker.nextNode()) {
    const length = (node as Text).length;
    if (left <= length) {
      return [node, left];
    }
    left -= length;
  }
  throw new Error(`no text at offset ${offset}`);
}

function select(
  startNode: Node,
  startOffset: number,
  endNode: Node,
  endOffset: number,
): void {
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Fires a copy as a browser does, and returns what the block wrote. */
function copyFrom(target: Element): {
  written: Map<string, string>;
  isDefaultPrevented: boolean;
} {
  const written = new Map<string, string>();
  const event = createEvent.copy(target, {
    clipboardData: {
      setData: (type: string, value: string) => {
        written.set(type, value);
      },
    },
  });
  fireEvent(target, event);
  return {written, isDefaultPrevented: event.defaultPrevented};
}

describe('CodeBlock empty lines', () => {
  for (const highlightMode of MODES) {
    for (const language of ['python', 'plaintext']) {
      it(`holds an empty line open with a line break and no character (${highlightMode} mode, ${language})`, () => {
        const {container} = render(
          <CodeBlock
            code={SOURCE}
            language={language}
            highlightMode={highlightMode}
          />,
        );
        const contents = lineContents(container);
        expect(contents).toHaveLength(7);
        for (const index of [2, 3, 5]) {
          expect(contents[index].textContent).toBe('');
          expect(contents[index].querySelector('br')).not.toBeNull();
        }
        expect(contents[0].querySelector('br')).toBeNull();
        expect(codeOf(container).textContent).toBe(SOURCE.split('\n').join(''));
      });
    }
  }

  it('keeps the text of a diff free of added characters', () => {
    const {container} = render(
      <CodeBlock code={DIFF} language="typescript" isDiff />,
    );
    const contents = lineContents(container);
    expect(contents[4].querySelector('br')).not.toBeNull();
    expect(contents[7].querySelector('br')).not.toBeNull();
    expect(codeOf(container).textContent).not.toContain(ZERO_WIDTH_SPACE);
  });

  it('renders a Markdown fence with empty lines the same way', () => {
    const {container} = render(
      <Markdown>{'```python\n' + SOURCE + '\n```'}</Markdown>,
    );
    const contents = lineContents(container);
    expect(contents[2].querySelector('br')).not.toBeNull();
    expect(codeOf(container).textContent).not.toContain(ZERO_WIDTH_SPACE);
  });
});

describe('CodeBlock copy of a selection inside the code', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  for (const highlightMode of MODES) {
    it(`writes the whole source for a selection of every line (${highlightMode} mode)`, () => {
      const onCopy = vi.fn();
      const {container} = render(
        <CodeBlock
          code={SOURCE}
          language="python"
          highlightMode={highlightMode}
          onCopy={onCopy}
        />,
      );
      const contents = lineContents(container);
      const last = contents[contents.length - 1];
      select(contents[0], 0, last, last.childNodes.length);

      const {written, isDefaultPrevented} = copyFrom(contents[0]);

      expect(written.get('text/plain')).toBe(SOURCE);
      expect(written.get('text/html')).toBe(
        `<pre><code>${SOURCE}</code></pre>`,
      );
      expect(isDefaultPrevented).toBe(true);
      // `onCopy` reports the copy control, not a selection copy.
      expect(onCopy).not.toHaveBeenCalled();
    });

    it(`writes only the selected part of the first and last line (${highlightMode} mode)`, () => {
      const {container} = render(
        <CodeBlock
          code={SOURCE}
          language="python"
          highlightMode={highlightMode}
        />,
      );
      const contents = lineContents(container);
      select(...textPoint(contents[0], 4), ...textPoint(contents[6], 4));

      const {written} = copyFrom(contents[0]);

      expect(written.get('text/plain')).toBe(
        'a():\n    return 1\n\n\ndef b():\n\n    ',
      );
    });
  }

  it('keeps each empty line when the selection starts and ends on one', () => {
    const {container} = render(<CodeBlock code={SOURCE} language="python" />);
    const contents = lineContents(container);
    select(contents[2], 0, contents[5], 0);

    const {written} = copyFrom(contents[2]);

    expect(written.get('text/plain')).toBe('\n\ndef b():\n');
  });

  it('writes the code of a diff without its markers', () => {
    const {container} = render(
      <CodeBlock code={DIFF} language="typescript" isDiff />,
    );
    const rows = codeOf(container).querySelectorAll('[data-line]');
    const lastRow = rows[rows.length - 1];
    // From before the first marker to after the last line's code.
    select(rows[0], 0, lastRow, lastRow.childNodes.length);

    const {written} = copyFrom(rows[0]);

    expect(written.get('text/plain')).toBe(DIFF_CODE);
  });

  it('joins lines that render in separate chunks', () => {
    const lines = Array.from({length: 131}, (_, i) =>
      i % 7 === 3 ? '' : `line ${i}`,
    );
    const {container} = render(<CodeBlock code={lines.join('\n')} />);
    const contents = lineContents(container);
    const last = contents[contents.length - 1];
    select(contents[0], 0, last, last.childNodes.length);

    const {written} = copyFrom(contents[0]);

    expect(written.get('text/plain')).toBe(lines.join('\n'));
  });

  it('escapes markup in the preformatted copy and not in the plain text', () => {
    const source = 'if (a < b && c > d) {\n\n}';
    const {container} = render(<CodeBlock code={source} />);
    const contents = lineContents(container);
    select(contents[0], 0, contents[2], contents[2].childNodes.length);

    const {written} = copyFrom(contents[0]);

    expect(written.get('text/plain')).toBe(source);
    expect(written.get('text/html')).toBe(
      '<pre><code>if (a &lt; b &amp;&amp; c &gt; d) {\n\n}</code></pre>',
    );
  });

  it('leaves a selection that starts outside the code to the browser', () => {
    const {container} = render(
      <div>
        <p>Text before.</p>
        <CodeBlock code={SOURCE} language="python" />
      </div>,
    );
    const before = container.querySelector('p')?.firstChild;
    if (before == null) {
      throw new Error('no text before the block');
    }
    const contents = lineContents(container);
    select(before, 2, ...textPoint(contents[6], 4));

    const {written, isDefaultPrevented} = copyFrom(contents[0]);

    expect(written.size).toBe(0);
    expect(isDefaultPrevented).toBe(false);
  });

  it('reads a selection inside an open shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({mode: 'open'});
    const mount = document.createElement('div');
    shadow.appendChild(mount);
    const {unmount} = render(<CodeBlock code={SOURCE} language="python" />, {
      container: mount,
    });
    const contents = lineContents(mount);
    const last = contents[contents.length - 1];
    // A browser reports a selection in a shadow root as one around the host.
    // It gives the real ends only to a caller that names the root.
    const aroundHost = document.createRange();
    aroundHost.selectNode(host);
    const inside = new StaticRange({
      startContainer: contents[0],
      startOffset: 0,
      endContainer: last,
      endOffset: last.childNodes.length,
    });
    vi.spyOn(window, 'getSelection').mockReturnValue({
      isCollapsed: false,
      rangeCount: 1,
      getRangeAt: () => aroundHost,
      getComposedRanges: (options?: {shadowRoots?: ShadowRoot[]}) =>
        options?.shadowRoots?.includes(shadow) === true
          ? [inside]
          : [new StaticRange(aroundHost)],
    } as unknown as Selection);

    const {written, isDefaultPrevented} = copyFrom(contents[0]);

    expect(written.get('text/plain')).toBe(SOURCE);
    expect(isDefaultPrevented).toBe(true);
    unmount();
    host.remove();
  });

  it('leaves a selection that ends after the code to the browser', () => {
    const {container} = render(
      <div>
        <CodeBlock code={SOURCE} language="python" />
        <p>Text after.</p>
      </div>,
    );
    const after = container.querySelector('p')?.firstChild;
    if (after == null) {
      throw new Error('no text after the block');
    }
    const contents = lineContents(container);
    select(...textPoint(contents[0], 4), after, 4);

    const {written, isDefaultPrevented} = copyFrom(contents[0]);

    expect(written.size).toBe(0);
    expect(isDefaultPrevented).toBe(false);
  });

  for (const reader of ['composed ranges', 'ranges'] as const) {
    it(`leaves a selection of several ranges to the browser (read as ${reader})`, () => {
      const {container} = render(<CodeBlock code={SOURCE} language="python" />);
      const contents = lineContents(container);
      const first = document.createRange();
      first.selectNodeContents(contents[0]);
      const second = document.createRange();
      second.selectNodeContents(contents[4]);
      const ranges = [first, second];
      vi.spyOn(window, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: ranges.length,
        getRangeAt: (index: number) => ranges[index],
        ...(reader === 'composed ranges'
          ? {
              getComposedRanges: () =>
                ranges.map(range => new StaticRange(range)),
            }
          : {}),
      } as unknown as Selection);

      const {written, isDefaultPrevented} = copyFrom(contents[0]);

      expect(written.size).toBe(0);
      expect(isDefaultPrevented).toBe(false);
    });
  }

  it('leaves a copy that another handler took', () => {
    const {container} = render(<CodeBlock code={SOURCE} language="python" />);
    const contents = lineContents(container);
    const last = contents[contents.length - 1];
    select(contents[0], 0, last, last.childNodes.length);
    container.querySelector('pre')?.addEventListener('copy', event => {
      event.clipboardData?.setData('text/plain', 'the page wrote this');
      event.preventDefault();
    });

    const {written} = copyFrom(contents[0]);

    expect(written.get('text/plain')).toBe('the page wrote this');
    expect(written.has('text/html')).toBe(false);
  });

  it('leaves a copy event that has no clipboard', () => {
    const {container} = render(<CodeBlock code={SOURCE} language="python" />);
    const contents = lineContents(container);
    const last = contents[contents.length - 1];
    select(contents[0], 0, last, last.childNodes.length);
    const onError = vi.fn();
    window.addEventListener('error', onError);
    const event = createEvent.copy(contents[0]);

    fireEvent(contents[0], event);
    window.removeEventListener('error', onError);

    expect(onError).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves a copy with no selected code to the browser', () => {
    const {container} = render(<CodeBlock code={SOURCE} language="python" />);
    const contents = lineContents(container);

    select(...textPoint(contents[0], 2), ...textPoint(contents[0], 2));
    const collapsed = copyFrom(contents[0]);
    expect(collapsed.written.size).toBe(0);
    expect(collapsed.isDefaultPrevented).toBe(false);

    // Only the line break element of one empty line.
    select(contents[2], 0, contents[2], 1);
    const emptyLine = copyFrom(contents[2]);
    expect(emptyLine.written.size).toBe(0);
    expect(emptyLine.isDefaultPrevented).toBe(false);
  });
});
