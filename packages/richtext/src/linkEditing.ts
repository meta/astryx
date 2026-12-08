// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file linkEditing.ts
 * @input An entered address, or a Lexical node; uses @lexical/link and
 *   linkUtils' sanitizeUrl.
 * @output Exports toLinkHref and $isActingLink
 * @position Internal to RichText. The link rules RichTextEditorToolbar's link
 *   popover applies: which address an entry becomes, and which node counts as
 *   a link.
 */

import {$isAutoLinkNode, $isLinkNode, type LinkNode} from '@lexical/link';
import type {LexicalNode} from 'lexical';
import {sanitizeUrl} from './linkUtils';

/**
 * The address an entry becomes under the link rules (`sanitizeUrl`), or null
 * when the rules refuse it.
 */
export function toLinkHref(entered: string): string | null {
  const href = sanitizeUrl(entered.trim());
  return href === 'about:blank' ? null : href;
}

/**
 * Whether `node` acts as a link. An unlinked auto-link renders as plain text,
 * so it does not.
 */
export function $isActingLink(
  node: LexicalNode | null | undefined,
): node is LinkNode {
  return $isLinkNode(node) && !($isAutoLinkNode(node) && node.getIsUnlinked());
}
