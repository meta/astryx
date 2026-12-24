// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports RubyAnnotation component and types
 * @output Exports public API for @astryxdesign/core RubyAnnotation
 * @position Component entry point; re-exported by /packages/core/src/index.ts
 */

export {RubyAnnotation, RubyText, segmentsToText} from './RubyAnnotation';
export type {
  RubyAnnotationProps,
  RubyTextProps,
  RubySegment,
  RubyPosition,
} from './RubyAnnotation';
