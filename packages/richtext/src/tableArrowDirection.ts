// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableArrowDirection.ts
 * @input Uses lexical (arrow-key commands, carets, selection,
 *   defineExtension) and @lexical/table (table cell and table nodes).
 * @output Exports TableArrowDirectionExtension: in a right-to-left table whose
 *   cell text reads right to left, ArrowLeft at the start of a cell's text and
 *   ArrowRight at its end move the caret into the text.
 * @position A dependency of the RichTextEditor extension. Lexical's table
 *   plugin reads ArrowLeft as backward and ArrowRight as forward in reading
 *   order. At the start of a right-to-left cell's text, which is its right
 *   edge, it takes ArrowLeft to the previous cell, on the right; at the end,
 *   ArrowRight to the next cell, on the left. This extension runs before it
 *   and lets the browser move the caret into the text, as the key points
 *   there. Leaving a cell toward a key's side already works, and cell text
 *   that reads in another direction than its table keeps Lexical's behavior.
 */

import {$findTableNode, $isTableCellNode} from '@lexical/table';
import {
  $caretFromPoint,
  $extendCaretToRange,
  $findMatchingParent,
  $getSelection,
  $isElementNode,
  $isExtendableTextPointCaret,
  $isRangeSelection,
  $isSiblingCaret,
  COMMAND_PRIORITY_CRITICAL,
  defineExtension,
  KEY_ARROW_LEFT_COMMAND,
  KEY_ARROW_RIGHT_COMMAND,
  mergeRegister,
  type AnyLexicalExtensionArgument,
  type LexicalEditor,
  type PointType,
} from 'lexical';

function readsRightToLeft(editor: LexicalEditor, key: string): boolean {
  const element = editor.getElementByKey(key);
  const view = element?.ownerDocument.defaultView;
  return (
    element != null &&
    view != null &&
    view.getComputedStyle(element).direction === 'rtl'
  );
}

/**
 * Whether no text or inline node lies between `point` and the cell's `edge`:
 * the test the table plugin makes before it moves to another cell.
 */
function $isAtCellEdge(point: PointType, edge: 'start' | 'end'): boolean {
  const initial = $caretFromPoint(
    point,
    edge === 'start' ? 'previous' : 'next',
  );
  if ($isExtendableTextPointCaret(initial)) {
    return false;
  }
  let last = initial;
  for (const next of $extendCaretToRange(initial).iterNodeCarets(
    'shadowRoot',
  )) {
    if (!($isSiblingCaret(next) && $isElementNode(next.origin))) {
      return false;
    }
    last = next;
  }
  return $isTableCellNode(last.getParentAtCaret());
}

/**
 * Keeps an arrow press that points into a right-to-left cell's text from the
 * table plugin. It returns true without preventing the default, so the
 * browser moves the caret by the key, as it does elsewhere in the text.
 */
function $keepInRightToLeftText(
  editor: LexicalEditor,
  edge: 'start' | 'end',
): boolean {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return false;
  }
  const focus = selection.focus.getNode();
  const cell = $findMatchingParent(focus, $isTableCellNode);
  const table = cell == null ? null : $findTableNode(cell);
  if (
    cell == null ||
    table == null ||
    !readsRightToLeft(editor, table.getKey())
  ) {
    return false;
  }
  // Inside the cell, the text's own direction decides.
  const block = $findMatchingParent(
    focus,
    node => $isElementNode(node) && !node.isInline(),
  );
  if (
    block == null ||
    block.is(cell) ||
    !readsRightToLeft(editor, block.getKey())
  ) {
    return false;
  }
  // An empty cell has no text to move into.
  return (
    $isAtCellEdge(selection.focus, edge) &&
    !$isAtCellEdge(selection.focus, edge === 'start' ? 'end' : 'start')
  );
}

// Typed as an extension argument: its inferred type names Lexical types the
// package's declarations cannot (TS4023).
export const TableArrowDirectionExtension: AnyLexicalExtensionArgument =
  defineExtension({
    name: '@astryxdesign/richtext/TableArrowDirection',
    register: editor =>
      mergeRegister(
        editor.registerCommand(
          KEY_ARROW_LEFT_COMMAND,
          () => $keepInRightToLeftText(editor, 'start'),
          COMMAND_PRIORITY_CRITICAL,
        ),
        editor.registerCommand(
          KEY_ARROW_RIGHT_COMMAND,
          () => $keepInRightToLeftText(editor, 'end'),
          COMMAND_PRIORITY_CRITICAL,
        ),
      ),
  });
