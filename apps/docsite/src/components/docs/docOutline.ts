// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Section anchors, the outline, and the section kinds of a reference
 * doc page. Kept apart from ReferenceDocView so build scripts and tests can
 * check them without rendering. generate-data's docs-pages.mjs mirrors sectionIds for redirects.
 */

import type {OutlineItem} from '@astryxdesign/core/Outline';
import type {DocSection} from '../../generated/docsRegistry';

/** Slugify a section title into a stable, URL-safe anchor id. */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueSlug(
  value: string,
  seen: Map<string, number>,
  fallback: string,
): string {
  const base = slugify(value) || fallback;
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

/** A do or don't list: guidance the page shows as a badge table. */
export function isGuidanceList(
  block: DocSection['content'][number] | undefined,
): boolean {
  return (
    block?.type === 'list' && (block.style === 'do' || block.style === 'dont')
  );
}

/**
 * A section that holds only do and don't lists, which the page shows as one
 * guidance table under its heading. A section with no content is not one:
 * unless a view overrides it, it shows its heading alone.
 */
export function isBestPracticesSection(section: DocSection): boolean {
  return section.content.length > 0 && section.content.every(isGuidanceList);
}

/**
 * Whether a page shows its section headings and its outline. A simple page
 * does not: one section that has content but no heading blocks. The page
 * title already heads it, so a second heading and a one-item outline only
 * repeat it. ReferenceDocView applies this to the sections it renders, of
 * prose or of do and don't lists. A section that a view overrides renders
 * its own heading. A lone section with heading blocks keeps its heading and
 * its outline, which lists those blocks. A lone empty section keeps its
 * heading, because the heading is all it shows.
 */
export function showsSectionHeadings(sections: DocSection[]): boolean {
  if (sections.length !== 1) {
    return true;
  }
  const [section] = sections;
  return (
    section.content.length === 0 ||
    section.content.some(block => block.type === 'heading')
  );
}

/**
 * Whether a page's first section repeats the page title. That section shows
 * no heading and leaves the outline, because the page title already heads
 * it. It keeps its anchor, so a link to it opens the top of the page.
 */
export function opensWithPageTitle(
  sections: DocSection[],
  title: string,
): boolean {
  return sections[0]?.title === title;
}

export function normalizeHeadingLevel(
  level: number | undefined,
): 3 | 4 | 5 | 6 {
  return level === 4 || level === 5 || level === 6 ? level : 3;
}

/**
 * Build unique anchor ids for sections and nested heading blocks, deduping
 * collisions so every outline link resolves to exactly one element.
 */
export function buildOutline(sections: DocSection[]): {
  sectionIds: string[];
  blockIds: Map<string, string>;
  outline: OutlineItem[];
} {
  const seen = new Map<string, number>();
  const sectionIds: string[] = [];
  const blockIds = new Map<string, string>();
  const outline: OutlineItem[] = [];

  sections.forEach((section, sectionIndex) => {
    const sectionId = uniqueSlug(section.title, seen, 'section');
    sectionIds.push(sectionId);
    outline.push({
      id: sectionId,
      label: section.title,
      level: 2,
    });

    section.content.forEach((block, blockIndex) => {
      if (block.type !== 'heading' || !block.text) {
        return;
      }
      const blockId = uniqueSlug(
        `${section.title} ${block.text}`,
        seen,
        `${sectionId}-heading`,
      );
      blockIds.set(`${sectionIndex}:${blockIndex}`, blockId);
      outline.push({
        id: blockId,
        label: block.text,
        level: normalizeHeadingLevel(block.level),
      });
    });
  });

  return {sectionIds, blockIds, outline};
}
