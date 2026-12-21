// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {
  AnyComponentExamples,
  ComponentExample,
  ComponentExamples,
  ComponentStory,
} from './types';

/**
 * One entry of a component's Storybook: a curated example (`kind: 'example'`) or an authored story (`'story'`), drawn
 * through `example` — the story as an example the renderers already draw (its label as the title, its props over the
 * base example's, its own render or the base example's). `id` is unique in the file; tools address it as
 * `<Component>/<id>`. Grid crossings (`ComponentExamples.grid`) need the contract's closed values and are added by the
 * example app (`storiesOf` in the example app's example host).
 */
export interface StoryEntry<P = unknown> {
  id: string;
  label: string;
  kind: 'example' | 'story' | 'grid';
  example: ComponentExample<P>;
}

/** A story as an example: the base example's platforms, its props under the story's, the story's render or the base's. */
export function storyExample<P>(
  file: ComponentExamples<P>,
  story: ComponentStory<P>,
): ComponentExample<P> {
  const base =
    file.examples.find(entry => entry.id === (story.example ?? 'default')) ??
    file.examples[0]!;
  return {
    id: story.id,
    title: story.label,
    ...(base.platforms ? {platforms: base.platforms} : null),
    props: {...base.props, ...(story.props ?? {})},
    render: story.render ?? base.render,
  };
}

/** Every curated example, then every authored story, in file order (no grid crossings). */
export function authoredStories(file: AnyComponentExamples): StoryEntry[] {
  return [
    ...file.examples.map(example => ({
      id: example.id,
      label: example.title,
      kind: 'example' as const,
      example,
    })),
    ...(file.stories ?? []).map(story => ({
      id: story.id,
      label: story.label,
      kind: 'story' as const,
      example: storyExample(file, story),
    })),
  ];
}

/** Props without some keys: a story that drops a prop its base example sets (`exactOptionalPropertyTypes` forbids `undefined`). */
export function withoutProps<P>(
  props: Partial<P>,
  ...keys: ReadonlyArray<keyof P>
): Partial<P> {
  const rest = {...props};
  for (const key of keys) {
    delete rest[key];
  }
  return rest;
}
