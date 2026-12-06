// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RichTextEditorAutoLinkPlugin.tsx
 * @input Lexical's `AutoLinkPlugin` and the URL and email matchers in `linkUtils`
 * @output `RichTextEditorAutoLinkPlugin`, its props, and `DEFAULT_LINK_MATCHERS`
 * @position @astryxdesign/richtext: a plugin for RichTextEditor's `plugins`
 *   slot that links URLs and emails as they are typed, outside code blocks
 *
 * SYNC: When modified, update:
 * - /packages/richtext/src/index.ts (exports / barrel)
 * - /packages/richtext/src/RichTextEditorAutoLinkPlugin.doc.mjs (component docs)
 * - /packages/richtext/src/RichTextEditor.doc.mjs (usage notes)
 * - /packages/richtext/src/RichTextEditorAutoLinkPlugin.test.tsx (tests)
 * - /packages/richtext/src/RichTextEditor.test.tsx (tests)
 * - /apps/storybook/stories/RichTextEditor.stories.tsx (story)
 */

import {
  AutoLinkPlugin,
  createLinkMatcherWithRegExp,
  type LinkMatcher,
} from '@lexical/react/LexicalAutoLinkPlugin';
import {useMemo} from 'react';
import {$isCodeNode} from '@lexical/code';
import type {ElementNode} from 'lexical';
import {URL_MATCHER, EMAIL_MATCHER, sanitizeUrl} from './linkUtils';

/**
 * Attributes written onto every auto-created link so it opens in a new tab.
 * `rel="noopener noreferrer"` is required whenever `target="_blank"` is set, to
 * prevent reverse-tabnabbing.
 */
export const NEW_TAB_LINK_ATTRIBUTES = {
  target: '_blank',
  rel: 'noopener noreferrer',
} as const;

/**
 * Default matchers: bare URLs (defaulting to `https://` when scheme-less) and
 * email addresses (as `mailto:` links). Both carry {@link NEW_TAB_LINK_ATTRIBUTES}.
 * URLs are passed through {@link sanitizeUrl} so only http/https/mailto/tel
 * schemes are ever written.
 */
export const DEFAULT_LINK_MATCHERS: LinkMatcher[] = [
  text => {
    const match = createLinkMatcherWithRegExp(URL_MATCHER, url =>
      sanitizeUrl(url),
    )(text);
    return match ? {...match, attributes: NEW_TAB_LINK_ATTRIBUTES} : null;
  },
  text => {
    const match = createLinkMatcherWithRegExp(
      EMAIL_MATCHER,
      email => `mailto:${email}`,
    )(text);
    return match ? {...match, attributes: NEW_TAB_LINK_ATTRIBUTES} : null;
  },
];

/** `matcher` with its URL passed through {@link sanitizeUrl}. */
function sanitizingMatcher(matcher: LinkMatcher): LinkMatcher {
  return text => {
    const match = matcher(text);
    return match ? {...match, url: sanitizeUrl(match.url)} : null;
  };
}

// Text in a code block is never linked. The upstream plugin registers again
// when this array changes. Keep it a module constant.
const EXCLUDE_PARENTS: ((parent: ElementNode) => boolean)[] = [$isCodeNode];

export interface RichTextEditorAutoLinkPluginProps {
  /**
   * Link matchers to use. Defaults to {@link DEFAULT_LINK_MATCHERS} (URLs +
   * emails, opening in a new tab). An array you pass replaces the defaults:
   * to keep URL and email links, spread {@link DEFAULT_LINK_MATCHERS} into it.
   * Build each extra matcher (e.g. product-specific shortform references) with
   * `createLinkMatcherWithRegExp` from `@lexical/react/LexicalAutoLinkPlugin`.
   * Its links open in the same tab unless the matcher returns its own
   * target, for example {@link NEW_TAB_LINK_ATTRIBUTES} as `attributes`.
   * Every matcher's URL goes through {@link sanitizeUrl}, as the defaults'
   * do, so a link never stores a scheme other than http, https, mailto or
   * tel: any other URL is written as `about:blank`.
   */
  matchers?: LinkMatcher[];
  /**
   * Called when a link is created, updated, or removed by auto-linking.
   * Receives the new URL (or `null` when removed) and the previous URL.
   */
  onChange?: (url: string | null, prevUrl: string | null) => void;
}

/**
 * Automatically converts typed/pasted URLs and email addresses into links.
 * Render it inside the editor's `plugins` slot — it reaches the editor via
 * `useLexicalComposerContext()`, so it must live within the editor's
 * `LexicalComposer`. Requires `AutoLinkNode` (registered by default).
 * `lexical` and `@lexical/*` are optional peer dependencies: install them to
 * use it.
 *
 * The plugin is a thin pass-through over Lexical's `AutoLinkPlugin`. It uses
 * the stock matcher shape (`createLinkMatcherWithRegExp` with `attributes`),
 * so an application adds its own link syntax through `matchers` without a
 * fork. An application that needs a different transform puts its own plugin
 * in the same slot.
 *
 * @example
 * ```
 * import {RichTextEditor, RichTextEditorAutoLinkPlugin} from '@astryxdesign/richtext';
 *
 * <RichTextEditor
 *   label="Notes"
 *   plugins={<RichTextEditorAutoLinkPlugin />}
 * />
 * ```
 */
export function RichTextEditorAutoLinkPlugin({
  matchers = DEFAULT_LINK_MATCHERS,
  onChange,
}: RichTextEditorAutoLinkPluginProps) {
  // The upstream plugin registers again when this array changes, so keep
  // one array for each `matchers` array.
  const sanitizedMatchers = useMemo(
    () => matchers.map(sanitizingMatcher),
    [matchers],
  );
  return (
    <AutoLinkPlugin
      matchers={sanitizedMatchers}
      onChange={onChange}
      excludeParents={EXCLUDE_PARENTS}
    />
  );
}

RichTextEditorAutoLinkPlugin.displayName = 'RichTextEditorAutoLinkPlugin';
