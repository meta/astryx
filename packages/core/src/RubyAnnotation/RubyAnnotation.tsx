// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RubyAnnotation.tsx
 * @input Uses React, StyleX, theme tokens
 * @output Exports RubyAnnotation component, RubySegment, RubyPosition, RubyAnnotationProps
 * @position Core implementation; text-family primitive for ruby annotation
 *
 * Credit: generalized from Jurmarcus Allen (@jurmarcus) Japanese-study
 * library (jisho) SimpleJapaneseText, gifted Christmas 2026.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/RubyAnnotation/index.ts
 * - /packages/core/src/RubyAnnotation/RubyAnnotation.doc.mjs
 * - /apps/storybook/stories/RubyAnnotation.stories.tsx
 */

import type React from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {typographyVars} from '../theme/tokens.stylex';
import {colorStyles} from '../Text/text.stylex';

const styles = stylex.create({
  root: {
    // Headroom for the annotation layer so ruby does not collide with
    // the line above. em-relative: scales with the base text.
    lineHeight: 2,
  },
  annotation: {
    // Sizing policy, not a constant: the annotation is a ratio of the
    // base size. Latin syllables (pinyin) and kana readings are wider
    // than the character they annotate, so the default ratio is tuned
    // down (0.55) to keep long readings from crowding. Surfaces and
    // themes override per context via the CSS variable or the
    // `annotationRatio` prop (e.g. 0.65 on dark/explorer surfaces).
    fontSize: 'calc(1em * var(--astryx-ruby-annotation-ratio, 0.55))',
    fontFamily: typographyVars['--font-family-body'],
    lineHeight: 1,
    userSelect: 'none',
  },
  interCharacter: {
    rubyPosition: 'inter-character',
  },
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

export type RubyPosition = 'over' | 'inter-character';

export interface RubyAnnotationProps extends BaseProps<HTMLSpanElement> {
  ref?: React.Ref<HTMLSpanElement>;
  /** Annotated segments. */
  segments: RubySegment[];
  /** Plain-text fallback when segments is empty. */
  surface?: string;
  /**
   * Show readings. When false, renders plain base text.
   * @default true
   */
  showRuby?: boolean;
  /**
   * BCP-47 language of the annotation, set on <rt>
   * (e.g. 'zh-Latn' pinyin, 'zh-Bopo' zhuyin, 'ja' furigana, 'ko').
   */
  annotationLang?: string;
  /** BCP-47 language of the base text, set on the root. */
  lang?: string;
  /**
   * Annotation placement. 'inter-character' is the Taiwan zhuyin
   * convention (reading to the right of each character).
   * @default 'over'
   */
  position?: RubyPosition;
  /**
   * Annotation size as a ratio of the base font size — the sizing
   * policy in the component contract. Overrides the theme/surface
   * `--astryx-ruby-annotation-ratio` variable for this instance.
   * @default 0.55 (via CSS variable fallback)
   */
  annotationRatio?: number;
}

/** Concatenate segment base text. */
export function segmentsToText(segments: RubySegment[]): string {
  return segments.map(s => s.text).join('');
}

/**
 * Ruby annotation text: readings rendered above (or beside) base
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
  surface,
  showRuby = true,
  annotationLang,
  lang,
  position = 'over',
  annotationRatio,
  ref,
  xstyle,
  className,
  style,
  ...rest
}: RubyAnnotationProps) {
  const ratioStyle =
    annotationRatio != null
      ? ({
          '--astryx-ruby-annotation-ratio': String(annotationRatio),
        } as React.CSSProperties)
      : undefined;

  const rootProps = mergeProps(
    themeProps('ruby-annotation', {position}),
    stylex.props(showRuby && styles.root, xstyle),
    className,
    {...ratioStyle, ...style},
  );

  if (!showRuby || segments.length === 0) {
    return (
      <span {...rest} ref={ref} lang={lang} {...rootProps}>
        {segments.length > 0 ? segmentsToText(segments) : (surface ?? '')}
      </span>
    );
  }

  return (
    <span {...rest} ref={ref} lang={lang} {...rootProps}>
      {segments.map((segment, index) =>
        segment.reading ? (
          <ruby
            key={index}
            {...stylex.props(
              position === 'inter-character' && styles.interCharacter,
            )}>
            {segment.text}
            <rp>(</rp>
            <rt
              lang={annotationLang}
              {...mergeProps(
                themeProps('ruby-annotation-text'),
                stylex.props(colorStyles.secondary, styles.annotation),
              )}>
              {segment.reading}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </span>
  );
}

RubyAnnotation.displayName = 'RubyAnnotation';

/** Alias under the name the component was gifted as. */
export const RubyText = RubyAnnotation;
export type RubyTextProps = RubyAnnotationProps;
