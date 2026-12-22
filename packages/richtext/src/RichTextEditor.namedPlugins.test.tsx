// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditor.namedPlugins.test.tsx
 * @input RichTextEditor, RichTextView, RichTextEditorTablePlugin, Lexical
 *   commands, and @lexical/react's HistoryPlugin as a caller-supplied history
 * @output Tests for named `plugins`: an entry keyed by a built-in plugin
 *   replaces it, other entries add plugins, and plugin JSX works as before
 * @position Colocated test for RichTextEditor.tsx and RichTextView.tsx
 */

import {describe, it, expect} from 'vitest';
import {render, act, waitFor, screen} from '@testing-library/react';
import {createRef, useEffect, type ReactNode} from 'react';
import {HistoryPlugin} from '@lexical/react/LexicalHistoryPlugin';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {INSERT_UNORDERED_LIST_COMMAND} from '@lexical/list';
import {TOGGLE_LINK_COMMAND} from '@lexical/link';
import {
  $isTableCellNode,
  INSERT_TABLE_COMMAND,
  type TableCellNode,
} from '@lexical/table';
import {
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isElementNode,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  KEY_TAB_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalCommand,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {
  RichTextEditor,
  type RichTextEditorProps,
  type RichTextEditorRef,
} from './RichTextEditor';
import {RichTextView, type RichTextViewPlugins} from './RichTextView';
import {RichTextEditorTablePlugin} from './RichTextEditorTablePlugin';
import {RichTextEditorToolbar} from './RichTextEditorToolbar';
import {markdownToEditorStateJSON} from './markdownSerializers';

const START = markdownToEditorStateJSON('Hello\n');

// A caller's own history, a different component from the built-in one.
function CallerHistory() {
  return <HistoryPlugin delay={0} />;
}

async function mount(
  plugins?: RichTextEditorProps['plugins'],
): Promise<LexicalEditor> {
  const ref = createRef<RichTextEditorRef>();
  render(
    <RichTextEditor
      label="Notes"
      ref={ref}
      defaultValue={START}
      plugins={plugins}
    />,
  );
  await waitFor(() => expect(ref.current).not.toBeNull());
  const editor = ref.current?.getEditor();
  if (editor == null) {
    throw new Error('The editor did not mount.');
  }
  return editor;
}

function textOf(editor: LexicalEditor): string {
  return editor.getEditorState().read(() => $getRoot().getTextContent());
}

function appendWorld(editor: LexicalEditor): void {
  act(() => {
    editor.update(
      () => {
        const paragraph = $getRoot().getFirstChild();
        if (!$isElementNode(paragraph)) {
          throw new Error('The document has no first paragraph.');
        }
        paragraph.append($createTextNode(' world'));
      },
      {discrete: true},
    );
  });
}

// Each history that records an edit announces CAN_UNDO_COMMAND, so the count
// is the number of histories that recorded it.
function countUndoSteps(editor: LexicalEditor): () => number {
  let count = 0;
  editor.registerCommand(
    CAN_UNDO_COMMAND,
    canUndo => {
      if (canUndo) {
        count += 1;
      }
      return false;
    },
    COMMAND_PRIORITY_CRITICAL,
  );
  return () => count;
}

function undo(editor: LexicalEditor): boolean {
  let handled = false;
  act(() => {
    handled = editor.dispatchCommand(UNDO_COMMAND, undefined);
  });
  return handled;
}

describe('RichTextEditor undo history', () => {
  it('undoes and redoes an edit with its built-in history by default', async () => {
    const editor = await mount();
    const undoSteps = countUndoSteps(editor);

    appendWorld(editor);
    expect(undoSteps()).toBe(1);
    expect(undo(editor)).toBe(true);
    await waitFor(() => expect(textOf(editor)).toBe('Hello'));
    act(() => {
      editor.dispatchCommand(REDO_COMMAND, undefined);
    });
    await waitFor(() => expect(textOf(editor)).toBe('Hello world'));
  });

  it('keeps the built-in history when plugins is JSX', async () => {
    const editor = await mount(<HistoryPlugin />);
    const undoSteps = countUndoSteps(editor);

    appendWorld(editor);
    // JSX plugins render beside the built-in history, as before.
    expect(undoSteps()).toBe(2);
  });

  it('lets a history entry replace the built-in history', async () => {
    const editor = await mount({history: <HistoryPlugin />});
    const undoSteps = countUndoSteps(editor);

    appendWorld(editor);
    expect(undoSteps()).toBe(1);
    expect(undo(editor)).toBe(true);
    await waitFor(() => expect(textOf(editor)).toBe('Hello'));
    act(() => {
      editor.dispatchCommand(REDO_COMMAND, undefined);
    });
    await waitFor(() => expect(textOf(editor)).toBe('Hello world'));
  });

  it('renders other named entries and keeps the built-in history', async () => {
    const editor = await mount({
      marker: <span data-testid="named-plugin" />,
    });
    const undoSteps = countUndoSteps(editor);

    expect(screen.getByTestId('named-plugin')).toBeTruthy();
    appendWorld(editor);
    expect(undoSteps()).toBe(1);
  });

  it('follows a history entry that is added after mount', async () => {
    const ref = createRef<RichTextEditorRef>();
    const view = render(
      <RichTextEditor label="Notes" ref={ref} defaultValue={START} />,
    );
    await waitFor(() => expect(ref.current).not.toBeNull());
    const editor = ref.current?.getEditor();
    if (editor == null) {
      throw new Error('The editor did not mount.');
    }

    view.rerender(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        plugins={{history: <CallerHistory />}}
      />,
    );
    const undoSteps = countUndoSteps(editor);
    // A history that mounts into a running editor takes its first update as
    // the starting point, so the second edit is the first undo step.
    appendWorld(editor);
    appendWorld(editor);
    // Only the caller's history records the edit and answers undo.
    expect(undoSteps()).toBe(1);
    expect(undo(editor)).toBe(true);
    await waitFor(() => expect(textOf(editor)).toBe('Hello world'));
  });

  it.each([
    ['a HistoryPlugin entry replaces the built-in', 'built-in', 'entry'],
    ["a caller's history is removed", 'entry', 'built-in'],
  ] as const)(
    'disables Undo and Redo after edits when %s',
    async (_case, before, after) => {
      const ref = createRef<RichTextEditorRef>();
      const toolbar = <RichTextEditorToolbar />;
      const pluginsFor = (slot: 'built-in' | 'entry') =>
        slot === 'entry' ? {history: <HistoryPlugin delay={0} />} : undefined;
      const view = render(
        <RichTextEditor
          label="Notes"
          ref={ref}
          defaultValue={START}
          toolbar={toolbar}
          plugins={pluginsFor(before)}
        />,
      );
      await waitFor(() => expect(ref.current).not.toBeNull());
      const editor = ref.current?.getEditor();
      if (editor == null) {
        throw new Error('The editor did not mount.');
      }
      const undoButton = () => screen.getByRole('button', {name: 'Undo'});
      const redoButton = () => screen.getByRole('button', {name: 'Redo'});

      appendWorld(editor);
      appendWorld(editor);
      expect(undo(editor)).toBe(true);
      await waitFor(() =>
        expect(undoButton()).not.toHaveAttribute('aria-disabled'),
      );
      expect(redoButton()).not.toHaveAttribute('aria-disabled');

      view.rerender(
        <RichTextEditor
          label="Notes"
          ref={ref}
          defaultValue={START}
          toolbar={toolbar}
          plugins={pluginsFor(after)}
        />,
      );
      // The history in the slot now is a new one with no steps.
      await waitFor(() =>
        expect(undoButton()).toHaveAttribute('aria-disabled', 'true'),
      );
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true');
      expect(undo(editor)).toBe(true);
      expect(textOf(editor)).toBe('Hello world');
    },
  );

  it('keeps Undo offered when a replacing history announces its own state as it mounts', async () => {
    // A history that brings entries with it, such as a collaboration undo
    // manager, offers Undo from its first commit.
    function HistoryWithEntries() {
      const [editor] = useLexicalComposerContext();
      useEffect(() => {
        editor.dispatchCommand(CAN_UNDO_COMMAND, true);
      }, [editor]);
      return <HistoryPlugin delay={0} />;
    }
    const ref = createRef<RichTextEditorRef>();
    const toolbar = <RichTextEditorToolbar />;
    const view = render(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        toolbar={toolbar}
      />,
    );
    await waitFor(() => expect(ref.current).not.toBeNull());
    const undoButton = () => screen.getByRole('button', {name: 'Undo'});
    await waitFor(() =>
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true'),
    );

    view.rerender(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        toolbar={toolbar}
        plugins={{history: <HistoryWithEntries />}}
      />,
    );
    await waitFor(() =>
      expect(undoButton()).not.toHaveAttribute('aria-disabled'),
    );
  });

  it('disables Undo and Redo when the built-in history is turned off after an edit', async () => {
    // eslint-disable-next-line @eslint-react/jsx-no-useless-fragment
    const entry = <></>;
    const ref = createRef<RichTextEditorRef>();
    const toolbar = <RichTextEditorToolbar />;
    const view = render(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        toolbar={toolbar}
      />,
    );
    await waitFor(() => expect(ref.current).not.toBeNull());
    const editor = ref.current?.getEditor();
    if (editor == null) {
      throw new Error('The editor did not mount.');
    }
    const undoButton = () => screen.getByRole('button', {name: 'Undo'});
    const redoButton = () => screen.getByRole('button', {name: 'Redo'});

    appendWorld(editor);
    appendWorld(editor);
    expect(undo(editor)).toBe(true);
    // A disabled toolbar button stays focusable: it is aria-disabled.
    await waitFor(() =>
      expect(undoButton()).not.toHaveAttribute('aria-disabled'),
    );
    expect(redoButton()).not.toHaveAttribute('aria-disabled');

    view.rerender(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        toolbar={toolbar}
        plugins={{history: entry}}
      />,
    );
    // The history that recorded those steps is gone, so nothing answers
    // them: Undo and Redo must not stay enabled.
    await waitFor(() =>
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true'),
    );
    expect(redoButton()).toHaveAttribute('aria-disabled', 'true');
  });
});

function placeCaret(editor: LexicalEditor, at: 'start' | 'end'): void {
  act(() => {
    editor.update(
      () => {
        const paragraph = $getRoot().getFirstChild();
        if ($isElementNode(paragraph)) {
          if (at === 'start') {
            paragraph.selectStart();
          } else {
            paragraph.selectEnd();
          }
        }
      },
      {discrete: true},
    );
  });
}

// Whether any handler answers the command; a dispatch with no handler that
// returns true reports false.
function isHandled<P>(
  editor: LexicalEditor,
  command: LexicalCommand<P>,
  payload: P,
): boolean {
  let handled = false;
  act(() => {
    handled = editor.dispatchCommand(command, payload);
  });
  return handled;
}

function $firstCell(): TableCellNode {
  const stack: LexicalNode[] = [$getRoot()];
  while (stack.length > 0) {
    const node = stack.shift();
    if ($isTableCellNode(node)) {
      return node;
    }
    if ($isElementNode(node)) {
      stack.push(...node.getChildren());
    }
  }
  throw new Error('The document has no table cell.');
}

function firstCellColSpan(editor: LexicalEditor): number {
  return editor.getEditorState().read(() => $firstCell().getColSpan());
}

function insertTableAndMergeFirstCell(editor: LexicalEditor): void {
  placeCaret(editor, 'end');
  act(() => {
    editor.update(
      () => {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          rows: '2',
          columns: '2',
        });
      },
      {discrete: true},
    );
  });
  act(() => {
    editor.update(
      () => {
        // A valid merge: the first cell spans both columns of its row.
        const cell = $firstCell();
        cell.getNextSibling()?.remove();
        cell.setColSpan(2);
      },
      {discrete: true},
    );
  });
}

