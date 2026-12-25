// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  RENDER_WRITE_EXCEPTIONS,
  SHARED_OWNERS,
  addsDocumentListener,
  authoredChurn,
  changesetFindings,
  effectBody,
  effectFindings,
  mergeFindings,
  PROVENANCE_BASELINE_FIX,
  provenanceBaselineCheck,
  recordGapFindings,
  sharedOwnerFindings,
} from './pre-review-findings.mjs';
import {readDiff} from './review-diff.mjs';

const repoRoot = path.resolve(import.meta.dirname, '../..');

/** A unified diff that adds `added` and removes `removed` lines in `file`. */
function diffOf(file, added, removed = []) {
  return [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -1,${removed.length} +1,${added.length} @@`,
    ...removed.map(line => `-${line}`),
    ...added.map(line => `+${line}`),
  ].join('\n');
}

const churnOf = diff => readDiff(diff).churnByFile;

function addedLinesOf(file, lines) {
  return readDiff(diffOf(file, lines)).addedLines;
}

const lines = count => Array.from({length: count}, (_, i) => `line ${i}`);

describe('authoredChurn', () => {
  it('counts files, added lines and removed lines', () => {
    expect(authoredChurn(churnOf(diffOf('a.ts', lines(3), lines(2))))).toEqual({
      files: 1,
      added: 3,
      removed: 2,
    });
  });

  it('leaves out lockfiles, snapshots, and generated files', () => {
    const diff = [
      diffOf('pnpm-lock.yaml', lines(50)),
      diffOf('packages/core/src/__snapshots__/A.test.tsx.snap', lines(40)),
      diffOf('packages/core/src/data.generated.ts', lines(30)),
      diffOf('packages/core/src/A/A.tsx', lines(7)),
    ].join('\n');
    expect(
      authoredChurn(churnOf(diff), file => file.endsWith('.generated.ts')),
    ).toEqual({files: 1, added: 7, removed: 0});
  });

  it('counts a removed line that starts with dashes', () => {
    expect(authoredChurn(churnOf(diffOf('a.md', ['++ b'], ['-- a'])))).toEqual({
      files: 1,
      added: 1,
      removed: 1,
    });
  });
});

describe('sharedOwnerFindings', () => {
  const file = 'packages/core/src/Slider/useThumb.ts';

  it('flags each concern Core owns, with its owner', () => {
    const findings = sharedOwnerFindings(
      addedLinesOf(file, [
        'const observer = new ResizeObserver(measure);',
        "doc?.addEventListener('selectstart', block, true);",
        'const Observer = node.ownerDocument.defaultView?.ResizeObserver;',
        'const warnedTriggers = new WeakSet<Element>();',
        'const host = (parent as ShadowRoot).host;',
      ]),
    );
    expect(findings.map(f => [f.line, f.fix.split('`')[1]])).toEqual([
      [1, 'observeResize'],
      [2, 'subscribeInput'],
      [3, 'observeResize'],
      [4, 'useDevWarning'],
      [5, 'parentAcrossShadow'],
    ]);
    expect(findings.every(f => f.item === 'i')).toBe(true);
  });

  it('skips element listeners, comments, owners, tests, and other packages', () => {
    expect(
      sharedOwnerFindings([
        ...addedLinesOf(file, [
          "element.addEventListener('pointerdown', onDown);",
          '// A new ResizeObserver here would duplicate observeResize.',
          'const warned = useRef(false);',
          'const shadow = tree instanceof ShadowRoot ? tree : null;',
          'if (node.nodeType === 11) return host;',
        ]),
        ...addedLinesOf('packages/core/src/utils/sharedResizeObserver.ts', [
          'observer = new ResizeObserver(notify);',
        ]),
        ...addedLinesOf('packages/core/src/Slider/Slider.test.tsx', [
          'const observer = new ResizeObserver(measure);',
        ]),
        ...addedLinesOf('packages/lab/src/Thing/Thing.tsx', [
          "window.addEventListener('resize', measure);",
        ]),
      ]),
    ).toEqual([]);
  });

  it('reads a document or window receiver in its usual spellings', () => {
    for (const text of [
      "document.addEventListener('keydown', onKey);",
      "node.ownerDocument.addEventListener('pointerup', onUp);",
      "view?.addEventListener('blur', onBlur);",
      "getWindow(node).addEventListener('scroll', onScroll);",
      "(node.ownerDocument ?? document).addEventListener('click', onClick);",
    ]) {
      expect(addsDocumentListener(text)).toBe(true);
    }
    for (const text of [
      "button.addEventListener('click', onClick);",
      "window.visualViewport?.addEventListener('resize', onResize);",
    ]) {
      expect(addsDocumentListener(text)).toBe(false);
    }
  });

  it('names owners that exist in Core', () => {
    for (const {owner, path: ownerPath} of SHARED_OWNERS) {
      const source = fs.readFileSync(path.join(repoRoot, ownerPath), 'utf8');
      expect(source).toMatch(new RegExp(`export function ${owner}\\b`));
    }
  });
});

