// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file PastedLinkPlugin.tsx
 * @input Uses @lexical/react (composer context), @lexical/link, lexical, and
 *   coreRefusesUrl and $unwrapRefusedLinks from markdownCharacterReferences.
 * @output Exports PastedLinkPlugin, which keeps a pasted or dropped link whose
 *   destination core Markdown refuses as plain text, the way a Markdown
 *   import of the same link does.
 * @position Rendered by RichTextEditor; always on; not exported. It edits
 *   the clipboard nodes ahead of every other insertion handler and inserts
 *   nothing itself.
 */

import {useEffect} from 'react';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {$isLinkNode} from '@lexical/link';
import {
  $isElementNode,
  COMMAND_PRIORITY_HIGH,
  SELECTION_INSERT_CLIPBOARD_NODES_COMMAND,
  type LexicalNode,
} from 'lexical';
import {
  $unwrapRefusedLinks,
  coreRefusesUrl,
} from '../markdownCharacterReferences';

/**
 * Replaces each link in `nodes` whose destination core Markdown refuses with
 * its own children, in place, at any depth. The array is the one the
 * insertion reads after this handler, so the change reaches the document.
 */
export function $keepRefusedLinksAsText(nodes: LexicalNode[]): void {
  for (let index = nodes.length - 1; index >= 0; index--) {
    const node = nodes[index];
    if ($isLinkNode(node) && coreRefusesUrl(node.getURL())) {
      const children = node.getChildren();
      for (const child of children) {
        if ($isElementNode(child)) {
          $unwrapRefusedLinks(child);
        }
      }
      nodes.splice(index, 1, ...children);
    } else if ($isElementNode(node)) {
      $unwrapRefusedLinks(node);
    }
  }
}

export function PastedLinkPlugin(): null {
  const [editor] = useLexicalComposerContext();
  useEffect(
    () =>
      // Every insertion of clipboard nodes, a paste or a drop, comes through
      // here. Ahead of the code and table handlers, which may insert the
      // nodes themselves.
      editor.registerCommand(
        SELECTION_INSERT_CLIPBOARD_NODES_COMMAND,
        ({nodes}) => {
          $keepRefusedLinksAsText(nodes);
          return false;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    [editor],
  );
  return null;
}
