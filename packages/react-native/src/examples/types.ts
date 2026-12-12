// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The examples contract (rn-library.md section 3.8). Every `<Name>.examples.tsx` exports
 * `export const examples = defineExamples<NameProps>({…})`. The doc-site app, captures and tests
 * consume these through `@astryxdesign/react-native/examples`.
 *
 * `scripts/generate-index.mjs` reads `name`, `status`, `gaps`, `platforms`, `covers`, every example `id`
 * and every story `id` statically, so those must be written as literals.
 *
 * Two audiences: `examples` are the few curated examples the component page shows (title, preview,
 * code); `stories` and `grid` feed the component's Storybook screen only, which lists every example plus every story
 * (states, variants, prop crossings, edge cases) for people and tools (`storiesOf`).
 */
import type React from 'react';

export type ExamplePlatform = 'ios' | 'android';

/**
 * How a component differs from its web counterpart, one sentence per difference. `kind` says whether it can close:
 * `'platform'` — a platform limit or a deliberate difference (React Native has no such API, the contract reader's
 * naming rules, the native control's own drawing or behaviour); `'missing'` — web behaviour not built yet.
 */
export interface ExampleGap {
  kind: 'platform' | 'missing';
  text: string;
}

export interface ExampleState<P> {
  /**
   * Controlled-pair helper: value + setter kept per example instance; knobs and typing both work.
   * The initial value is the rendered props' value for `key` when set (so a story's
   * `{isOpen: true}` opens an overlay), else `initial`.
   */
  useValue<K extends keyof P>(
    key: K,
    initial: P[K],
  ): [P[K], (value: P[K]) => void];
}

/**
 * One Storybook story: a labelled stage on the component's Storybook screen, never on the page. Tools address it as
 * `<Component>/<id>`.
 */
export interface ComponentStory<P> {
  /** kebab-case, unique among the file's example and story ids. */
  id: string;
  /** A short human label ("Disabled", "Long label, two lines"). */
  label: string;
  /** The example whose props and render it starts from; omit for 'default'. */
  example?: string;
  /** Props over that example's props. */
  props?: Partial<P>;
  /** Its own composition instead of the example's render (edge cases that need more than props). */
  render?: (props: Partial<P>, state: ExampleState<P>) => React.ReactElement;
}

export interface ComponentExample<P> {
  /** kebab-case, unique in the file; 'default' required and first. */
  id: string;
  title: string;
  description?: string;
  /** Omit = both. */
  platforms?: ReadonlyArray<ExamplePlatform>;
  /** 'default' starts from seed(). */
  props: Partial<P>;
  render: (props: Partial<P>, state: ExampleState<P>) => React.ReactElement;
  /**
   * The render's composition as JSX source, for an example whose content lives in `render` (children, slots, a
   * wrapping layout) rather than in `props`; the doc site's Code panel prefers it over the props snippet. Optional.
   */
  source?: string;
}

export interface ComponentExamples<P = unknown> {
  /** Manifest name, or a library addition's own name when `catalog` is set. */
  name: string;
  /**
   * `'library-addition'` marks a component core and lab do not have (a name outside the catalog manifest). It enters
   * the examples registry like a catalog name; coverage.json lists it under `additions`, outside the catalog counts.
   */
  catalog?: 'library-addition';
  /**
   * Follows from `gaps`: `'implemented'` — no gaps; `'platform-differences'` — every web behaviour is built and every gap
   * is a platform difference; `'partial'` — some web behaviour is missing (a gap of kind `'missing'`). `'mobile-only'`: a
   * library addition with no web counterpart, built for phones (iOS and Android); its gaps say how it differs from the
   * platform's own control.
   */
  status: 'implemented' | 'platform-differences' | 'partial' | 'mobile-only';
  /** Empty when 'implemented'; each a difference from web with its kind ('mobile-only': from the platform's control). */
  gaps: ReadonlyArray<ExampleGap>;
  /** Short names of the native variants, modes or props the component adds beyond web (List: 'inset-grouped'). */
  nativeAdditions?: ReadonlyArray<string>;
  /** Where the component is offered. */
  platforms: ReadonlyArray<ExamplePlatform>;
  /** Parts/aliases this file also demonstrates. */
  covers?: ReadonlyArray<string>;
  /** The curated examples the component page shows; 'default' first. */
  examples: ReadonlyArray<ComponentExample<P>>;
  /** Storybook-only stories: states, variants and edge cases (`ComponentStory`). */
  stories?: ReadonlyArray<ComponentStory<P>>;
  /**
   * Enum props the Storybook crosses on the default example, every value of each (explicit; no default). Never drawn
   * on the page.
   */
  grid?: ReadonlyArray<keyof P & string>;
}

/** The registry's element type: props are erased once examples of different components share a map. */
export type AnyComponentExamples = ComponentExamples<any>;

/**
 * The part of a generated contract `seed()` reads. Structurally a subset of `ContractData`
 * (`src/contract/base.ts`, B01), so every `<NAME>_CONTRACT` can be passed directly.
 */
export interface ExampleContract {
  readonly name?: string;
  readonly core: Readonly<Record<string, unknown>>;
  readonly platforms: {
    readonly ios: readonly string[];
    readonly android: readonly string[];
  };
  /** prop → {rnValue: webValue}, e.g. `width: {content: 'auto', fill: '100%'}`. */
  readonly projections: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
}

/** A manifest `demoDefaults` element node: `{__element, props, children}`. */
export interface ElementTreeNode {
  __element: string;
  props?: Record<string, unknown>;
  children?: unknown;
}

/** Name → component lookup used to resolve `__element` (defaults to the library's root barrel). */
export type ElementRegistry = Readonly<Record<string, unknown>>;