describe('RichTextEditor named built-in plugins', () => {
  it.each([
    ['list', INSERT_UNORDERED_LIST_COMMAND, undefined],
    ['link', TOGGLE_LINK_COMMAND, 'https://example.com'],
    ['table', INSERT_TABLE_COMMAND, {rows: '1', columns: '1'}],
  ] as const)(
    'replaces the built-in %s plugin with a named entry',
    async (key, command, payload) => {
      const builtIn = await mount();
      placeCaret(builtIn, 'end');
      expect(
        isHandled(builtIn, command as LexicalCommand<unknown>, payload),
      ).toBe(true);

      const replaced = await mount({[key]: <span data-testid={key} />});
      placeCaret(replaced, 'end');
      expect(screen.getByTestId(key)).toBeTruthy();
      expect(
        isHandled(replaced, command as LexicalCommand<unknown>, payload),
      ).toBe(false);
    },
  );

  it('replaces the built-in Tab indentation with a tabIndentation entry', async () => {
    const indentAfterTab = async (
      plugins?: RichTextEditorProps['plugins'],
    ): Promise<number> => {
      const editor = await mount(plugins);
      placeCaret(editor, 'start');
      isHandled(
        editor,
        KEY_TAB_COMMAND,
        new KeyboardEvent('keydown', {key: 'Tab'}),
      );
      // Tab indents through a command that commits in a later update.
      await act(async () => {});
      return editor.getEditorState().read(() => {
        const paragraph = $getRoot().getFirstChild();
        return $isElementNode(paragraph) ? paragraph.getIndent() : -1;
      });
    };

    expect(await indentAfterTab()).toBe(1);
    expect(await indentAfterTab({tabIndentation: <span />})).toBe(0);
  });

  it('keeps merged cells with the built-in table plugin', async () => {
    const editor = await mount();
    insertTableAndMergeFirstCell(editor);
    expect(firstCellColSpan(editor)).toBe(2);
  });

  it('keeps merged cells with a RichTextEditorTablePlugin entry at its default', async () => {
    // The exported plugin's default matches the built-in's, so passing it to
    // change another setting never starts splitting merged cells.
    const editor = await mount({table: <RichTextEditorTablePlugin />});
    insertTableAndMergeFirstCell(editor);
    expect(firstCellColSpan(editor)).toBe(2);
  });

  it('splits merged cells with RichTextEditorTablePlugin hasCellMerge off', async () => {
    const editor = await mount({
      table: <RichTextEditorTablePlugin hasCellMerge={false} />,
    });
    insertTableAndMergeFirstCell(editor);
    expect(firstCellColSpan(editor)).toBe(1);
  });
});

