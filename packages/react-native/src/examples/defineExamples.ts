// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ComponentExamples} from './types';

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PLATFORMS = new Set(['ios', 'android']);

/**
 * The status an examples file's gaps give it: no gaps → 'implemented'; every gap a platform difference →
 * 'platform-differences'; any web behaviour missing → 'partial'. 'mobile-only' is declared (a library addition).
 */
export function derivedStatus(
  e: Pick<ComponentExamples<unknown>, 'status' | 'gaps'>,
): ComponentExamples<unknown>['status'] {
  if (e.status === 'mobile-only') {
    return 'mobile-only';
  }
  if (e.gaps.length === 0) {
    return 'implemented';
  }
  return e.gaps.every(gap => gap.kind === 'platform')
    ? 'platform-differences'
    : 'partial';
}

/** Every rule a single examples file can break, as messages; empty when valid. */
export function validateExamples(e: ComponentExamples<unknown>): string[] {
  const problems: string[] = [];
  const where = `examples "${e.name}"`;
  if (!e.name) {
    problems.push('examples: name is required');
  }
  if (e.catalog !== undefined && e.catalog !== 'library-addition') {
    problems.push(`${where}: catalog must be 'library-addition' when set`);
  }
  if (
    e.status !== 'implemented' &&
    e.status !== 'platform-differences' &&
    e.status !== 'partial' &&
    e.status !== 'mobile-only'
  ) {
    problems.push(
      `${where}: status must be 'implemented', 'platform-differences', 'partial' or 'mobile-only'`,
    );
  }
  if (e.status === 'mobile-only' && e.catalog !== 'library-addition') {
    problems.push(
      `${where}: status 'mobile-only' is for a library addition (a name with no web counterpart)`,
    );
  }
  if (e.gaps.some(gap => gap.kind !== 'platform' && gap.kind !== 'missing')) {
    problems.push(`${where}: every gap needs kind 'platform' or 'missing'`);
  }
  const derived = derivedStatus(e);
  if (e.status !== derived) {
    problems.push(
      `${where}: status '${e.status}' does not match its gaps, which give '${derived}'`,
    );
  }
  if (e.status === 'mobile-only' && e.gaps.length === 0) {
    problems.push(`${where}: status 'mobile-only' needs at least one gap`);
  }
  if (e.gaps.some(gap => !gap.text.trim())) {
    problems.push(`${where}: gaps must be non-empty sentences`);
  }
  const additions = e.nativeAdditions ?? [];
  if (
    additions.some(addition => !addition.trim()) ||
    new Set(additions).size !== additions.length
  ) {
    problems.push(
      `${where}: nativeAdditions must be distinct, non-empty names`,
    );
  }
  if (e.platforms.length === 0) {
    problems.push(`${where}: platforms must name at least one platform`);
  }
  for (const platform of e.platforms) {
    if (!PLATFORMS.has(platform)) {
      problems.push(`${where}: unknown platform "${platform}"`);
    }
  }
  if (e.examples.length === 0) {
    problems.push(`${where}: at least one example ('default') is required`);
  } else if (e.examples[0]?.id !== 'default') {
    problems.push(`${where}: the first example must have id 'default'`);
  }
  const ids = new Set<string>();
  for (const example of e.examples) {
    if (!KEBAB.test(example.id)) {
      problems.push(`${where}: example id "${example.id}" is not kebab-case`);
    }
    if (ids.has(example.id)) {
      problems.push(`${where}: duplicate example id "${example.id}"`);
    }
    ids.add(example.id);
    if (!example.title.trim()) {
      problems.push(`${where}: example "${example.id}" needs a title`);
    }
    for (const platform of example.platforms ?? []) {
      if (!e.platforms.includes(platform)) {
        problems.push(
          `${where}: example "${example.id}" targets "${platform}", which the component does not offer`,
        );
      }
    }
  }
  const exampleIds = new Set(ids);
  for (const story of e.stories ?? []) {
    if (!KEBAB.test(story.id)) {
      problems.push(`${where}: story id "${story.id}" is not kebab-case`);
    }
    if (ids.has(story.id)) {
      problems.push(
        `${where}: story id "${story.id}" repeats an example or story id`,
      );
    }
    ids.add(story.id);
    if (!story.label.trim()) {
      problems.push(`${where}: story "${story.id}" needs a label`);
    }
    if (story.example !== undefined && !exampleIds.has(story.example)) {
      problems.push(
        `${where}: story "${story.id}" names no example "${story.example}"`,
      );
    }
  }
  const covers = new Set<string>();
  for (const name of e.covers ?? []) {
    if (name === e.name || covers.has(name)) {
      problems.push(`${where}: covers lists "${name}" twice or names itself`);
    }
    covers.add(name);
  }
  return problems;
}

/**
 * Declares a component's examples. Returns its argument unchanged after validation; an invalid file
 * throws at module load so the doc site and tests fail loudly instead of rendering a partial page.
 */
export function defineExamples<P>(
  e: ComponentExamples<P>,
): ComponentExamples<P> {
  const problems = validateExamples(e as ComponentExamples<unknown>);
  if (problems.length) {
    throw new Error(`defineExamples: ${problems.join('; ')}`);
  }
  return e;
}
