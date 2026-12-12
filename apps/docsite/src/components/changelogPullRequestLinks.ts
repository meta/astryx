// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file changelogPullRequestLinks.ts
 * @input Release-note prose, as the changelog's Markdown parsed it.
 * @output A Markdown plugin that links each `#1234` reference to that pull
 *   request on GitHub.
 * @position Passed to the changelog's Markdown by ChangelogView. It runs on
 *   the text the renderer itself parsed, so code spans, fenced code and links
 *   stay as their authors wrote them.
 */

import {
  createMarkdownPlugin,
  createMarkdownTextTransform,
} from '@astryxdesign/core/Markdown/plugins';
import {GITHUB_REPO} from '../constants';

export const changelogPullRequestLinks = createMarkdownPlugin({
  name: 'docsite-changelog-pull-request-links',
  apiVersion: 1,
  transform: createMarkdownTextTransform({
    pattern: /(?<!\[)#(\d+)/g,
    requiredSubstrings: ['#'],
    replace: match => ({
      type: 'link',
      url: `${GITHUB_REPO}/pull/${match[1]}`,
      children: [{type: 'text', value: match[0]}],
    }),
  }),
});
