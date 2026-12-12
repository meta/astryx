// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The changelog links pull-request references only in prose the
 *   renderer parsed.
 *
 * Renders a changelog page the way ChangelogNotes does: core Markdown with the
 * changelog's link plugins, over the page's Markdown from changelogPage. Code
 * spans and fenced blocks must render exactly as core parses them from that
 * Markdown, with no plugin.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {Markdown} from '@astryxdesign/core/Markdown';
import {parseMarkdownAst} from '@astryxdesign/core/Markdown/parser';
import {changelogPullRequestLinks} from '../components/changelogPullRequestLinks';
import {changelogPage} from '../lib/changelogPages';

// The docsite's own StyleX is compiled by its Babel build, not by Vitest.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
  firstThatWorks: <T,>(...values: T[]) => values[0],
  defineMarker: () => ({}),
  defineConsts: <T,>(values: T) => values,
  defineVars: <T,>(values: T) => values,
  keyframes: () => 'keyframes',
  when: {ancestor: () => ':hover', descendant: () => ':hover'},
}));

const PULL = 'https://github.com/meta/astryx/pull/';

function renderPage(notes: string[]): {html: string; source: string} {
  const content = ['# @astryxdesign/core', '', '# 0.7.12', '', ...notes].join(
    '\n',
  );
  const page = changelogPage([{pkg: '@astryxdesign/core', content}], 'core', 1);
  const source = page?.markdown ?? '';
  const html = renderToStaticMarkup(
    <Markdown headingLevelStart={2} plugins={[changelogPullRequestLinks]}>
      {source}
    </Markdown>,
  );
  return {html, source};
}

/** The text of every code span and fenced block core parses from the source. */
function parsedCode(source: string): string[] {
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (node == null || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const {type, value} = node as {type?: string; value?: unknown};
    if (
      (type === 'inlineCode' || type === 'code') &&
      typeof value === 'string'
    ) {
      out.push(value);
    }
    Object.values(node).forEach(walk);
  };
  walk(parseMarkdownAst(source));
  return out;
}

function decode(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

/** The text of every rendered `code` element, inline or in a fenced block. */
function renderedCode(html: string): string {
  return Array.from(
    html.matchAll(/<code\b[^>]*>([\s\S]*?)<\/code>/g),
    ([, inner]) => decode(inner),
  ).join('\n');
}

function hrefs(html: string): string[] {
  return Array.from(
    html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g),
    ([, href]) => href,
  );
}

describe('changelog pull-request links', () => {
  it('keeps a pull-request reference in a code span as code', () => {
    // Verbatim from the core changelog (0.7.12).
    const {html, source} = renderPage(ISSUE);
    expect(renderedCode(html)).not.toContain(PULL);
    for (const code of parsedCode(source)) {
      expect(renderedCode(html)).toContain(code);
    }
    expect(hrefs(html)).toEqual([`${PULL}9969`]);
  });

  it('keeps a pull-request reference in a fenced block as code', () => {
    // Verbatim from the core changelog: a four-tick fence that shows a
    // three-tick line with a reference.
    const {html} = renderPage(FENCE);
    expect(renderedCode(html)).not.toContain(PULL);
    expect(renderedCode(html)).toContain('``` (#5310)');
  });

  it('links a reference in prose, and leaves a bracketed one alone', () => {
    const {html} = renderPage(['- Fix the spinner (#2717) and [#12] as text.']);
    expect(hrefs(html)).toEqual([`${PULL}2717`]);
  });
});

const ISSUE = [
  '- Hook docs for `useLinkify`, so `astryx hook useLinkify` and `astryx search` return it, and a `useLinkify — Links in a Comment Thread` example block: plain-text comments where the URL and email become Links and a custom `#123` issue-reference pattern shows the patterns option, while a comment without matches stays plain. (#9969)',
];

const FENCE = [
  '- Table: let `useTableSelection` opt out of the checked-row accent wash',
  '  The selection plugin paints checked rows by writing `backgroundColor` straight onto each `<tr>` from its row ref callback. An inline style outranks anything StyleX can layer on, so a product that wanted the row background for its own meaning had no way to reclaim it short of forking the plugin.',
  '',
  '  `hasRowHighlight` turns the wash off. It defaults to `true`, so existing tables are untouched. Only the background is dropped — `aria-selected` is still set and removed exactly as before, since that is the half of the state screen readers read.',
  '',
  '  ````tsx',
  '  useTableSelection({...config, hasRowHighlight: false});',
  '  ``` (#5310)',
  '  ````',
  '',
  '- TabList: a strip that switches panels in place can now say so with `role="tablist"`, and it speaks the WAI-ARIA tabs pattern — `role="tablist"` on the strip, `role="tab"` and `aria-selected` on the tabs, and `aria-controls` pointing at the panel each tab opens, from a new `panelId` prop on `Tab`. There is no new prop for the switch: `TabList` declares `role?: AriaRole` and reads it, the way `LayoutHeader`, `LayoutContent` and `LayoutPanel` already declare and document theirs. The keyboard behaviour the pattern asks for was already there: arrows move between tabs, Tab leaves the strip. Under the asserted role the strip takes only the horizontal arrows, leaving ArrowUp and ArrowDown to scroll the page.',
];
