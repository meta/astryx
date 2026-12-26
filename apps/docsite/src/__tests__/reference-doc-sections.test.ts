// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file How a docs page shows its sections. A section with no content shows
 * only its heading. A section whose blocks are all do and don't lists shows
 * them as one guidance table; an empty section has no blocks, so it is not
 * that kind of section. A simple page, one section that has content but no
 * heading blocks, shows it under the page title alone, with no section
 * heading and no outline. A lone empty section keeps its heading.
 */

import {describe, expect, it} from 'vitest';
import {
  buildOutline,
  isBestPracticesSection,
  showsSectionHeadings,
} from '../components/docs/docOutline';

describe('isBestPracticesSection', () => {
  it('is false for a section with no content, which shows its heading alone', () => {
    expect(isBestPracticesSection({title: 'Chart types', content: []})).toBe(
      false,
    );
  });

  it('is true for a section of do and don’t lists', () => {
    expect(
      isBestPracticesSection({
        title: 'Best practices',
        content: [
          {type: 'list', style: 'do', items: ['Label the axes.']},
          {type: 'list', style: 'dont', items: ['Rely on color alone.']},
        ],
      }),
    ).toBe(true);
  });

  it('is false for a section that mixes prose and guidance', () => {
    expect(
      isBestPracticesSection({
        title: 'Axes',
        content: [
          {type: 'prose', text: 'Axes turn positions into values.'},
          {type: 'list', style: 'do', items: ['Label the axes.']},
        ],
      }),
    ).toBe(false);
  });
});

describe('showsSectionHeadings', () => {
  const section = (title: string) => ({
    title,
    content: [{type: 'prose' as const, text: `${title} text.`}],
  });

  it('is false for a page with one section, which the page title heads', () => {
    expect(showsSectionHeadings([section('Overview')])).toBe(false);
  });

  it('is true for a page with one section that has heading blocks, so its outline lists them', () => {
    const sections = [
      {
        title: 'Overview',
        content: [
          {type: 'prose' as const, text: 'Intro.'},
          {type: 'heading' as const, level: 3 as const, text: 'Details'},
          {type: 'prose' as const, text: 'More.'},
        ],
      },
    ];
    expect(showsSectionHeadings(sections)).toBe(true);
    expect(buildOutline(sections).outline.map(item => item.label)).toEqual([
      'Overview',
      'Details',
    ]);
  });

  it('is true for a page whose one section is empty, so its heading shows', () => {
    expect(showsSectionHeadings([{title: 'Chart types', content: []}])).toBe(
      true,
    );
  });

  it('is false for a page whose one section is do and don’t lists', () => {
    expect(
      showsSectionHeadings([
        {
          title: 'Best practices',
          content: [{type: 'list', style: 'do', items: ['Label the axes.']}],
        },
      ]),
    ).toBe(false);
  });

  it('is true for a page with several sections', () => {
    expect(showsSectionHeadings([section('One'), section('Two')])).toBe(true);
  });
});
