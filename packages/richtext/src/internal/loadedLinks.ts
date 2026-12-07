// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loadedLinks.ts
 * @input Uses coreRefusesUrl from markdownCharacterReferences.
 * @output Exports withoutRefusedLinks, which returns a serialized editor state
 *   with every link whose destination core Markdown refuses replaced by its
 *   own children, the way a Markdown import of the same link keeps its text.
 * @position Used by RichTextEditor for its `defaultValue` before Lexical
 *   parses it. A state with no such link is returned as given.
 */

import {coreRefusesUrl} from '../markdownCharacterReferences';

interface SerializedNode {
  type?: unknown;
  url?: unknown;
  children?: unknown;
}

const LINK_TYPES = new Set(['link', 'autolink']);

function isRefusedLink(node: SerializedNode): boolean {
  return (
    typeof node.type === 'string' &&
    LINK_TYPES.has(node.type) &&
    typeof node.url === 'string' &&
    coreRefusesUrl(node.url)
  );
}

/** `children` with each refused link replaced by its own children, at any depth. */
function unwrapChildren(children: unknown[]): {
  children: unknown[];
  changed: boolean;
} {
  let changed = false;
  const result: unknown[] = [];
  for (const child of children) {
    if (child == null || typeof child !== 'object') {
      result.push(child);
      continue;
    }
    const node = child as SerializedNode;
    const inner = Array.isArray(node.children)
      ? unwrapChildren(node.children)
      : null;
    if (isRefusedLink(node)) {
      changed = true;
      result.push(...(inner?.children ?? []));
      continue;
    }
    if (inner?.changed === true) {
      changed = true;
      result.push({...node, children: inner.children});
    } else {
      result.push(child);
    }
  }
  return {children: result, changed};
}

/**
 * Returns `serialized` with every link whose destination core Markdown
 * refuses replaced by its own children. A state that does not parse as JSON,
 * or that holds no such link, comes back unchanged.
 */
export function withoutRefusedLinks(serialized: string): string {
  let state: {root?: SerializedNode};
  try {
    state = JSON.parse(serialized) as {root?: SerializedNode};
  } catch {
    return serialized;
  }
  const root = state?.root;
  if (root == null || !Array.isArray(root.children)) {
    return serialized;
  }
  const {children, changed} = unwrapChildren(root.children);
  return changed
    ? JSON.stringify({...state, root: {...root, children}})
    : serialized;
}