async function typeAtStart(
  editor: LexicalEditor,
  ...keys: string[]
): Promise<string> {
  placeCaret(editor, 'start');
  for (const key of keys) {
    act(() => {
      editor.update(
        () => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertText(key);
          }
        },
        {discrete: true},
      );
    });
  }
  await act(async () => {});
  return editor
    .getEditorState()
    .read(() => $getRoot().getFirstChild()?.getType() ?? '');
}

describe('RichTextEditor named entries that keep the built-in', () => {
  it.each([
    ['null', null],
    ['false', false],
    ['true', true],
    ['an empty string', ''],
    ['0', 0],
  ] as const)('keeps the built-in history for a %s entry', async (_, entry) => {
    const editor = await mount({history: entry});
    const undoSteps = countUndoSteps(editor);
    appendWorld(editor);
    expect(undoSteps()).toBe(1);
    expect(undo(editor)).toBe(true);
  });

  it('turns the built-in history off with an empty fragment entry', async () => {
    // eslint-disable-next-line @eslint-react/jsx-no-useless-fragment
    const editor = await mount({history: <></>});
    const undoSteps = countUndoSteps(editor);
    appendWorld(editor);
    expect(undoSteps()).toBe(0);
    expect(undo(editor)).toBe(false);
  });
});

