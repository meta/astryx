// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tableArrowDirection.ts
 * @input Uses lexical (arrow-key commands, selection, defineExtension), the
 *   package's firstStrongDirection,
 *   @lexical/selection ($isParentElementRTL, $isAtEdgeOfElement) and
 *   @lexical/table (table cell nodes).
 * @output Exports TableArrowDirectionExtension: in a right-to-left table,
 *   ArrowLeft and ArrowRight move toward their own side at the edge of
 *   right-to-left cell text and in an empty cell.
 * @position A dependency of the RichTextEditor extension. It runs before
 *   Lexical's table plugin, which reads the arrow keys in reading order.
 */

import {$isAtEdgeOfElement, $isParentElementRTL} from '@lexical/selection';
import {$isTableCellNode} from '@lexical/table';
import {firstStrongDirection} from './internal/firstStrongDirection';
import {
  $findMatchingParent,
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_CRITICAL,
  defineExtension,
  KEY_ARROW_LEFT_COMMAND,
  KEY_ARROW_RIGHT_COMMAND,
  type AnyLexicalExtensionArgument,
  type LexicalEditor,
} from 'lexical';

// Built at runtime, as in firstStrongDirection.ts: a source build may rewrite
// a regular expression literal with a Unicode property escape.
const LETTER_OR_DIGIT = new RegExp(String.raw`[\p{L}\p{N}]`, 'u');

/**
 * Whether the text at one edge reads in the table's right-to-left direction:
 * the nearest letter or digit is right to left by the classifier that sets
 * each paragraph's direction, or the text has none. A left-to-right letter or
 * a number there leaves the edge mixed, and a mixed edge keeps the table
 * plugin's behavior.
 */
function edgeReadsRightToLeft(text: string, fromEnd: boolean): boolean {
  const characters = [...text];
  for (const character of fromEnd ? characters.reverse() : characters) {
    if (LETTER_OR_DIGIT.test(character)) {
      return firstStrongDirection(character) === 'rtl';
    }
  }
  return true;
}

/**
 * Turns an arrow press in a right-to-left table toward its own side. At the
 * text edge the key points into, it returns true without preventing the
 * default, so the table plugin does not take the press and the browser moves
 * the caret into the text.
 */
function $turn(
  editor: LexicalEditor,
  event: KeyboardEvent,
  isLeft: boolean,
  handedOn: WeakSet<KeyboardEvent>,
): boolean {
  const selection = $getSelection();
  // A press with Shift extends the selection; the table plugin keeps it.
  if (event.shiftKey || handedOn.has(event) || !$isRangeSelection(selection)) {
    return false;
  }
  const cell = $findMatchingParent(selection.focus.getNode(), $isTableCellNode);
  const element = cell && editor.getElementByKey(cell.getKey());
  if (
    cell == null ||
    element == null ||
    getComputedStyle(element).direction !== 'rtl'
  ) {
    return false;
  }
  if (cell.getTextContentSize() === 0) {
    // The table plugin leaves an empty cell backward for ArrowLeft, which in a
    // right-to-left table is to the right, so it gets the other key.
    handedOn.add(event);
    editor.dispatchCommand(
      isLeft ? KEY_ARROW_RIGHT_COMMAND : KEY_ARROW_LEFT_COMMAND,
      event,
    );
    return true;
  }
  return (
    edgeReadsRightToLeft(cell.getTextContent(), !isLeft) &&
    $isParentElementRTL(selection) &&
    $isAtEdgeOfElement(selection.focus, cell, isLeft ? 'previous' : 'next')
  );
}

// Typed as an extension argument: its inferred type names Lexical types the
// package's declarations cannot (TS4023).
export const TableArrowDirectionExtension: AnyLexicalExtensionArgument =
  defineExtension({
    name: '@astryxdesign/richtext/TableArrowDirection',
    register: editor => {
      // Presses already handed on as the other key, per editor.
      const handedOn = new WeakSet<KeyboardEvent>();
      const unregisterLeft = editor.registerCommand(
        KEY_ARROW_LEFT_COMMAND,
        event => $turn(editor, event, true, handedOn),
        COMMAND_PRIORITY_CRITICAL,
      );
      const unregisterRight = editor.registerCommand(
        KEY_ARROW_RIGHT_COMMAND,
        event => $turn(editor, event, false, handedOn),
        COMMAND_PRIORITY_CRITICAL,
      );
      return () => {
        unregisterLeft();
        unregisterRight();
      };
    },
  });
