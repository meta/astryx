// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditorTablePlugin.test.tsx
 * @input Uses vitest, @testing-library/react, lexical, @lexical/table,
 *   RichTextEditor, RichTextEditorTablePlugin, and markdownToEditorStateJSON.
 * @output Tests the table plugin through a mounted editor: a pasted table
 *   keeps its merged cells by default and splits them with `hasCellMerge`
 *   off, a pasted cell's background color is dropped, and Tab in a cell keeps
 *   its editor meaning instead of moving to the next cell.
 * @position Testing; validates RichTextEditorTablePlugin.tsx.
 *   RichTextEditor.namedPlugins.test.tsx and markdownTable.test.tsx cover the
 *   named-plugin slot and merged cells in an opened document.
 */

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {act, render} from '@testing-library/react';
import {createRef, type ReactElement} from 'react';
import {$isTableCellNode, type TableCellNode} from '@lexical/table';
import {
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  KEY_TAB_COMMAND,
  PASTE_COMMAND,
  type LexicalEditor,
  type LexicalNode,
} from 'lexical';
import {RichTextEditor, type RichTextEditorRef} from './RichTextEditor';
import {RichTextEditorTablePlugin} from './RichTextEditorTablePlugin';
import {markdownToEditorStateJSON} from './markdownSerializers';

// jsdom has neither event class, and Lexical's paste handler tells a paste
// from a drop by the event's class name.
class TestClipboardEvent extends Event {}
class TestDragEvent extends Event {}

beforeAll(() => {
  vi.stubGlobal('ClipboardEvent', TestClipboardEvent);
  vi.stubGlobal('DragEvent', TestDragEvent);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

/** A paste event whose clipboard holds `html` and nothing else. */
function htmlPaste(html: string): ClipboardEvent {
  const event = new TestClipboardEvent('paste', {
    cancelable: true,
  }) as ClipboardEvent;
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/html' ? html : ''),
      types: ['text/html'],
      files: [],
    },
  });
  return event;
}

/** Every table cell in document order. */
function $cells(): TableCellNode[] {
  const cells: TableCellNode[] = [];
  const stack: LexicalNode[] = [$getRoot()];
  while (stack.length > 0) {
    const node = stack.shift();
    if ($isTableCellNode(node)) {
      cells.push(node);
    }
    if ($isElementNode(node)) {
      stack.push(...node.getChildren());
    }
  }
  return cells;
}

function mount(table: ReactElement, markdown: string): LexicalEditor {
  const ref = createRef<RichTextEditorRef>();
  render(
    <RichTextEditor
      ref={ref}
      label="Notes"
      defaultValue={markdownToEditorStateJSON(markdown)}
      plugins={{table}}
    />,
  );
  if (ref.current == null) {
    throw new Error('The editor did not mount');
  }
  return ref.current.getEditor();
}

/** Pastes `html` with the caret at the end of the document. */
async function pasteAtEnd(editor: LexicalEditor, html: string) {
  await act(async () => {
    editor.update(() => $getRoot().selectEnd(), {discrete: true});
  });
  await act(async () => {
    editor.dispatchCommand(PASTE_COMMAND, htmlPaste(html));
    await Promise.resolve();
  });
  // Lexical splits merged cells in a node transform after the paste commits.
  await act(async () => {});
}

/** Each cell as `text:columns×rows`. */
function spans(editor: LexicalEditor): string[] {
  return editor
    .getEditorState()
    .read(() =>
      $cells().map(
        cell =>
          `${cell.getTextContent()}:${cell.getColSpan()}×${cell.getRowSpan()}`,
      ),
    );
}

const MERGED_TABLE =
  '<table><tr><td colspan="2">wide</td></tr><tr><td>a</td><td>b</td></tr></table>';

describe('RichTextEditorTablePlugin', () => {
  it('keeps the merged cells of a pasted table by default', async () => {
    const editor = mount(<RichTextEditorTablePlugin />, 'Start');
    await pasteAtEnd(editor, MERGED_TABLE);
    expect(spans(editor)).toEqual(['wide:2×1', 'a:1×1', 'b:1×1']);
  });

  it('splits the merged cells of a pasted table with hasCellMerge off', async () => {
    const editor = mount(
      <RichTextEditorTablePlugin hasCellMerge={false} />,
      'Start',
    );
    await pasteAtEnd(editor, MERGED_TABLE);
    expect(spans(editor)).toEqual(['wide:1×1', ':1×1', 'a:1×1', 'b:1×1']);
  });

  it('drops the background color of a pasted cell', async () => {
    const editor = mount(<RichTextEditorTablePlugin />, 'Start');
    await pasteAtEnd(
      editor,
      '<table><tr><td style="background-color: rgb(255, 0, 0)">red</td><td>plain</td></tr></table>',
    );
    const backgrounds = editor
      .getEditorState()
      .read(() =>
        $cells().map(
          cell => `${cell.getTextContent()}:${cell.getBackgroundColor()}`,
        ),
      );
    expect(backgrounds).toEqual(['red:null', 'plain:null']);
  });

  it('keeps the editor meaning of Tab in a cell instead of moving to the next cell', async () => {
    const editor = mount(
      <RichTextEditorTablePlugin />,
      '| a | b |\n| --- | --- |\n| c | d |',
    );
    await act(async () => {
      editor.update(() => $cells()[0].selectEnd(), {discrete: true});
    });
    await act(async () => {
      editor.dispatchCommand(
        KEY_TAB_COMMAND,
        new KeyboardEvent('keydown', {key: 'Tab', cancelable: true}),
      );
    });
    await act(async () => {});
    const result = editor.getEditorState().read(() => {
      const selection = $getSelection();
      const cell = $isRangeSelection(selection)
        ? $cells().find(each => each.isParentOf(selection.anchor.getNode()))
        : undefined;
      return {
        caretCell: cell === undefined ? null : $cells().indexOf(cell),
        cells: $cells().map(each => each.getTextContent()),
      };
    });
    // A mid-line Tab inserts a tab character, and the caret stays in the
    // first cell.
    expect(result).toEqual({caretCell: 0, cells: ['a\t', 'b', 'c', 'd']});
  });
});
