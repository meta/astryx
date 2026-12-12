// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Doc types for the docs the CLI ships itself. They add images to the
 *   published reference doc types. Only the CLI's
 *   own docs author images, so `@astryxdesign/cli/authoring` does not export
 *   these types, and an integration writes against `ReferenceDoc` unchanged.
 */

import type {
  ReferenceContentBlock,
  ReferenceDoc,
  ReferenceDocBlock,
  ReferenceSection,
  ReferenceTranslationDoc,
} from './type.js';

/**
 * The file and text alternative of one picture. `src` and `darkSrc` are paths
 * below the docsite's `public/docs-images/`, starting with the doc's `name`.
 * Exactly one of `alt` and `decorative` is set.
 */
export type ImageSource = {
  /** A still PNG, JPEG, or WebP file. An `@2x` name holds 2 pixels per CSS pixel. */
  src: string;
  /** The file the docsite shows in dark mode; same density and pixel size as `src`. */
  darkSrc?: string;
} & (
  | {
      /** What the picture shows that the reader needs, as plain text. */
      alt: string;
      decorative?: never;
    }
  | {
      /** The picture adds nothing a reader needs beyond its text. */
      decorative: true;
      alt?: never;
    }
);

/** A picture that stands on its own in a section. */
export type ImageDocBlock = {
  type: 'image';
  /** A line shown with the picture. Holds the inline text prose holds. */
  caption?: string;
} & ImageSource;

/** A `do` or `dont` item: its text, or its text and its own picture. */
export type GuidanceItem = string | {text: string; image: ImageSource};

/** A list as a CLI doc writes it: only `do` and `dont` items carry pictures. */
export type CliListBlock =
  | {type: 'list'; style: 'ordered' | 'unordered'; items: string[]}
  | {type: 'list'; style: 'do' | 'dont'; items: GuidanceItem[]};

/** A content block of a CLI doc's section. */
export type CliSectionContentBlock =
  | Exclude<ReferenceContentBlock, {type: 'list'}>
  | CliListBlock
  | ReferenceDocBlock
  | ImageDocBlock;

/** A section of a CLI doc. */
export interface CliReferenceSection extends Omit<ReferenceSection, 'content'> {
  content: CliSectionContentBlock[];
}

/** A reference doc the CLI ships. */
export interface CliReferenceDoc extends Omit<ReferenceDoc, 'sections'> {
  sections: CliReferenceSection[];
}

/** A translation entry for one item of a list that holds an item image. */
export type CliTranslationItem = string | {text: string; alt?: string} | null;

/** A translation (`docsZh`, `docsDense`) of a CLI doc. */
export interface CliReferenceTranslationDoc extends Omit<
  ReferenceTranslationDoc,
  'sections'
> {
  sections: (Omit<ReferenceTranslationDoc['sections'][number], 'content'> & {
    content: (
      | {type: 'prose'; text: string}
      | {type: 'list'; items: CliTranslationItem[]}
      | {type: 'image'; alt?: string; caption?: string}
      | null
    )[];
  })[];
}
