// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file markdownLinkShortcut.test.tsx
 * @input A headless editor with the default nodes and the link Markdown
 *   shortcut transformer
 * @output Proof that a typed link whose destination core Markdown refuses
 *   stays as typed while an accepted one becomes a link
 * @position Colocated tests for markdownLink.ts (the typed shortcut)
 */

import {describe, expect, it} from 'vitest';
import {createHeadlessEditor} from '@lexical/headless';
import {$isLinkNode} from '@lexical/link';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  type LexicalNode,
} from 'lexical';
import {DEFAULT_NODES} from './editorNodes';
import {LINK_KEEPING_DESTINATIONS} from './markdownLink';

// A destination core Markdown refuses as a link.
const REFUSED_TARGET = 'data:text/plain,note';

function $linkUrls(node: LexicalNode): string[] {
  if ($isLinkNode(node)) {
    return [node.getURL()];
  }
  return $isElementNode(node) ? node.getChildren().flatMap($linkUrls) : [];
}

/** Runs the link shortcut on `typed`, as the editor does when it is typed. */
function typeLinkShortcut(typed: string): {links: string[]; text: string} {
  const editor = createHeadlessEditor({nodes: [...DEFAULT_NODES]});
  editor.update(
    () => {
      const text = $createTextNode(typed);
      $getRoot().append($createParagraphNode().append(text));
      const match = typed.match(LINK_KEEPING_DESTINATIONS.regExp);
      if (match == null) {
        throw new Error(`No link shortcut matches ${typed}`);
      }
      LINK_KEEPING_DESTINATIONS.replace?.(text, match);
    },
    {discrete: true},
  );
  return editor.read(() => ({
    links: $linkUrls($getRoot()),
    text: $getRoot().getTextContent(),
  }));
}

describe('the link Markdown shortcut', () => {
  it('leaves a typed link with a refused destination as typed', () => {
    expect(typeLinkShortcut(`[note](${REFUSED_TARGET})`)).toEqual({
      links: [],
      text: `[note](${REFUSED_TARGET})`,
    });
  });

  it('makes a typed link with an accepted destination a link', () => {
    expect(typeLinkShortcut('[site](https://example.com/)').links).toEqual([
      'https://example.com/',
    ]);
  });
});
