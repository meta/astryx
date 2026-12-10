// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file changelogComponentLinks.ts
 * @input The documented component and hook names.
 * @output A Markdown plugin that links each bare name in release-note prose,
 *   or its XDS-prefixed alias, to the name's component page.
 * @position Passed to the changelog's Markdown by ChangelogView. It runs on
 *   the text the renderer itself parsed, so code spans, fenced code and links
 *   stay as their authors wrote them.
 */

import {
  createMarkdownPlugin,
  createMarkdownTextTransform,
} from '@astryxdesign/core/Markdown/plugins';
import type {MarkdownPluginEntry} from '@astryxdesign/core/Markdown/plugins';

export function createChangelogComponentLinks(
  names: readonly string[],
): MarkdownPluginEntry<never> | null {
  if (names.length === 0) {
    return null;
  }
  const hrefs = new Map<string, string>();
  for (const name of names) {
    hrefs.set(name, `/components/${name}`);
    hrefs.set(`XDS${name}`, `/components/${name}`);
  }
  // Longest first, so `TabList` wins over `Tab` at the same position.
  const alternatives = [...hrefs.keys()]
    .sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  return createMarkdownPlugin({
    name: 'docsite-changelog-component-links',
    apiVersion: 1,
    transform: createMarkdownTextTransform({
      pattern: new RegExp(`\\b(?:${alternatives.join('|')})\\b`, 'g'),
      replace: match => ({
        type: 'link',
        url: hrefs.get(match[0]) ?? '',
        children: [{type: 'text', value: match[0]}],
      }),
    }),
  });
}
