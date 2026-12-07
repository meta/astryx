// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pastedLinks.ts
 * @input Uses @lexical/link, lexical, and coreRefusesUrl and
 *   $unwrapRefusedLinks from markdownCharacterReferences.
 * @output Exports $keepRefusedLinksAsText, which keeps each clipboard link
 *   whose destination core Markdown refuses as its own text, the way a
 *   Markdown import of the same link does.
 * @position Called by CodePastePlugin's clipboard-insertion handler, ahead of
 *   every other insertion handler, for every paste and drop.
 */

import {$isLinkNode} from '@lexical/link';
import {$isElementNode, type LexicalNode} from 'lexical';
import {
  $unwrapRefusedLinks,
  coreRefusesUrl,
} from '../markdownCharacterReferences';

/**
 * Replaces each link in `nodes` whose destination core Markdown refuses with
 * its own children, in place, at any depth. The array is the one the
 * insertion reads after the handler, so the change reaches the document.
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
