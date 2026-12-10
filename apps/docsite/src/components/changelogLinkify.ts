// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Pure markdown post-processors. Each turns a raw pattern in authored markdown
 * into a markdown link before it is handed to a renderer. Kept side-effect-free
 * so they can be unit tested without rendering the component.
 *
 * `linkifyPRs` / `linkifyContributors` / `stripTitle` are changelog-specific.
 * The changelog links component names in its Markdown instead
 * (changelogComponentLinks.ts), with `componentLinkTargets` below.
 */

import {GITHUB_REPO} from '../constants';

// GitHub profile base, derived from the repo URL (e.g. https://github.com).
const GITHUB_HOST = new URL(GITHUB_REPO).origin;

/** Turn `#1234` PR references into links to the GitHub PR. */
export function linkifyPRs(markdown: string): string {
  return markdown.replace(/(?<!\[)#(\d+)/g, `[#$1](${GITHUB_REPO}/pull/$1)`);
}

/**
 * Link the `#### Contributors` bullets to GitHub profiles. The changelog
 * formatter (scripts/format-changelogs.mjs) emits each contributor as a
 * standalone `- @handle` bullet, so we match a list item whose entire content
 * is a single handle. This deliberately avoids package-name bullets like
 * `- @astryxdesign/core` (they contain a `/` and are backticked) and inline
 * `@` mentions in prose. The handle pattern follows GitHub's username rules
 * (alphanumeric or hyphens, no leading/trailing hyphen, max 39 chars).
 */
export function linkifyContributors(markdown: string): string {
  return markdown.replace(
    /^(\s*-\s+)@([A-Za-z\d](?:[A-Za-z\d-]{0,37}[A-Za-z\d])?)[ \t]*$/gm,
    `$1[@$2](${GITHUB_HOST}/$2)`,
  );
}

/**
 * The page each documented name links to, for the name and its XDS alias, and
 * an alternation that matches any of them, longest first so `TabList` wins
 * over `Tab` at the same position. The changelog's Markdown plugin
 * (changelogComponentLinks.ts) links through it.
 */
export function componentLinkTargets(names: readonly string[]): {
  hrefs: ReadonlyMap<string, string>;
  alternation: string;
} {
  const hrefs = new Map<string, string>();
  for (const name of names) {
    hrefs.set(name, `/components/${name}`);
    hrefs.set('XDS' + name, `/components/${name}`);
  }
  const alternation = [...hrefs.keys()]
    .sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return {hrefs, alternation};
}

/** The version heading that starts each release in a package's changelog. */
export const RELEASE_HEADING = /^#\s+\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/** Add a visible note to release sections that contain only a version heading. */
export function addEmptyReleasePlaceholders(markdown: string): string {
  return markdown
    .split(/\n+---\n+/)
    .map(section => {
      const trimmed = section.trim();
      return RELEASE_HEADING.test(trimmed)
        ? `${trimmed}\n\n_No changes in this release._`
        : trimmed;
    })
    .join('\n\n---\n\n');
}

/** Strip the leading `# Title` line (the package name h1) from a changelog. */
export function stripTitle(markdown: string): string {
  return markdown.replace(/^#\s+.+\n+/, '');
}
