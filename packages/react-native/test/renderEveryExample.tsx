// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Renders every example and every Storybook story (`authoredStories`: the examples, then `stories`) of a component
 * under both modes and both test themes
 * (rn-library.md section 8.1 item 1): each render must produce output and unmount cleanly; the Jest setup
 * fails the test on any console warning or error. Returns one entry per render with its JSON tree; pass
 * `{keepMounted: true}` to keep the renderers mounted for further assertions (the caller unmounts them), and
 * `{themes}` to render under other fixture themes (`ALL_FIXTURE_THEMES` names every generated theme).
 *
 * Mock call history is cleared after each render (`jest.clearAllMocks()`): the jest preset's native-module and
 * component mocks record their arguments, and those `mock.calls` kept every unmounted tree alive across a loop of
 * renders. A test that wants to know whether something was logged during the renders collects
 * it in its own array (a spy implementation that pushes), not from `mock.calls` afterwards.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {
  ReactTestRenderer,
  ReactTestRendererJSON,
} from 'react-test-renderer';
import {ExampleRenderer} from '../src/examples/ExampleRenderer';
import {authoredStories} from '../src/examples/stories';
import type {ComponentExamples} from '../src/examples/types';
import {renderWithTheme, type FixtureThemeName} from './render';

export interface RenderedExample {
  /** The example's or story's id. */
  id: string;
  kind: 'example' | 'story';
  theme: string;
  mode: string;
  renderer: ReactTestRenderer;
  json: ReactTestRendererJSON | ReactTestRendererJSON[] | null;
}

const TWO_THEMES: readonly FixtureThemeName[] = ['neutral', 'y2k'];
const MODES = ['light', 'dark'] as const;

/** How many renders `renderEveryExample` makes per theme and mode: one per example and story. */
export function storyCount(examples: ComponentExamples<any>): number {
  return authoredStories(examples).length;
}

export function renderEveryExample(
  examples: ComponentExamples<any>,
  options: {keepMounted?: boolean; themes?: readonly FixtureThemeName[]} = {},
): RenderedExample[] {
  const results: RenderedExample[] = [];
  const themes = options.themes ?? TWO_THEMES;
  for (const entry of authoredStories(examples)) {
    const {example} = entry;
    for (const theme of themes) {
      for (const mode of MODES) {
        const where = `${examples.name} › ${entry.kind === 'story' ? 'story ' : ''}${entry.id} (${theme}, ${mode})`;
        const renderer = renderWithTheme(
          <ExampleRenderer example={example} />,
          {theme, mode},
        );
        const json = renderer.toJSON();
        if (json === null) {
          throw new Error(`renderEveryExample: ${where} rendered nothing`);
        }
        if (!options.keepMounted) {
          try {
            act(() => renderer.unmount());
          } catch (error) {
            throw new Error(
              `renderEveryExample: ${where} failed to unmount: ${(error as Error).message}`,
            );
          }
        }
        results.push({
          id: entry.id,
          kind: entry.kind as 'example' | 'story',
          theme,
          mode,
          renderer,
          json,
        });
        jest.clearAllMocks();
      }
    }
  }
  return results;
}
