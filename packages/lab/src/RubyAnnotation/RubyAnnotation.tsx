// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RubyAnnotation.tsx
 * @input Uses React, StyleX, and Astryx core theme tokens/utilities
 * @output Exports RubyAnnotation component, RubySegment, RubyAnnotationProps, segmentsToText
 * @position Lab implementation; consumed by packages/lab/src/index.ts
 *
 * SYNC: When modified, update:
 * - /packages/lab/src/RubyAnnotation/index.ts
 * - /packages/lab/src/RubyAnnotation/RubyAnnotation.doc.mjs
 * - /apps/storybook/stories/RubyAnnotation.stories.tsx
 * - /packages/lab/blocks/RubyAnnotationShowcase.tsx
 */

import type React from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {colorStyles} from '@astryxdesign/core/Text/text.stylex';
import {typographyVars} from '@astryxdesign/core/theme/tokens.stylex';
import {mergeProps, themeProps} from '@astryxdesign/core/utils';

// A browser without `round()` keeps the exact size.
const ROUND = '@supports (width: round(1px, 1px))';

const styles = stylex.create({
  root: {
    // Headroom for the annotation layer so ruby does not collide with
    // the line above. em-relative: scales with the base text.
    lineHeight: 2,
  },
  annotation: {
    // Readings are often wider than the character below them, so the
    // default size is close to half of the base text. Whole pixels keep
    // text this small sharp.
    fontSize: {
      default: '0.55em',
      [ROUND]: 'round(0.55em, 1px)',
    },
    fontFamily: typographyVars['--font-family-body'],
    lineHeight: 1,
    // Without this gap, adjacent long readings read as one word.
    paddingInline: '0.15em',
    userSelect: 'none',
  },
  annotationSize: (ratio: number) => ({
    fontSize: {
      default: `${ratio}em`,
      [ROUND]: `round(${ratio}em, 1px)`,
    },
  }),
});

/** One annotated span: base text plus its aligned reading, if any. */
export interface RubySegment {
  /** Base text for this segment. Concatenating all segments reproduces the passage exactly. */
  text: string;
  /**
   * Aligned reading (pinyin, zhuyin, furigana, …), or null/omitted when
   * unannotated. Grouping is expressed by segment span: Chinese is
   * strictly one character per segment; Japanese compounds may carry
   * one reading over several characters.
   */
  reading?: string | null;
}

export interface RubyAnnotationProps extends BaseProps<HTMLSpanElement> {
  ref?: React.Ref<HTMLSpanElement>;
  /** Annotated segments. */
  segments: RubySegment[];
  /**
   * Whether readings show. When false, renders plain base text.
   * @default true
   */
  hasReadings?: boolean;
  /**
   * BCP-47 language of the annotation, set on <rt>
   * (e.g. 'zh-Latn' pinyin, 'zh-Bopo' zhuyin, 'ja' furigana).
   */
  annotationLang?: string;
  /** BCP-47 language of the base text, set on the root. */
  lang?: string;
  /**
   * Annotation size as a ratio of the base font size, rounded to a
   * whole pixel.
   * @default 0.55
   */
  annotationRatio?: number;
}

/** Concatenate segment base text. */
export function segmentsToText(segments: RubySegment[]): string {
  return segments.map(s => s.text).join('');
}

/**
 * Ruby annotation text: readings rendered above base
 * characters as real <ruby>/<rt> markup. Script-agnostic — pinyin,
 * zhuyin, furigana.
 *
 * @example
 * ```
 * <RubyAnnotation
 *   annotationLang="zh-Latn"
 *   segments={[{text: '第', reading: 'dì'}, {text: '一', reading: 'yī'}]}
 * />
 * ```
 */
export function RubyAnnotation({
  segments,
  hasReadings = true,
  annotationLang,
  lang,
  annotationRatio,
  ref,
  xstyle,
  className,
  style,
  ...rest
}: RubyAnnotationProps) {
  const rootProps = mergeProps(
    themeProps('ruby-annotation'),
    stylex.props(hasReadings && styles.root, xstyle),
    className,
    style,
  );

  return (
    <span {...rest} ref={ref} lang={lang} {...rootProps}>
      {hasReadings
        ? segments.map((segment, index) =>
            segment.reading ? (
              <ruby key={index}>
                {segment.text}
                <rp>(</rp>
                <rt
                  lang={annotationLang}
                  {...mergeProps(
                    themeProps('ruby-annotation-text'),
                    stylex.props(
                      colorStyles.secondary,
                      styles.annotation,
                      annotationRatio != null &&
                        styles.annotationSize(annotationRatio),
                    ),
                  )}>
                  {segment.reading}
                </rt>
                <rp>)</rp>
              </ruby>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )
        : segmentsToText(segments)}
    </span>
  );
}

RubyAnnotation.displayName = 'RubyAnnotation';
