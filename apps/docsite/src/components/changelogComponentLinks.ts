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
import {componentLinkTargets} from './changelogLinkify';

export function createChangelogComponentLinks(
  names: readonly string[],
): MarkdownPluginEntry<never> | null {
  if (names.length === 0) {
    return null;
  }
  const {hrefs, alternation} = componentLinkTargets(names);

  return createMarkdownPlugin({
    name: 'docsite-changelog-component-links',
    apiVersion: 1,
    transform: createMarkdownTextTransform({
      pattern: new RegExp(`\\b(?:${alternation})\\b`, 'g'),
      replace: match => ({
        type: 'link',
        url: hrefs.get(match[0]) ?? '',
        children: [{type: 'text', value: match[0]}],
      }),
    }),
  });
}
