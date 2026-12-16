// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The authored Explore orders source and the selected lesson.
 * @output A standalone copy of only the selected lesson and its shared chart.
 * @position Supplies Code, Copy, and Playground for Explore orders.
 */

import type {ExploreOrdersLesson} from './foundations-examples/ExploreOrders';

const sections = [
  'Shared chart',
  'Filter header',
  'Weekly sample data',
  'Selection',
  'Filtering',
  'Drill-down',
  'Legend toggle',
  'Preview entry',
] as const;
const lessonSections = {
  selection: 'Selection',
  filter: 'Filtering',
  drill: 'Drill-down',
  legend: 'Legend toggle',
} as const;

export function exploreOrdersSource(
  source: string,
  lesson: ExploreOrdersLesson,
): string {
  const boundaries = sections.map(section =>
    source.indexOf(`\n// ${section}\n`),
  );
  if (
    boundaries.some(
      (start, index) =>
        start < 0 || (index > 0 && start <= boundaries[index - 1]),
    )
  ) {
    return source;
  }

  const block = (section: (typeof sections)[number]) => {
    const index = sections.indexOf(section);
    return source
      .slice(boundaries[index] + section.length + 5, boundaries[index + 1])
      .trim();
  };
  const body = [
    block('Shared chart'),
    ...(lesson === 'legend' ? [] : [block('Filter header')]),
    block('Weekly sample data'),
    block(lessonSections[lesson]).replace(
      /^function /m,
      'export default function ',
    ),
  ].join('\n\n');

  const imports = source.slice(0, boundaries[0]).trim();
  const usedImports = imports
    .replace(
      /import \{([^}]+)\} from ('[^']+');/g,
      (_, names: string, module: string) => {
        const used = names
          .split(',')
          .map(name => name.trim())
          .filter(Boolean)
          .filter(name =>
            new RegExp(`\\b${name.replace(/^type /, '')}\\b`).test(body),
          );
        return used.length ? `import {${used.join(', ')}} from ${module};` : '';
      },
    )
    .split('\n')
    .filter(line => line.trim())
    .join('\n');

  return `${usedImports.replace("'use client';\n", "'use client';\n\n")}\n\n${body}\n`;
}
