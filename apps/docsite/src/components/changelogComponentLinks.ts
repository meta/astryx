// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file changelogComponentLinks.ts
 * @input The documented component and hook names, and the cutoff version of
 *   the changelog's package.
 * @output A Markdown plugin that links component names in release notes by
 *   each release section's rule: at or below the cutoff, every
 *   bare name or its XDS-prefixed alias; elsewhere, only a code span that
 *   holds one such name.
 * @position Passed to the changelog's Markdown by ChangelogView. It runs on
 *   the text the renderer itself parsed, so fenced code and links stay as
 *   their authors wrote them.
 */

import type {
  MarkdownAstExtensionNode,
  MarkdownAstRoot,
} from '@astryxdesign/core/Markdown';
import {
  createMarkdownPlugin,
  createMarkdownTextTransform,
} from '@astryxdesign/core/Markdown/plugins';
import type {
  MarkdownPluginEntry,
  MarkdownTransformContext,
} from '@astryxdesign/core/Markdown/plugins';
import {
  linksBareComponentNames,
  releaseHeadingVersion,
} from '../lib/changelogCutoffs';
import {RELEASE_HEADING, componentLinkTargets} from './changelogLinkify';
import {componentCodeSpanName} from './componentCodeSpan';

type Root = MarkdownAstRoot<MarkdownAstExtensionNode>;
type Block = Root['children'][number];

interface Node {
  readonly type: string;
  readonly value?: string;
  readonly url?: string;
  readonly depth?: number;
  readonly children?: readonly Node[];
  readonly position?: {
    readonly start: {readonly offset?: number};
    readonly end: {readonly offset?: number};
  };
}

/** Nodes whose text stays as written in a section that links marked names. */
const KEEP_AS_WRITTEN = new Set(['heading', 'link', 'code', 'extension']);

/**
 * The version of a release heading, or null for any other block. The heading
 * must be a literal `# X.Y.Z` line in the source, as the page split reads it:
 * an escaped, encoded or indented heading that renders the same text is not
 * a release heading.
 */
function headingVersion(block: Block, source: string): string | null {
  const node = block as Node;
  if (node.type !== 'heading' || node.depth !== 1) {
    return null;
  }
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start == null || end == null) {
    return null;
  }
  const line = source.slice(start, end).trimEnd();
  return RELEASE_HEADING.test(line)
    ? releaseHeadingVersion(line.replace(/^#\s+/, ''))
    : null;
}

export function createChangelogComponentLinks(
  names: readonly string[],
  cutoff: string | null,
): MarkdownPluginEntry<never> | null {
  if (names.length === 0) {
    return null;
  }
  const {hrefs, alternation} = componentLinkTargets(names);
  const documented = new Set(names);
  const isDocumented = (name: string) => documented.has(name);

  const linkBareNames = createMarkdownTextTransform({
    pattern: new RegExp(`\\b(?:${alternation})\\b`, 'g'),
    replace: match => ({
      type: 'link',
      url: hrefs.get(match[0]) ?? '',
      children: [{type: 'text', value: match[0]}],
    }),
  });

  const linkCodeSpans = (node: Node): Node => {
    if (node.type === 'inlineCode') {
      const name = componentCodeSpanName(node.value ?? '', isDocumented);
      return name == null
        ? node
        : {type: 'link', url: `/components/${name}`, children: [node]};
    }
    if (node.children == null || KEEP_AS_WRITTEN.has(node.type)) {
      return node;
    }
    let changed = false;
    const children = node.children.map(child => {
      const next = linkCodeSpans(child);
      changed ||= next !== child;
      return next;
    });
    return changed ? {...node, children} : node;
  };

  const linkSection = (
    blocks: Block[],
    version: string | null,
    context: MarkdownTransformContext,
  ): readonly Block[] => {
    if (linksBareComponentNames(cutoff, version)) {
      return linkBareNames({type: 'root', children: blocks}, context).children;
    }
    return blocks.map(block => linkCodeSpans(block as Node) as Block);
  };

  return createMarkdownPlugin({
    name: 'docsite-changelog-component-links',
    apiVersion: 1,
    transform: (document, context) => {
      const children: Block[] = [];
      let section: Block[] = [];
      let version: string | null = null;
      for (const block of document.children) {
        const next = headingVersion(block, context.source);
        if (next != null) {
          children.push(...linkSection(section, version, context));
          section = [];
          version = next;
        }
        section.push(block);
      }
      children.push(...linkSection(section, version, context));
      return {...document, children};
    },
  });
}
