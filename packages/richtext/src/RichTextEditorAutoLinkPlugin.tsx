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
import {useCallback, useMemo} from 'react';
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

// Schemes that run script or render a document when a link opens. The
// browser ignores control characters and whitespace when it reads a scheme,
// so the check does too.
const BLOCKED_SCHEMES = new Set(['javascript', 'vbscript', 'data']);

/**
 * `url` as given, or `about:blank` when its scheme is blocked. A URL with no
 * scheme, such as a path or a fragment, stays as given.
 */
function blankBlockedScheme(url: string): string {
  // eslint-disable-next-line no-control-regex
  const normalized = url.replace(/[\u0000-\u001F\u007F\s]/g, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(normalized)?.[1];
  return scheme != null && BLOCKED_SCHEMES.has(scheme.toLowerCase())
    ? 'about:blank'
    : url;
}

function withBlockedSchemesBlanked(matcher: LinkMatcher): LinkMatcher {
  return text => {
    const match = matcher(text);
    return match ? {...match, url: blankBlockedScheme(match.url)} : null;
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
   * A matcher URL follows the editor's link-safety rule: a URL whose scheme
   * the rule blocks is stored as `about:blank`. Any other URL stays as the
   * matcher returns it, a path or a fragment included.
   */
  matchers?: LinkMatcher[];
  /**
   * Called when a link is created, updated, or removed by auto-linking.
   * Receives the new URL (or `null` when removed) and the previous URL.
   * Either one, when the link-safety rule blocks it, is reported as
   * `about:blank`.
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
  // The upstream plugin registers again when this array or callback changes,
  // so each follows only its own prop.
  const safeMatchers = useMemo(
    () => matchers.map(withBlockedSchemesBlanked),
    [matchers],
  );
  // A link loaded from saved content can still hold a blocked URL, which
  // reaches `onChange` as the previous URL when the link changes.
  const reportChange = useCallback(
    (url: string | null, prevUrl: string | null) =>
      onChange?.(
        url == null ? null : blankBlockedScheme(url),
        prevUrl == null ? null : blankBlockedScheme(prevUrl),
      ),
    [onChange],
  );
  return (
    <AutoLinkPlugin
      matchers={safeMatchers}
      onChange={onChange == null ? undefined : reportChange}
      excludeParents={EXCLUDE_PARENTS}
    />
  );
}

RichTextEditorAutoLinkPlugin.displayName = 'RichTextEditorAutoLinkPlugin';