describe('RichTextEditor Markdown shortcuts', () => {
  it('turns "# " into a heading with the built-in shortcuts', async () => {
    const editor = await mount();
    expect(await typeAtStart(editor, '#', ' ')).toBe('heading');
  });

  it('turns shortcuts off with an entry that renders nothing', async () => {
    // An empty fragment is the documented entry that turns shortcuts off.
    // eslint-disable-next-line @eslint-react/jsx-no-useless-fragment
    const editor = await mount({markdownShortcuts: <></>});
    expect(await typeAtStart(editor, '#', ' ')).toBe('paragraph');
  });

  it('still turns shortcuts off with the deprecated hasMarkdownShortcuts', async () => {
    const ref = createRef<RichTextEditorRef>();
    render(
      <RichTextEditor
        label="Notes"
        ref={ref}
        defaultValue={START}
        hasMarkdownShortcuts={false}
      />,
    );
    await waitFor(() => expect(ref.current).not.toBeNull());
    const editor = ref.current?.getEditor();
    if (editor == null) {
      throw new Error('The editor did not mount.');
    }
    expect(await typeAtStart(editor, '#', ' ')).toBe('paragraph');
  });
});

function CaptureEditor({
  onEditor,
}: {
  onEditor: (editor: LexicalEditor) => void;
}): ReactNode {
  const [editor] = useLexicalComposerContext();
  onEditor(editor);
  return null;
}

function insertTableInView(plugins?: RichTextViewPlugins): boolean {
  const captured: {editor: LexicalEditor | null} = {editor: null};
  const view = render(
    <RichTextView
      value={START}
      plugins={{
        ...plugins,
        capture: <CaptureEditor onEditor={e => (captured.editor = e)} />,
      }}
    />,
  );
  const editor = captured.editor;
  if (editor == null) {
    throw new Error('The view did not mount.');
  }
  let handled = false;
  act(() => {
    editor.update(
      () => {
        $getRoot().getFirstChild()?.selectEnd();
        handled = editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          rows: '1',
          columns: '1',
        });
      },
      {discrete: true},
    );
  });
  view.unmount();
  return handled;
}

describe('RichTextView named built-in plugins', () => {
  it('replaces the built-in table plugin with a table entry', () => {
    expect(insertTableInView()).toBe(true);
    expect(insertTableInView({table: <span />})).toBe(false);
    expect(
      insertTableInView({
        table: <RichTextEditorTablePlugin hasCellMerge={false} />,
      }),
    ).toBe(true);
  });
});
