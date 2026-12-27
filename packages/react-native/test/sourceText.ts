// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Source-text helpers for tests that read the package's own sources: a read judged by the code around it, never by
 * the physical line it sits on, so a formatter wrapping a statement over lines changes no result.
 */

/** The text with the insides of comments, strings and template literals replaced by spaces (line breaks and length kept). */
export function blankCode(text: string): string {
  const out = text.split('');
  const n = text.length;
  let i = 0;
  const blankTo = (end: number) => {
    for (let k = i; k < end && k < n; k++) {
      if (out[k] !== '\n') {
        out[k] = ' ';
      }
    }
    i = end;
  };
  while (i < n) {
    const ch = text[i]!;
    if (ch === '/' && text[i + 1] === '/') {
      const end = text.indexOf('\n', i);
      blankTo(end < 0 ? n : end);
    } else if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      blankTo(end < 0 ? n : end + 2);
    } else if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < n && text[j] !== ch && !(ch !== '`' && text[j] === '\n')) {
        j += text[j] === '\\' ? 2 : 1;
      }
      i += 1;
      blankTo(j);
      i = j + 1;
    } else {
      i += 1;
    }
  }
  return out.join('');
}

/** Whether a `{` after `before` (the blanked code before it) opens a block: a body or a statement block, not an object or a type. */
function opensBlock(before: string): boolean {
  const code = before.trimEnd();
  return (
    code === '' ||
    /(?:=>|\)|\belse|\btry|\bfinally|\bdo|[;{}])$/.test(code) ||
    /\)\s*:\s*[^;{}=()]*$/.test(code) ||
    /\b(?:class|namespace|module)\s+[^;{}=]*$/.test(code)
  );
}

/**
 * The span of `blanked` (blankCode's output) that holds the code at `index`: its statement, or the JSX attribute value
 * (`onPress={…}`, from the attribute's name) or array element it sits in, whichever is innermost. Objects, calls, parentheses and ternaries are
 * part of the statement; a block (a function body, an `if` body) is not, and a block that closes before the code at
 * `index` ends the statement before it. Returns [start, end).
 */
export function unitAround(blanked: string, index: number): [number, number] {
  const [start, end] = span(blanked, index);
  // Leading blanks and comments (blanked to spaces) are not part of it.
  let from = start;
  while (from < index && /\s/.test(blanked[from]!)) {
    from += 1;
  }
  return [from, end];
}

function span(blanked: string, index: number): [number, number] {
  // The container: the innermost enclosing block, JSX attribute value or array; the file without one.
  let container = -1;
  let kind: 'file' | 'block' | 'jsx' | 'array' = 'file';
  let depth = 0;
  for (let i = index - 1; i >= 0; i--) {
    const ch = blanked[i]!;
    if (ch === ')' || ch === ']' || ch === '}') {
      depth += 1;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      if (depth > 0) {
        depth -= 1;
        continue;
      }
      if (ch === '(') {
        continue;
      }
      if (ch === '[' && /[\w$)\]]\s*$/.test(blanked.slice(0, i))) {
        continue;
      } // an index (`a[i]`), not an array
      if (ch === '[') {
        kind = 'array';
      } else if (/[\w$-]=$/.test(blanked.slice(Math.max(0, i - 2), i))) {
        kind = 'jsx';
      } else if (opensBlock(blanked.slice(0, i))) {
        kind = 'block';
      } else {
        continue;
      } // an object literal or an object type: part of the expression
      container = i;
      break;
    }
  }
  // The separators inside it, at its own depth: `;` and closed blocks for a block or the file, `,` for an array. A JSX
  // attribute's unit starts at its name (`onPress={item.onClick}` hands the press to onPress).
  let start = container + 1;
  if (kind === 'jsx') {
    start = container - 1;
    while (start > 0 && /[\w$-]/.test(blanked[start - 1]!)) {
      start -= 1;
    }
  }
  const openers: boolean[] = []; // per open `{`/`(`/`[` inside the container: whether it opened a block
  for (let i = container + 1; i < blanked.length; i++) {
    const ch = blanked[i]!;
    if (ch === '(' || ch === '[') {
      openers.push(false);
    } else if (ch === '{') {
      openers.push(
        kind !== 'array' && kind !== 'jsx' && opensBlock(blanked.slice(0, i)),
      );
    } else if (ch === ')' || ch === ']' || ch === '}') {
      if (openers.length === 0) {
        return [start, i + (kind === 'jsx' ? 1 : 0)];
      } // the container closes
      const block = openers.pop()!;
      if (
        openers.length === 0 &&
        block &&
        (kind === 'block' || kind === 'file')
      ) {
        if (i >= index) {
          return [start, i + 1];
        }
        start = i + 1;
      }
    } else if (
      openers.length === 0 &&
      ((ch === ';' && kind !== 'array') || (ch === ',' && kind === 'array'))
    ) {
      if (i >= index) {
        return [start, i];
      }
      start = i + 1;
    }
  }
  return [start, blanked.length];
}