describe('effectFindings', () => {
  // The scanning cases run outside Core and Lab, where the INV3 note rule
  // applies; inside, CI's INV3a rule decides (its own case below).
  const file = 'packages/richtext/src/internal/useSync.ts';
  const outside = file;
  const core = 'packages/core/src/Tooltip/useTooltip.ts';

  function findingsFor(source, at = file) {
    const sourceLines = source.split('\n');
    return effectFindings(addedLinesOf(at, sourceLines), name =>
      name === at ? source : null,
    ).map(f => [f.line, f.rule]);
  }

  it('flags a new Effect with no note outside Core and Lab', () => {
    expect(
      findingsFor(
        [
          'useEffect(() => {',
          '  return subscribe(onChange);',
          '}, [onChange]);',
        ].join('\n'),
        outside,
      ),
    ).toEqual([
      [1, 'The new Effect has no note that names the system it syncs'],
    ]);
  });

  it("judges a Core or Lab Effect by CI's rule: no Effect in a component, INV3a's reason above a hook's", () => {
    const reason =
      '// Effect: synchronizes the document title. Not a callback, ref callback or CSS because the title lives outside React.';
    expect(
      findingsFor(
        [
          'export function useTitle(title) {',
          '  // Syncs the title.',
          '  useEffect(() => {',
          '    document.title = title;',
          '  }, [title]);',
          `  ${reason}`,
          '  useLayoutEffect(() => {',
          '    document.title = title;',
          '  }, [title]);',
          '}',
        ].join('\n'),
        core,
      ),
    ).toEqual([[3, 'The new Effect has no reason comment directly above it']]);
    expect(
      findingsFor(
        [
          'export function Button() {',
          `  ${reason}`,
          '  useEffect(() => {});',
          '  return <button />;',
          '}',
        ].join('\n'),
        'packages/core/src/Button/Button.tsx',
      ),
    ).toEqual([[3, 'The Effect is in a component file']]);
  });

  it("finds a Core component's aliased Effect, and names a ref copy before the component rule", () => {
    expect(
      findingsFor(
        [
          "import {useEffect as useMount} from 'react';",
          'export function Button() {',
          '  useMount(() => {});',
          '  useLayoutEffect(() => {',
          '    onPanRef.current = onPan;',
          '  });',
          '  return <button />;',
          '}',
        ].join('\n'),
        'packages/core/src/Button/Button.tsx',
      ),
    ).toEqual([
      [3, 'The Effect is in a component file'],
      [4, 'The Effect only copies a value into a ref'],
    ]);
  });

  it('accepts a note above the Effect or at the top of its body outside Core and Lab', () => {
    expect(
      findingsFor(
        [
          '// Syncs the open state to the browser popover.',
          '// eslint-disable-next-line react-hooks/exhaustive-deps',
          'useLayoutEffect(() => {',
          '  popover.togglePopover(isOpen);',
          '}, [isOpen]);',
          '',
          'useEffect(() => {',
          '  // Subscribes to the document input stream.',
          '  return subscribe(onChange);',
          '}, [onChange]);',
        ].join('\n'),
        outside,
      ),
    ).toEqual([]);
  });

  it('flags an Effect of any kind that only copies a value into a ref', () => {
    const copy = 'The Effect only copies a value into a ref';
    expect(
      findingsFor(
        [
          '// Keeps the committed handler for the gesture callbacks.',
          'useIsomorphicLayoutEffect(() => {',
          '  onPanRef.current = onPan;',
          '});',
          'useInsertionEffect(() => {',
          '  // Keeps the committed getter for the key handlers.',
          '  getPartsRef.current = props.getParts;',
          '});',
          '// Keeps the latest handler.',
          'useEffect(() => {',
          '  onChangeRef.current = onChange;',
          '});',
        ].join('\n'),
      ),
    ).toEqual([
      [2, copy],
      [5, copy],
      [10, copy],
    ]);
  });

  it('points a ref copy at the shared committed-ref hooks', () => {
    const [finding] = effectFindings(
      addedLinesOf(file, [
        'useLayoutEffect(() => {',
        '  onPanRef.current = onPan;',
        '});',
      ]),
      () =>
        ['useLayoutEffect(() => {', '  onPanRef.current = onPan;', '});'].join(
          '\n',
        ),
    );
    expect(finding.fix).toContain('useCommittedRef');
    expect(finding.fix).toContain('useCommittedRefInto');
    expect(finding.fix).toContain('packages/core/src/hooks/useCommittedRef.ts');
  });

  it("accepts the committed-ref hook's own insertion Effect", () => {
    expect(
      findingsFor(
        [
          '  // Stores values only. Refs to DOM nodes are not attached yet when this runs.',
          '  useInsertionEffect(() => {',
          '    ref.current = value;',
          '  });',
        ].join('\n'),
        'packages/core/src/hooks/useCommittedRef.ts',
      ),
    ).toEqual([]);
  });

  it('flags a committed ref read during render or in useMemo', () => {
    expect(
      findingsFor(
        [
          'export function Panel({onPan, label}: Props) {',
          '  const onPanRef = useCommittedRef(onPan);',
          '  const labelRef = useRef(label);',
          '  useCommittedRefInto(labelRef, label);',
          '  const text = labelRef.current;',
          '  const trimmed = useMemo(() => labelRef.current.trim(), []);',
          '  const upper = useMemo(() => {',
          '    return labelRef.current.toUpperCase();',
          '  }, []);',
          '  const onClick = () => onPanRef.current(labelRef.current);',
          '  useEffect(() => {',
          '    // Subscribes to the window pan stream.',
          '    return listen(() => onPanRef.current());',
          '  }, [onPanRef]);',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([
      [5, '`labelRef.current` is read during render'],
      [6, '`labelRef.current` is read during render'],
      [8, '`labelRef.current` is read during render'],
    ]);
  });

  it('accepts an Effect that sets a ref and also syncs an external system', () => {
    expect(
      findingsFor(
        [
          '// Syncs the handler to the native listener.',
          'useEffect(() => {',
          '  onChangeRef.current = onChange;',
          "  node.addEventListener('input', onInput);",
          '}, [onChange]);',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('flags an Effect that only copies a prop into state', () => {
    expect(
      findingsFor(
        [
          '// Mirrors the value.',
          'useEffect(() => {',
          '  setDraft(value);',
          '}, [value]);',
        ].join('\n'),
      ),
    ).toEqual([[2, 'The Effect only copies a value into state']]);
  });

  it('flags a ref write in a component or hook body', () => {
    expect(
      findingsFor(
        [
          'export function Button({label}: Props) {',
          '  labelRef.current = label;',
          '  return null;',
          '}',
          'export const useLatest = <T,>(value: T) => {',
          '  if (value !== previousRef.current) {',
          '    previousRef.current = value;',
          '  }',
          '};',
          'function useCache(input) {',
          '  return useMemo(() => {',
          '    cacheRef.current = input;',
          '    return input;',
          '  }, [input]);',
          '}',
          'function useCount(reducer, arg) {',
          '  rendersRef.current += 1;',
          '  ++passesRef.current;',
          '  return useReducer(reducer, arg, init => {',
          '    seedRef.current = init;',
          '    return init;',
          '  });',
          '}',
        ].join('\n'),
      ),
    ).toEqual([
      [2, '`labelRef.current` is written during render'],
      [7, '`previousRef.current` is written during render'],
      [12, '`cacheRef.current` is written during render'],
      [17, '`rendersRef.current` is written during render'],
      [18, '`passesRef.current` is written during render'],
      [20, '`seedRef.current` is written during render'],
    ]);
  });

  it('reports only the lines a change adds, not existing ones in a touched file', () => {
    const source = [
      'export function Panel({label, next, onPan}: Props) {',
      '  labelRef.current = label;',
      '  const onPanRef = useCommittedRef(onPan);',
      '  const text = onPanRef.current;',
      '  // Keeps the latest handler.',
      '  useLayoutEffect(() => {',
      '    handlerRef.current = onPan;',
      '  });',
      '  nextRef.current = next;',
      '  return null;',
      '}',
    ].join('\n');
    const added = [{file, line: 9, text: '  nextRef.current = next;'}];

    expect(
      effectFindings(added, name => (name === file ? source : null)).map(f => [
        f.line,
        f.rule,
      ]),
    ).toEqual([[9, '`nextRef.current` is written during render']]);
  });

  it('exempts the render-time writes a current record allows, and only those', () => {
    const at = (path, lines) =>
      effectFindings(addedLinesOf(path, lines), () => lines.join('\n')).map(
        f => [f.line, f.rule],
      );
    const markdown = 'packages/core/src/Markdown/Markdown.tsx';
    const sortable =
      'packages/core/src/Table/plugins/sortable/useTableSortable.tsx';
    expect(
      at(markdown, [
        'export function Markdown({children}: Props) {',
        '  boundariesRef.current = next;',
        '  prevBlocksRef.current = blocks;',
        '  prevInlineNodesRef.current = nodes;',
        '  prevMathRef.current = hasMath;',
        '}',
      ]),
    ).toEqual([[5, '`prevMathRef.current` is written during render']]);
    expect(
      at(sortable, [
        'export function useTableSortable(config: Config) {',
        '  configRef.current = config;',
        '}',
      ]),
    ).toEqual([]);
    // The same writes elsewhere stay findings.
    expect(
      at('packages/core/src/List/List.tsx', [
        'export function List({config}: Props) {',
        '  boundariesRef.current = next;',
        '  configRef.current = config;',
        '}',
      ]),
    ).toEqual([
      [2, '`boundariesRef.current` is written during render'],
      [3, '`configRef.current` is written during render'],
    ]);
  });

  it('names a committed-ref module that exists', () => {
    expect(
      fs.existsSync(
        path.join(repoRoot, 'packages/core/src/hooks/useCommittedRef.ts'),
      ),
    ).toBe(true);
  });

  it('names an exception only where its record clause names the site', () => {
    const records = {
      'component:Markdown': 'docs/specs/components/Markdown/Markdown.spec.md',
      'architecture:react-component-runtime':
        'docs/architecture/react-component-runtime.md',
    };
    for (const {file: site, record} of RENDER_WRITE_EXCEPTIONS) {
      const [id, clause] = record.split('/');
      const text = fs.readFileSync(path.join(repoRoot, records[id]), 'utf8');
      expect(text).toMatch(new RegExp(`\\b${clause}\\b`));
      expect(fs.existsSync(path.join(repoRoot, site))).toBe(true);
    }
    const runtime = fs.readFileSync(
      path.join(repoRoot, records['architecture:react-component-runtime']),
      'utf8',
    );
    expect(runtime).toMatch(/INV17[\s\S]*useTableSortable/);
    expect(runtime).toMatch(/INV17[\s\S]*`component:Markdown` DEC-7/);
  });

  it("does not flag Toast's earlier-sibling commit sync", () => {
    const toast = 'packages/core/src/Toast/ToastViewport.tsx';
    const lines = [
      'function ToastRefSync({onCommit}: {onCommit: () => void}): null {',
      "  // Syncs the viewport's rendered list with the committed render.",
      '  useInsertionEffect(() => {',
      '    onCommit();',
      '  });',
      '  return null;',
      '}',
      'export function ToastViewport() {',
      '  const syncRendered = useCallback(() => {',
      '    renderedToastsRef.current = toasts;',
      '  }, [toasts]);',
      '  return null;',
      '}',
    ];
    // ToastViewport.tsx is Core source, so CI's rule judges this snippet's
    // Effect too; this case checks only that the commit sync is no ref copy
    // and no render write.
    expect(
      effectFindings(addedLinesOf(toast, lines), () => lines.join('\n')).filter(
        finding =>
          ![
            'The new Effect has no reason comment directly above it',
            'The Effect is outside every hook',
          ].includes(finding.rule),
      ),
    ).toEqual([]);
  });

  it('accepts lazy initialization of a ref during render', () => {
    expect(
      findingsFor(
        [
          'export function useStore() {',
          '  if (storeRef.current == null) {',
          '    storeRef.current = createStore();',
          '  }',
          '  if (!cacheRef.current) cacheRef.current = new Map();',
          '  idsRef.current ??= new Set();',
          '  namesRef.current ||= [];',
          '  if (countRef.current >= 1 && countRef.current <= 9) count();',
          '  if (storeRef.current === null) {',
          '    otherRef.current = createStore();',
          '  }',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[10, '`otherRef.current` is written during render']]);
  });

  it('accepts a ref write in a handler, a callback ref, or outside a component', () => {
    expect(
      findingsFor(
        [
          'export function Button({label}: Props) {',
          '  const onClick = () => {',
          '    countRef.current += 1;',
          '    pressedRef.current = true;',
          '  };',
          '  const setNode = useCallback(node => {',
          '    nodeRef.current = node;',
          '  }, []);',
          '  const handlers = {',
          '    onKeyDown() {',
          '      keyRef.current = label;',
          '    },',
          '  };',
          '  return (',
          '    <button',
          '      onBlur={() => (blurredRef.current = true)}',
          '      ref={node => {',
          '        elementRef.current = node;',
          '      }}>',
          "      Don't {`${label} {`}",
          '    </button>',
          '  );',
          '}',
          'function createStore() {',
          '  storeRef.current = new Map();',
          '}',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('flags a DOM node in state, but not a React element', () => {
    expect(
      findingsFor(
        [
          'const [trigger, setTrigger] = useState<HTMLElement | null>(null);',
          'const [icon, setIcon] = useState<ReactElement | null>(null);',
          'const [view, setView] = useState<JSX.Element>(fallback);',
        ].join('\n'),
      ),
    ).toEqual([[1, 'A DOM node is kept in React state']]);
  });

  it('ignores braces inside strings, template literals, and comments when scanning Effect bodies', () => {
    expect(
      findingsFor(
        [
          '// Syncs brace delimiters to the external listener.',
          'useEffect(() => {',
          "  onPanRef.current = '}';",
          '  // Closing brace } inside a comment',
          '  const tag = `${ok ? "{a}" : "{b}"}`;',
          '  const s = `}`;',
          "  node.addEventListener('input', onInput);",
          '}, [onPan, ok]);',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('reads a closing brace inside a template literal as text', () => {
    expect(
      findingsFor(
        [
          '// Keeps the committed label, then syncs the listener.',
          'useEffect(() => {',
          '  labelRef.current = `}`;',
          '  sync();',
          '});',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('scans past a regex literal holding a backtick inside an Effect', () => {
    expect(
      findingsFor(
        [
          '// Strips backticks into the label ref.',
          'useEffect(() => {',
          "  labelRef.current = text.replace(/`/g, '');",
          '});',
        ].join('\n'),
      ),
    ).toEqual([[2, 'The Effect only copies a value into a ref']]);
  });

  it('scans past a regex literal holding a quote inside an Effect', () => {
    const lines = [
      '// Syncs quote handling with the external listener.',
      'useEffect(() => {',
      "  if (/'/.test(text)) {",
      '    sync();',
      '  }',
      '});',
    ];
    expect(effectBody(lines, 1)).toBe(
      "\n  if (/'/.test(text)) {\n    sync();\n  }\n",
    );
    expect(findingsFor(lines.join('\n'))).toEqual([]);
  });

  it('reads a JSX closing tag as markup, not as a regex', () => {
    // `</button>)}` must not swallow its `)}`: the write after the component
    // ends is not a render write.
    expect(
      findingsFor(
        [
          'function Test() {',
          '  return (',
          '    <>',
          '      {popover.render(<button type="button">Inside</button>)}',
          '    </>',
          '  );',
          '}',
          'anchorRef.current = null;',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('reads a self-closing JSX tag as markup, not as a regex', () => {
    // `/>` after `}` must not swallow the `)}` that follows it.
    expect(
      findingsFor(
        [
          'function Test() {',
          '  return (',
          '    <>',
          '      {popover.render(<Button onPress={close} />)}',
          '    </>',
          '  );',
          '}',
          'anchorRef.current = null;',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('still reads a regex after a prefix `!` or an arrow', () => {
    expect(
      effectBody(
        [
          'useEffect(() => {',
          "  if (!/'/.test(a)) {",
          '    b();',
          '  }',
          '});',
        ],
        0,
      ),
    ).toBe("\n  if (!/'/.test(a)) {\n    b();\n  }\n");
    expect(
      effectBody(
        [
          'useEffect(() => {',
          "  if ([a].some(x => /'/.test(x))) {",
          '    b();',
          '  }',
          '});',
        ],
        0,
      ),
    ).toBe("\n  if ([a].some(x => /'/.test(x))) {\n    b();\n  }\n");
  });

  it('reads a slash after a non-null assertion as division', () => {
    expect(
      findingsFor(
        [
          'function Panel({size, limit, value}) {',
          '  const latestRef = useRef(value);',
          '  if (size! / 2 > limit) {',
          '    grow();',
          '  }',
          '  latestRef.current = value;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[6, '`latestRef.current` is written during render']]);
  });

  it('reads a slash in JSX text after an expression or a tag as text', () => {
    expect(
      findingsFor(
        [
          'function Count({items, total, value}) {',
          '  const latestRef = useRef(value);',
          '  const view = (',
          '    <p>',
          '      {items.length}/{total} {items.map(item => (',
          '        <span key={item}>{item}</span>',
          '      ))}',
          '      <b>/{items.map(item => (',
          '        <i key={item}>{item}</i>',
          '      ))}</b>',
          '    </p>',
          '  );',
          '  latestRef.current = value;',
          '  return view;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[13, '`latestRef.current` is written during render']]);
  });

  it('reads a slash after a non-ASCII operand, a property or an identifier part as division', () => {
    expect(
      findingsFor(
        [
          'function Panel({café, counts, $in, limit, value}) {',
          '  const latestRef = useRef(value);',
          '  if (café! / 2 > limit) {',
          '    grow();',
          '  }',
          '  if (counts.new / counts.total > limit) {',
          '    grow();',
          '  }',
          '  if ($in / 2 > limit) {',
          '    grow();',
          '  }',
          '  latestRef.current = value;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[12, '`latestRef.current` is written during render']]);
  });

  it('reads a self-closing tag at the start of a line as markup', () => {
    expect(
      findingsFor(
        [
          'function Test() {',
          '  return (',
          '    <>',
          '      {popover.render(',
          '        <Button onPress={close}',
          '        />)}',
          '    </>',
          '  );',
          '}',
          'anchorRef.current = null;',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('reads a slash after an astral-plane, escaped, or double non-null operand as division', () => {
    expect(
      findingsFor(
        [
          'function Panel({\u{20BB7}, foo\\u{41}, a, \u0394new, \u00E9in, limit, value}) {',
          '  const latestRef = useRef(value);',
          '  if (\u{20BB7}! / 2 > limit) {',
          '    grow();',
          '  }',
          '  if (foo\\u{41}! / 2 > limit) {',
          '    grow();',
          '  }',
          '  if (a!! / 2 > limit) {',
          '    grow();',
          '  }',
          '  if (\u0394new / 2 > limit) {',
          '    grow();',
          '  }',
          '  if (\u00E9in / 2 > limit) {',
          '    grow();',
          '  }',
          '  latestRef.current = value;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[18, '`latestRef.current` is written during render']]);
  });

  it('reads a regex literal after a prefix `!`, a keyword, or a closing brace', () => {
    expect(
      findingsFor(
        [
          'function Panel({text, value}) {',
          '  const latestRef = useRef(value);',
          '  if (text) { mark(); } !/x/.test(text) && note();',
          '  return !/`/.test(text) && render();',
          '}',
          'function View({value}) {',
          '  const latestRef = useRef(value);',
          '  latestRef.current = value;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[8, '`latestRef.current` is written during render']]);
  });

  it('reads a regex literal after `of` and `default` keywords', () => {
    expect(
      effectBody(
        [
          'useEffect(() => {',
          "  for (const m of /'/.exec(text) ?? []) {",
          '    sync(m);',
          '  }',
          '});',
        ],
        0,
      ),
    ).toBe("\n  for (const m of /'/.exec(text) ?? []) {\n    sync(m);\n  }\n");
    expect(
      findingsFor(
        [
          "export default /'/;",
          'export function View({value}) {',
          '  const latestRef = useRef(value);',
          '  latestRef.current = value;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([[4, '`latestRef.current` is written during render']]);
  });

  it('reads a self-closing tag with a hyphenated keyword-ending attribute as markup', () => {
    expect(
      findingsFor(
        [
          'function Test() {',
          '  return (',
          '    <>',
          '      {popover.render(<Slide data-in />)}',
          '    </>',
          '  );',
          '}',
          'anchorRef.current = null;',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('ends a template interpolation at its own closing brace', () => {
    expect(
      findingsFor(
        [
          '// Keeps the committed label for the key handlers.',
          'useEffect(() => {',
          '  labelRef.current = `${prefix}-${name}`;',
          '});',
          'export function Label({prefix, name}) {',
          '  const id = `${prefix}-${name}`;',
          '  labelRef.current = id;',
          '  return null;',
          '}',
        ].join('\n'),
      ),
    ).toEqual([
      [2, 'The Effect only copies a value into a ref'],
      [7, '`labelRef.current` is written during render'],
    ]);
  });

  it('reports every non-exempt ref write or committed-ref read on the same line', () => {
    expect(
      findingsFor(
        [
          'export function Markdown({children}: Props) {',
          '  badRef.current = 1; boundariesRef.current = next;',
          '  const aRef = useCommittedRef(children);',
          '  const bRef = useCommittedRef(children);',
          '  const pair = [aRef.current, bRef.current];',
          '  return null;',
          '}',
        ].join('\n'),
        'packages/core/src/Markdown/Markdown.tsx',
      ),
    ).toEqual([
      [2, '`badRef.current` is written during render'],
      [5, '`aRef.current` is read during render'],
      [5, '`bRef.current` is read during render'],
    ]);
  });
});

describe('changesetFindings', () => {
  const core = '@astryxdesign/core';
  const changeset = category => ({
    file: '.changeset/a.md',
    text: `---\n'${core}': patch\n---\n\n[${category}] A sentence.\n\n@someone\n`,
  });

  function findingsFor({shipped, changesets = [], covered = []}) {
    return changesetFindings({
      coverage: {
        required: shipped.length
          ? new Map([[core, new Map([['source', shipped]])]])
          : new Map(),
        covered: new Set(covered),
      },
      changesets,
    }).map(f => [f.item, f.file, f.line, f.rule]);
  }

  it('flags a package that ships a change with no Changeset', () => {
    expect(
      findingsFor({shipped: ['packages/core/src/Button/Button.tsx']}),
    ).toEqual([
      [
        'k',
        'packages/core/src/Button/Button.tsx',
        null,
        `${core} ships a change, and no Changeset names it`,
      ],
    ]);
  });

  it('flags a [fix] when nothing the package ships changes', () => {
    expect(findingsFor({shipped: [], changesets: [changeset('fix')]})).toEqual([
      [
        'k',
        '.changeset/a.md',
        5,
        `\`[fix]\` names ${core}, but nothing ${core} ships changes`,
      ],
    ]);
  });

  it('accepts a covered change, and a [chore] with nothing shipped', () => {
    expect(
      findingsFor({
        shipped: ['packages/core/src/utils/hold.ts'],
        changesets: [changeset('fix')],
        covered: [core],
      }),
    ).toEqual([]);
    expect(
      findingsFor({shipped: [], changesets: [changeset('chore')]}),
    ).toEqual([]);
  });

  it('advises removing only the non-shipping package when a Changeset also covers a shipping package', () => {
    const cli = '@astryxdesign/cli';
    const findings = changesetFindings({
      coverage: {
        required: new Map([
          [
            core,
            new Map([['source', ['packages/core/src/Button/Button.tsx']]]),
          ],
        ]),
        covered: new Set([core]),
      },
      changesets: [
        {
          file: '.changeset/multi.md',
          text: `---\n'${core}': patch\n'${cli}': patch\n---\n\n[fix] Update button.\n\n@someone\n`,
        },
      ],
    });
    expect(findings).toHaveLength(1);
    expect(findings[0].rule).toBe(
      `\`[fix]\` names ${cli}, but nothing ${cli} ships changes`,
    );
    expect(findings[0].fix).toBe(
      `Remove \`${cli}\` from the Changeset frontmatter. Tests, stories, fixtures, and tooling need none.`,
    );
  });
});

describe('recordGapFindings', () => {
  const record = 'docs/specs/components/HoverCard/HoverCard.spec.md';
  const text = [
    '| FR9 | A press pins the card. | DEC-2 |',
    '| FR9, AR3 | Evidence gap until built: a press suite in `HoverCard.test.tsx` | Click |',
    '| FR12 | Evidence gap until built: a second-press case | Click |',
    '| FR14 | Holds. Implementation gap: `useHold.ts` keeps the old timer. | DEC-4 |',
    '| FR5 | `Tooltip.test.tsx` touch suite, with tap cases an evidence gap until built | Tap |',
    '| FR15 | Implementation gap: not shipped yet (Current-state impact). | DEC-5 |',
  ].join('\n');
  const readHead = file => (file === record ? text : null);

  function findingsFor({changed, added = [], linked = []}) {
    return recordGapFindings({
      records: [record],
      changedFiles: new Set(changed),
      addedByFile: {[record]: added},
      linkedRecords: new Set(linked),
      readHead,
    }).map(f => [f.line, f.rule]);
  }

  it('flags a gap whose own text names a file the change edits', () => {
    expect(
      findingsFor({
        changed: [
          'packages/core/src/HoverCard/HoverCard.test.tsx',
          'packages/core/src/HoverCard/useHold.ts',
          'packages/core/src/Tooltip/Tooltip.test.tsx',
        ],
      }),
    ).toEqual([
      [2, 'A gap row names `HoverCard.test.tsx`, which this change edits'],
      [4, 'A gap row names `useHold.ts`, which this change edits'],
    ]);
  });

  it('flags a gap row for a claim the change edits with its code', () => {
    expect(
      findingsFor({
        changed: [record, 'packages/core/src/HoverCard/HoverCard.tsx'],
        added: ['| FR12 | The card closes on a second press. | DEC-4 |'],
        linked: [record],
      }),
    ).toEqual([
      [
        3,
        'A gap row for FR12 remains, and this change edits FR12 and the code it governs',
      ],
    ]);
  });

  it('leaves a gap alone in a record-only change, and an implementation gap for an edited claim', () => {
    expect(
      findingsFor({
        changed: [record],
        added: [
          '| FR12 | Evidence gap until built: a second-press case | Click |',
        ],
      }),
    ).toEqual([]);
    expect(
      findingsFor({
        changed: [record, 'packages/core/src/HoverCard/HoverCard.tsx'],
        added: ['| FR15 | Implementation gap: not shipped yet. | DEC-5 |'],
        linked: [record],
      }),
    ).toEqual([]);
  });
});

describe('mergeFindings', () => {
  it('lists ten conflicts, then a count of the rest', () => {
    const files = Array.from({length: 12}, (_, i) => `f${i}.ts`);
    const findings = mergeFindings(files, 'origin/main');
    expect(findings).toHaveLength(11);
    expect(findings.at(-1).rule).toBe('2 more files conflict with origin/main');
  });

  it('names each conflicting path', () => {
    expect(mergeFindings(['a.ts'], 'origin/main')).toEqual([
      {
        item: 'l',
        file: 'a.ts',
        line: null,
        rule: 'Conflicts with origin/main',
        fix: 'Merge or rebase onto origin/main, and resolve the conflict.',
      },
    ]);
    expect(mergeFindings([], 'origin/main')).toEqual([]);
  });
});

describe('provenanceBaselineCheck (item f)', () => {
  const baseline = {
    'packages/core/src/Selector/useSelectorPresentation.ts': ['AST-042'],
  };
  const passing = () => ({ok: true, output: ''});

  it('skips the check when the change touches nothing the baseline depends on', () => {
    let ran = false;
    const result = provenanceBaselineCheck({
      changed: ['packages/core/src/Button/Button.tsx'],
      baseline,
      runCheck: () => {
        ran = true;
        return passing();
      },
    });
    expect(result).toEqual({status: 'skipped', findings: []});
    expect(ran).toBe(false);
  });

  it('runs the check for a listed file, the rule, an ignore file, or an unknown list', () => {
    for (const changed of [
      ['packages/core/src/Selector/useSelectorPresentation.ts'],
      ['internal/eslint-plugin-astryx/no-comment-provenance.js'],
      ['packages/core/.gitignore'],
      [],
    ]) {
      let ran = false;
      const result = provenanceBaselineCheck({
        changed,
        baseline,
        runCheck: () => {
          ran = true;
          return passing();
        },
      });
      expect(ran, changed.join(',')).toBe(true);
      expect(result).toEqual({status: 'passed', findings: []});
    }
  });

  it('reports a stale baseline as a finding that names the fix command', () => {
    const result = provenanceBaselineCheck({
      changed: ['packages/core/src/Selector/useSelectorPresentation.ts'],
      baseline,
      runCheck: () => ({
        ok: false,
        output: 'comment provenance sites baseline is out of date',
      }),
    });
    expect(result.status).toBe('failed');
    expect(result.output).toContain('out of date');
    expect(result.findings).toEqual([
      expect.objectContaining({
        item: 'f',
        file: 'internal/eslint-plugin-astryx/no-comment-provenance.baseline.json',
      }),
    ]);
    expect(result.findings[0].fix).toContain(PROVENANCE_BASELINE_FIX);
    // The check's own advice leads the fix.
    expect(result.findings[0].fix).toMatch(
      /^comment provenance sites baseline is out of date /,
    );
  });

  it('says the check did not run when it cannot run here', () => {
    expect(
      provenanceBaselineCheck({
        changed: ['internal/eslint-plugin-astryx/no-comment-provenance.js'],
        baseline,
        runCheck: () => null,
      }),
    ).toEqual({status: 'not-run', findings: []});
  });
});
