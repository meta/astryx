// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type React from 'react';
import type {ComponentExample, ExampleState} from './types';

/** Merges an example's props with extra props (a grid cell, the stage's overrides); the extra props win. */
export function exampleProps<P>(
  example: ComponentExample<P>,
  stateProps?: Partial<P>,
): Partial<P> {
  return {...example.props, ...stateProps};
}

function makeState<P>(props: Partial<P>): ExampleState<P> {
  return {
    useValue<K extends keyof P>(
      key: K,
      initial: P[K],
    ): [P[K], (value: P[K]) => void] {
      const start = props[key] !== undefined ? (props[key] as P[K]) : initial;
      const [value, setValue] = useState<P[K]>(() => start);
      return [value, (next: P[K]) => setValue(() => next)];
    },
  };
}

export interface ExampleRendererProps<P> {
  example: ComponentExample<P>;
  /** Extra props applied over the example's own props (a grid cell, the stage's autofocus/inline overrides). */
  stateProps?: Partial<P>;
}

/**
 * Renders one example (or a story drawn as one, `storyExample`), optionally with extra props. `state.useValue` keeps
 * controlled values per mounted instance, so give each example/story its own element `key`. Shared by the doc-site
 * example host, captures and `renderEveryExample` (B02).
 */
export function ExampleRenderer<P>({
  example,
  stateProps,
}: ExampleRendererProps<P>): React.ReactElement {
  const props = exampleProps(example, stateProps);
  return example.render(props, makeState(props));
}
