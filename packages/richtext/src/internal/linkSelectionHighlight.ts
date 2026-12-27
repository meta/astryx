// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file internal/linkSelectionHighlight.ts
 * @input The editor and the range selection the link popover acts on
 * @output showLinkSelectionHighlight, which marks the text that selection's
 *   address will reach, until the caller takes the mark away
 * @position Internal to @astryxdesign/richtext; the package entry exports
 *   none of it. The toolbar's link popover is its only caller.
 */

import {$isLinkNode} from '@lexical/link';
import {createDOMRange} from '@lexical/selection';
import {$findMatchingParent} from '@lexical/utils';
import {type LexicalEditor, type RangeSelection} from 'lexical';

/** This package's name for the link popover's highlight. */
export const LINK_SELECTION_HIGHLIGHT = 'astryx-richtext-link-selection';

/** The rule's element, which is also the record that it is already there. */
const RULE_ID = 'astryx-richtext-link-selection-rule';

/**
 * The highlight's rule, in the editor's own document. It uses the system
 * selection colors, so the mark reads as the browser's own selection, in
 * forced colors too. The rule asks only for editable content, so the
 * browser checks no other element. A second document gets its own rule.
 */
function ensureRule(document: Document): void {
  if (document.getElementById(RULE_ID) != null) {
    return;
  }
  const style = document.createElement('style');
  style.id = RULE_ID;
  // In Core's layer, like Core's own highlight rules.
  style.textContent = `@layer reset, astryx-base, astryx-theme;\n@layer astryx-base {\n[contenteditable='true'] *::highlight(${LINK_SELECTION_HIGHLIGHT}) { background-color: Highlight; color: HighlightText; }\n}`;
  document.head.append(style);
}

/** The highlight registry of `view`, when that view has one. */
function highlightsOf(view: Window | null): HighlightRegistry | null {
  if (view == null || !('CSS' in view) || !('Highlight' in view)) {
    return null;
  }
  const css = view.CSS as typeof CSS | undefined;
  return css != null && 'highlights' in css ? css.highlights : null;
}

/** The element of every link the selection reaches into. */
function $linkElements(
  editor: LexicalEditor,
  selection: RangeSelection,
): HTMLElement[] {
  const nodes = selection.isCollapsed()
    ? [selection.anchor.getNode()]
    : selection.getNodes();
  const elements: HTMLElement[] = [];
  for (const node of nodes) {
    const link = $findMatchingParent(node, $isLinkNode);
    const element = link == null ? null : editor.getElementByKey(link.getKey());
    if (element != null && !elements.includes(element)) {
      elements.push(element);
    }
  }
  return elements;
}

/**
 * The range the popover's address will reach. Apply re-addresses every link
 * the selection touches, whole, so the range covers each of them as well as
 * the selected text. A caret outside a link reaches no text.
 */
function $rangeToMark(
  editor: LexicalEditor,
  selection: RangeSelection,
): Range | null {
  const {anchor, focus} = selection;
  const links = $linkElements(editor, selection);
  let range = selection.isCollapsed()
    ? null
    : createDOMRange(
        editor,
        anchor.getNode(),
        anchor.offset,
        focus.getNode(),
        focus.offset,
      );
  for (const element of links) {
    const linkRange = element.ownerDocument.createRange();
    linkRange.selectNodeContents(element);
    if (range == null) {
      range = linkRange;
      continue;
    }
    if (linkRange.compareBoundaryPoints(Range.START_TO_START, range) < 0) {
      range.setStart(linkRange.startContainer, linkRange.startOffset);
    }
    if (linkRange.compareBoundaryPoints(Range.END_TO_END, range) > 0) {
      range.setEnd(linkRange.endContainer, linkRange.endOffset);
    }
  }
  return range;
}

/**
 * Marks the text `selection`'s address will reach, the way the browser
 * marks its own selection. The browser draws the range under the text and
 * keeps it on the text when layout changes, and no element covers it.
 *
 * `selection` is the one the popover links, not the page's, so the text
 * marked and the text linked are the same.
 *
 * Returns the call that takes the mark away.
 */
export function showLinkSelectionHighlight(
  editor: LexicalEditor,
  selection: RangeSelection,
): () => void {
  const nothingToStop = () => {};
  const root = editor.getRootElement();
  const registry = highlightsOf(root?.ownerDocument.defaultView ?? null);
  const view = root?.ownerDocument.defaultView;
  if (root == null || view == null || registry == null) {
    return nothingToStop;
  }
  const range = editor
    .getEditorState()
    .read(() => $rangeToMark(editor, selection));
  if (range == null || range.collapsed) {
    return nothingToStop;
  }
  ensureRule(root.ownerDocument);
  registry.set(LINK_SELECTION_HIGHLIGHT, new view.Highlight(range));
  // The registry is held, not looked up again: the disposer runs after the
  // editor's teardown, when its view may be gone.
  return () => {
    registry.delete(LINK_SELECTION_HIGHLIGHT);
  };
}
