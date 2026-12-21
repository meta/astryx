// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/sectionBleed.stylex.ts
 * @input A nested Section's outer box, and the padding publishers it can sit in
 * @output sectionBleedReaderProps, which marks a Section's outer box;
 *   sectionBleedReaderStyles, which pulls a marked box over its publisher's
 *   block padding; and sectionBleedPublishStyles, which a padding publisher
 *   applies to give that padding
 * @position Owner module of the private section-bleed attribute: the only
 *   file that writes its name and its selectors. Section marks its outer box
 *   and composes the reader styles. container() and the other padding
 *   publishers compose the publish styles beside containerBlockBleedStyles.
 *   No package entry exports it.
 */

import * as stylex from '@stylexjs/stylex';

/** Spread on a Section's outer box: it reads its publisher's block padding. */
export const sectionBleedReaderProps = {
  'data-astryx-section-bleed': '',
} as const;

/**
 * The publisher gives its block-start padding only to a direct first child
 * Section, and its block-end padding only to a direct last child Section. The
 * value inherits through wrappers, so it goes out as zero while a Section sits
 * deeper as a first or last child under a child that is not a Section. Then
 * that deeper Section cannot pull over the content above or below its wrapper.
 */
export const sectionBleedPublishStyles = stylex.create({
  publish: {
    '--_section-bleed-block-start': {
      default: '0px',
      ':has(> [data-astryx-section-bleed]:first-child)': {
        default: 'var(--container-padding-block-start, 0px)',
        ':has(> :not([data-astryx-section-bleed]) [data-astryx-section-bleed]:first-child)':
          '0px',
      },
    },
    '--_section-bleed-block-end': {
      default: '0px',
      ':has(> [data-astryx-section-bleed]:last-child)': {
        default: 'var(--container-padding-block-end, 0px)',
        ':has(> :not([data-astryx-section-bleed]) [data-astryx-section-bleed]:last-child)':
          '0px',
      },
    },
  },
});

/** A marked Section's block-edge escape, from what its publisher gives. */
export const sectionBleedReaderStyles = stylex.create({
  outer: {
    marginTop: {
      default: null,
      ':first-child': 'calc(-1 * var(--_section-bleed-block-start, 0px))',
    },
    marginBottom: {
      default: null,
      ':last-child': 'calc(-1 * var(--_section-bleed-block-end, 0px))',
    },
  },
});
